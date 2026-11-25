from pathlib import Path

root = Path.cwd()

def read(name):
    return (root / name).read_text(encoding="utf-8-sig")

def write(name, content):
    path = root / name
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(content, encoding="utf-8")
    print("UPDATED:", name)

def append(source, marker, addition):
    if marker in source:
        return source
    return source + "\n\n" + addition

def replace(source, old, new):
    if old not in source:
        raise RuntimeError("Expected code not found: " + old[:150])
    return source.replace(old, new, 1)


# =============================================
# BACKEND DATABASE MODELS
# =============================================

models = append(
    read("backend/app/models.py"),
    "class Connection(Base):",
    """
from sqlalchemy import UniqueConstraint, Index, text


class Connection(Base):
    __tablename__ = "connections"

    __table_args__ = (
        UniqueConstraint("listing_id", "sender_id"),
        Index(
            "uq_accepted_connection",
            "listing_id",
            unique=True,
            sqlite_where=text("status = 'accepted'"),
            postgresql_where=text("status = 'accepted'")
        ),
    )

    id = Column(Integer, primary_key=True)

    listing_id = Column(
        Integer, ForeignKey("listings.id"),
        nullable=False, index=True
    )

    sender_id = Column(
        Integer, ForeignKey("users.id"),
        nullable=False, index=True
    )

    receiver_id = Column(
        Integer, ForeignKey("users.id"),
        nullable=False, index=True
    )

    note = Column(Text, nullable=False)

    status = Column(
        String(20),
        default="pending",
        nullable=False
    )

    created_at = Column(
        DateTime(timezone=True),
        default=utc_now
    )

    listing = relationship(
        "Listing",
        back_populates="connections"
    )

    sender = relationship(
        "User", foreign_keys=[sender_id]
    )

    receiver = relationship(
        "User", foreign_keys=[receiver_id]
    )

    messages = relationship(
        "CommunityMessage",
        cascade="all, delete-orphan",
        order_by="CommunityMessage.id"
    )


class CommunityMessage(Base):
    __tablename__ = "community_messages"

    id = Column(Integer, primary_key=True)

    connection_id = Column(
        Integer,
        ForeignKey("connections.id"),
        nullable=False,
        index=True
    )

    sender_id = Column(
        Integer,
        ForeignKey("users.id"),
        nullable=False
    )

    content = Column(Text, nullable=False)

    created_at = Column(
        DateTime(timezone=True),
        default=utc_now
    )

    sender = relationship("User")


Listing.connections = relationship(
    Connection,
    cascade="all, delete-orphan",
    back_populates="listing"
)
"""
)


# =============================================
# COMMUNITY BACKEND API
# =============================================

routes = """
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, ConfigDict
from sqlalchemy import or_
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError

from .database import get_db
from .models import User, Listing, Connection, CommunityMessage
from .security import get_current_user

router = APIRouter(
    prefix="/community",
    tags=["Community"]
)


class ConnectInput(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    listing_id: int
    note: str = Field(min_length=5, max_length=500)


class ActionInput(BaseModel):
    action: Literal["accept", "decline", "cancel"]


class MessageInput(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    content: str = Field(min_length=1, max_length=1000)


def serialize(c, user):
    return {
        "id": c.id,
        "listing_id": c.listing_id,
        "listing_title": c.listing.title,
        "listing_kind": c.listing.kind,
        "sender_id": c.sender_id,
        "receiver_id": c.receiver_id,
        "sender_name": c.sender.full_name,
        "receiver_name": c.receiver.full_name,
        "direction": (
            "outgoing" if c.sender_id == user.id
            else "incoming"
        ),
        "note": c.note,
        "status": c.status,
        "created_at": c.created_at
    }


def authorized(cid, user, db):
    c = db.get(Connection, cid)

    if not c or user.id not in (c.sender_id, c.receiver_id):
        raise HTTPException(404, "Connection not found.")

    return c


def message_data(m):
    return {
        "id": m.id,
        "sender_id": m.sender_id,
        "sender_name": m.sender.full_name,
        "content": m.content,
        "created_at": m.created_at
    }


@router.post("/connections", status_code=201)
def connect(
    data: ConnectInput,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    listing = db.get(Listing, data.listing_id)

    if not listing or not listing.available:
        raise HTTPException(404, "This item is unavailable.")

    if listing.owner_id == user.id:
        raise HTTPException(400, "This is your own listing.")

    existing = db.query(Connection).filter(
        Connection.listing_id == listing.id,
        Connection.sender_id == user.id
    ).first()

    if existing:
        raise HTTPException(
            409,
            "You have already contacted this listing. Check your inbox."
        )

    accepted = db.query(Connection).filter(
        Connection.listing_id == listing.id,
        Connection.status == "accepted"
    ).first()

    if accepted:
        raise HTTPException(
            409,
            "An exchange is already being arranged."
        )

    c = Connection(
        listing_id=listing.id,
        sender_id=user.id,
        receiver_id=listing.owner_id,
        note=data.note,
        status="pending"
    )

    db.add(c)

    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Connection already exists.")

    db.refresh(c)
    return serialize(c, user)


@router.get("/connections")
def inbox(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    records = db.query(Connection).filter(
        or_(
            Connection.sender_id == user.id,
            Connection.receiver_id == user.id
        )
    ).order_by(Connection.id.desc()).all()

    return [serialize(c, user) for c in records]


@router.patch("/connections/{cid}")
def update_connection(
    cid: int,
    data: ActionInput,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    c = authorized(cid, user, db)
    old_status = c.status

    if data.action in ("accept", "decline"):

        if c.receiver_id != user.id:
            raise HTTPException(403, "Only the listing owner can do this.")

        if old_status != "pending":
            raise HTTPException(409, "This request has already been handled.")

        if data.action == "accept" and not c.listing.available:
            raise HTTPException(409, "This listing is closed.")

        new_status = (
            "accepted" if data.action == "accept"
            else "declined"
        )

    else:

        if old_status == "pending" and c.sender_id != user.id:
            raise HTTPException(403, "Only the sender can cancel this request.")

        if old_status not in ("pending", "accepted"):
            raise HTTPException(409, "This connection is already closed.")

        new_status = "cancelled"

    try:
        count = db.query(Connection).filter(
            Connection.id == cid,
            Connection.status == old_status
        ).update(
            {Connection.status: new_status},
            synchronize_session=False
        )

        if count != 1:
            db.rollback()
            raise HTTPException(409, "This connection has changed. Refresh your inbox.")

        db.commit()

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            409,
            "Another connection has already been accepted for this item."
        )

    db.refresh(c)
    return serialize(c, user)


@router.get("/connections/{cid}/messages")
def messages(
    cid: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    c = authorized(cid, user, db)

    return [message_data(m) for m in c.messages]


@router.post("/connections/{cid}/messages", status_code=201)
def send(
    cid: int,
    data: MessageInput,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    c = authorized(cid, user, db)

    if c.status != "accepted":
        raise HTTPException(
            403,
            "Messaging requires an accepted connection."
        )

    m = CommunityMessage(
        connection_id=cid,
        sender_id=user.id,
        content=data.content
    )

    db.add(m)
    db.commit()
    db.refresh(m)

    return message_data(m)
"""

main = append(
    read("backend/app/main.py"),
    "app.include_router(community_router)",
    """
from .community_routes import router as community_router

app.include_router(community_router)
"""
)


# =============================================
# FRONTEND API
# =============================================

api = append(
    read("frontend/src/services/api.ts"),
    "export const communityApi",
    """
export type Connection = {
  id: number;
  listing_id: number;
  listing_title: string;
  listing_kind: "donation" | "request";
  sender_id: number;
  receiver_id: number;
  sender_name: string;
  receiver_name: string;
  direction: "incoming" | "outgoing";
  note: string;
  status: "pending" | "accepted" | "declined" | "cancelled";
  created_at: string;
};

export type CommunityMessage = {
  id: number;
  sender_id: number;
  sender_name: string;
  content: string;
  created_at: string;
};

export const communityApi = {
  connect(listing_id: number, note: string) {
    return request<Connection>("/community/connections", {
      method: "POST",
      body: JSON.stringify({ listing_id, note })
    });
  },

  inbox() {
    return request<Connection[]>("/community/connections");
  },

  action(id: number, action: "accept" | "decline" | "cancel") {
    return request<Connection>(`/community/connections/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ action })
    });
  },

  messages(id: number) {
    return request<CommunityMessage[]>(
      `/community/connections/${id}/messages`
    );
  },

  send(id: number, content: string) {
    return request<CommunityMessage>(
      `/community/connections/${id}/messages`,
      {
        method: "POST",
        body: JSON.stringify({ content })
      }
    );
  }
};
"""
)


# =============================================
# COMPLETE COMMUNITY PANEL
# =============================================

panel = """
import { useEffect, useState } from "react";
import type { FormEvent } from "react";

import {
  X, Send, Heart, ArrowLeft,
  ArrowUpRight, MessageCircle, RefreshCw
} from "lucide-react";

import { motion } from "motion/react";
import { communityApi } from "../services/api";

import type {
  User, Listing, Connection, CommunityMessage
} from "../services/api";

import "./CommunityPanel.css";

type Props = {
  user: User;
  listing: Listing | null;
  onClose: () => void;
  onSent: () => void;
};

export default function CommunityPanel({
  user, listing, onClose, onSent
}: Props) {

  const [tab, setTab] = useState<"incoming" | "outgoing">("incoming");
  const [connections, setConnections] = useState<Connection[]>([]);
  const [active, setActive] = useState<number | null>(null);
  const [messages, setMessages] = useState<CommunityMessage[]>([]);
  const [note, setNote] = useState("");
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(!listing);
  const [error, setError] = useState("");

  const current = connections.find(c => c.id === active);

  function fail(err: unknown) {
    setError(err instanceof Error ? err.message : "Something went wrong.");
  }

  async function refresh() {
    try {
      setConnections(await communityApi.inbox());
      setError("");
    } catch (err) {
      fail(err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (listing) return;

    let alive = true;

    async function update() {
      try {
        const data = await communityApi.inbox();
        if (alive) setConnections(data);
      } catch (err) {
        if (alive) fail(err);
      } finally {
        if (alive) setLoading(false);
      }
    }

    void update();

    const timer = window.setInterval(update, 8000);

    return () => {
      alive = false;
      window.clearInterval(timer);
    };
  }, [listing]);

  useEffect(() => {
    if (active === null) return;

    const id = active;
    let alive = true;

    async function update() {
      try {
        const data = await communityApi.messages(id);

        if (alive) {
          setMessages(old => {
            const combined = new Map(
              [...old, ...data].map(m => [m.id, m])
            );

            return [...combined.values()].sort((a, b) => a.id - b.id);
          });
        }
      } catch (err) {
        if (alive) fail(err);
      }
    }

    void update();

    const timer = window.setInterval(update, 4000);

    return () => {
      alive = false;
      window.clearInterval(timer);
    };
  }, [active]);

  useEffect(() => {
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape" && !busy) onClose();
    }

    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [busy, onClose]);

  async function connect(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!listing || busy) return;

    setBusy(true);
    setError("");

    try {
      await communityApi.connect(listing.id, note.trim());
      onSent();
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  }

  async function action(
    c: Connection,
    next: "accept" | "decline" | "cancel"
  ) {
    if (busy) return;

    if (next !== "accept" && !window.confirm("Are you sure?")) return;

    setBusy(true);
    setError("");

    try {
      const updated = await communityApi.action(c.id, next);

      setConnections(old =>
        old.map(item => item.id === updated.id ? updated : item)
      );

      if (next === "accept") {
        setMessages([]);
        setDraft("");
        setActive(c.id);
      }
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  }

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (active === null || !draft.trim() || busy) return;

    setBusy(true);
    setError("");

    try {
      const message = await communityApi.send(active, draft.trim());

      setMessages(old =>
        [...old.filter(m => m.id !== message.id), message]
      );

      setDraft("");
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  }

  function otherName(c: Connection) {
    return c.direction === "incoming"
      ? c.sender_name
      : c.receiver_name;
  }

  const visible = connections.filter(c => c.direction === tab);

  return (
    <motion.div
      className="modal-backdrop sl-community-overlay"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={() => !busy && onClose()}
    >
      <motion.section
        className="modal sl-community"
        role="dialog"
        aria-modal="true"
        aria-label="Community inbox"
        initial={{ y: 30 }}
        animate={{ y: 0 }}
        onClick={e => e.stopPropagation()}
      >
        <button
          className="close-button"
          disabled={busy}
          aria-label="Close"
          onClick={onClose}
        >
          <X />
        </button>

        <div className="section-tag">
          04 / HUMAN CONNECTIONS
        </div>

        {listing ? (
          <>
            <div className="sl-community-stamp">
              <Heart size={32} />
            </div>

            <h2>
              {listing.kind === "donation"
                ? "Give it another home."
                : "Be someone's helping hand."}
            </h2>

            <div className="sl-community-item">
              <small>CONNECTING ABOUT</small>
              <strong>{listing.title}</strong>
              <span>{listing.location}</span>
            </div>

            <form onSubmit={connect}>
              <label>
                Introduce yourself
                <textarea
                  autoFocus
                  value={note}
                  onChange={e => setNote(e.target.value)}
                  required
                  minLength={5}
                  maxLength={500}
                  rows={5}
                  placeholder="Hi! I would love to connect about this item..."
                />
              </label>

              <small>{note.length} / 500 characters</small>

              <p className="sl-community-safety">
                Keep personal information private.
                Arrange exchanges in a public place.
              </p>

              <button className="button blue" type="submit" disabled={busy}>
                {busy ? "Sending..." :
                  listing.kind === "donation"
                    ? "Send item request"
                    : "Offer to help"}
                <ArrowUpRight />
              </button>
            </form>
          </>
        ) : current ? (
          <>
            <button
              className="sl-community-back"
              disabled={busy}
              onClick={() => {
                setActive(null);
                setMessages([]);
                setDraft("");
                setError("");
              }}
            >
              <ArrowLeft size={16} /> Back to inbox
            </button>

            <h2>{otherName(current)}</h2>

            <div className="sl-community-item">
              <small>YOUR CONNECTION</small>
              <strong>{current.listing_title}</strong>
              <span>{current.status.toUpperCase()}</span>
            </div>

            <div className="sl-chat">
              <div className="sl-original-note">
                <small>ORIGINAL REQUEST</small>
                <p>{current.note}</p>
              </div>

              {messages.map(m => (
                <div
                  key={m.id}
                  className={m.sender_id === user.id
                    ? "sl-chat-message own"
                    : "sl-chat-message"}
                >
                  <small>
                    {m.sender_id === user.id ? "You" : m.sender_name}
                  </small>
                  <p>{m.content}</p>
                </div>
              ))}

              {!messages.length && (
                <small>A little kindness starts with hello.</small>
              )}
            </div>

            {current.status === "accepted" ? (
              <form onSubmit={send}>
                <div className="sl-chat-input">
                  <input
                    value={draft}
                    onChange={e => setDraft(e.target.value)}
                    placeholder="Write a message..."
                    aria-label="Your message"
                    maxLength={1000}
                    required
                  />

                  <button type="submit" aria-label="Send" disabled={busy || !draft.trim()}>
                    <Send size={20} />
                  </button>
                </div>
              </form>
            ) : (
              <small>This conversation is read-only.</small>
            )}

            <p className="sl-community-safety">
              Never send money, passwords or OTPs.
              Meet in a safe public location.
            </p>
          </>
        ) : (
          <>
            <h2>Good things bring people together.</h2>

            <p className="sl-community-intro">
              Your donations. Your requests. Your connections.
            </p>

            <div className="sl-inbox-tabs">
              <button
                className={tab === "incoming" ? "active" : ""}
                onClick={() => setTab("incoming")}
              >
                Incoming ({connections.filter(c =>
                  c.direction === "incoming" &&
                  c.status === "pending"
                ).length})
              </button>

              <button
                className={tab === "outgoing" ? "active" : ""}
                onClick={() => setTab("outgoing")}
              >
                Outgoing
              </button>

              <button
                aria-label="Refresh"
                onClick={refresh}
              >
                <RefreshCw size={18} />
              </button>
            </div>

            {loading && <p>Finding your connections...</p>}

            {!loading && !visible.length && (
              <div className="sl-inbox-empty">
                <MessageCircle size={50} strokeWidth={1.3} />
                <h3>No connections yet.</h3>
                <p>Good things take time. Discover something meaningful.</p>
              </div>
            )}

            {visible.map(c => (
              <article key={c.id} className="sl-connection">
                <div className="sl-connection-top">
                  <div className="sl-avatar">
                    {otherName(c).charAt(0).toUpperCase()}
                  </div>

                  <div className="sl-connection-name">
                    <strong>{otherName(c)}</strong>
                    <small>{c.listing_title}</small>
                  </div>

                  <span className={`sl-status ${c.status}`}>
                    {c.status}
                  </span>
                </div>

                <p>{c.note}</p>

                <div className="sl-connection-actions">
                  {c.status === "pending" &&
                    c.direction === "incoming" && (
                      <>
                        <button disabled={busy} onClick={() => action(c, "accept")}>
                          Accept
                        </button>
                        <button disabled={busy} onClick={() => action(c, "decline")}>
                          Decline
                        </button>
                      </>
                  )}

                  {c.status === "pending" &&
                    c.direction === "outgoing" && (
                      <button disabled={busy} onClick={() => action(c, "cancel")}>
                        Cancel request
                      </button>
                  )}

                  {(c.status === "accepted" ||
                    c.status === "cancelled") && (
                      <button disabled={busy} onClick={() => {
                        setMessages([]);
                        setDraft("");
                        setError("");
                        setActive(c.id);
                      }}>
                        <MessageCircle size={16} />
                        Open conversation
                      </button>
                  )}

                  {c.status === "accepted" && (
                    <button disabled={busy} onClick={() => action(c, "cancel")}>
                      End connection
                    </button>
                  )}
                </div>
              </article>
            ))}
          </>
        )}

        {error && (
          <div className="sl-auth-error" role="alert">{error}</div>
        )}
      </motion.section>
    </motion.div>
  );
}
"""


# =============================================
# MATCHING EDITORIAL DESIGN
# =============================================

css = """
.sl-community-overlay {
  z-index: 170;
}

.sl-community {
  width: min(100%, 680px);
  padding: 35px;
  max-height: 92dvh;
}

.sl-community h2 {
  font-family: var(--display);
  font-size: clamp(32px, 5vw, 57px);
  letter-spacing: -.065em;
  line-height: .98;
  margin-bottom: 22px;
  overflow-wrap: anywhere;
}

.sl-community-stamp {
  width: 65px;
  height: 65px;
  display: grid;
  place-items: center;
  background: var(--lime);
  border: 1px solid var(--ink);
  box-shadow: 4px 4px 0 var(--ink);
  transform: rotate(-9deg);
  margin-bottom: 25px;
}

.sl-community-item {
  display: flex;
  flex-direction: column;
  gap: 9px;
  border: 1px solid var(--ink);
  background: #e8e0cc;
  padding: 20px;
  margin: 20px 0;
}

.sl-community-item strong {
  font-family: var(--display);
  font-size: 24px;
  overflow-wrap: anywhere;
}

.sl-community-item span {
  font-size: 12px;
}

.sl-community-intro {
  font-size: 13px;
  line-height: 1.8;
}

.sl-community-safety {
  border-left: 3px solid var(--orange);
  background: #e8e0cc;
  padding: 12px;
  font-size: 11px;
  line-height: 1.7;
  margin: 15px 0;
}

.sl-community-trigger {
  background: transparent;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-weight: 800;
  font-size: 12px;
}

.sl-connect-button {
  width: 100%;
  margin: 18px 0;
}

.sl-inbox-tabs {
  display: flex;
  gap: 8px;
  border-block: 1px solid var(--ink);
  padding: 14px 0;
  margin: 22px 0;
}

.sl-inbox-tabs button {
  flex: 1;
  border: 1px solid var(--ink);
  background: transparent;
  padding: 12px;
  font-weight: 800;
  font-size: 12px;
}

.sl-inbox-tabs button.active {
  background: var(--blue);
  color: white;
}

.sl-inbox-tabs button:last-child {
  flex: 0 0 44px;
}

.sl-inbox-empty {
  text-align: center;
  padding: 40px 15px;
}

.sl-inbox-empty svg {
  color: var(--blue);
}

.sl-inbox-empty h3 {
  font-size: 25px;
  margin: 18px 0;
}

.sl-inbox-empty p {
  font-size: 13px;
  line-height: 1.8;
}

.sl-connection {
  border: 1px solid var(--ink);
  padding: 18px;
  box-shadow: 3px 3px 0 var(--ink);
  margin: 15px 0;
}

.sl-connection-top {
  display: flex;
  align-items: center;
  gap: 12px;
}

.sl-avatar {
  width: 42px;
  height: 42px;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  border-radius: 50%;
  background: var(--orange);
  border: 1px solid var(--ink);
  font-size: 18px;
  font-weight: 800;
}

.sl-connection-name {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
  gap: 5px;
  overflow-wrap: anywhere;
}

.sl-status {
  background: #e8e0cc;
  padding: 5px 8px;
  border: 1px solid var(--ink);
  font-family: var(--mono);
  font-size: 9px;
  text-transform: uppercase;
}

.sl-status.accepted {
  background: var(--lime);
}

.sl-status.declined,
.sl-status.cancelled {
  background: #f8c4a6;
}

.sl-connection > p {
  font-size: 13px;
  line-height: 1.8;
  margin: 17px 0;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.sl-connection-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.sl-connection-actions button {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 10px 14px;
  border: 1px solid var(--ink);
  background: var(--paper);
  font-size: 12px;
  font-weight: 800;
}

.sl-connection-actions button:first-child {
  background: var(--lime);
}

.sl-connection-actions button:hover {
  box-shadow: 2px 2px 0 var(--ink);
}

.sl-community-back {
  background: transparent;
  display: flex;
  gap: 8px;
  align-items: center;
  font-size: 12px;
  font-weight: 800;
  margin-bottom: 25px;
}

.sl-chat {
  display: flex;
  flex-direction: column;
  gap: 15px;
  min-height: 180px;
  max-height: 350px;
  overflow-y: auto;
  border: 1px solid var(--ink);
  background: #e8e0cc;
  padding: 15px;
  margin-bottom: 15px;
}

.sl-original-note {
  border-bottom: 1px dashed var(--ink);
  padding-bottom: 15px;
}

.sl-chat p {
  font-size: 13px;
  line-height: 1.8;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.sl-chat-message {
  align-self: flex-start;
  max-width: 85%;
  border: 1px solid var(--ink);
  background: var(--paper);
  padding: 12px;
}

.sl-chat-message.own {
  align-self: flex-end;
  background: var(--blue);
  color: white;
}

.sl-chat-message.own small {
  color: #dbe1ff;
}

.sl-chat-input {
  display: flex;
  gap: 8px;
}

.sl-chat-input input {
  min-width: 0;
  flex: 1;
}

.sl-chat-input button {
  padding: 12px;
  background: var(--lime);
  border: 1px solid var(--ink);
}

.sl-community .sl-auth-error {
  margin-top: 15px;
}

@media (max-width: 500px) {
  .sl-community {
    padding: 22px;
  }

  .sl-community-trigger span {
    display: none;
  }

  .sl-avatar {
    width: 32px;
    height: 32px;
  }

  .sl-chat {
    max-height: 240px;
  }

  .sl-status {
    font-size: 8px;
  }

  .sl-connection {
    padding: 12px;
  }
}
"""


# =============================================
# CONNECT TO EXISTING APP
# =============================================

app = read("frontend/src/App.tsx")

if 'import CommunityPanel from' not in app:

    app = replace(
        app,
        'import AuthPanel from "./components/AuthPanel";',
        '''import AuthPanel from "./components/AuthPanel";
import CommunityPanel from "./components/CommunityPanel";
import { MessageCircle } from "lucide-react";'''
    )

    app = replace(
        app,
        'const [selected, setSelected] = useState<Item | null>(null);',
        '''const [selected, setSelected] = useState<Item | null>(null);
  const [communityOpen, setCommunityOpen] = useState(false);
  const [connectItem, setConnectItem] = useState<Item | null>(null);'''
    )

    app = replace(
        app,
        "  function signOut() {",
        '''  function openCommunity(item: Item | null = null) {
    setMenu(false);

    if (!user) {
      setSelected(null);
      setToast("Please sign in to connect with the community.");
      setPending(null);
      setAuthOpen(true);
      return;
    }

    setSelected(null);
    setConnectItem(item);
    setCommunityOpen(true);
  }

  function signOut() {
    setCommunityOpen(false);
    setConnectItem(null);'''
    )

    app = replace(
        app,
        "function expire() {",
        '''function expire() {
      setCommunityOpen(false);
      setConnectItem(null);'''
    )

    app = replace(
        app,
        '<div className="nav-actions">',
        '''<div className="nav-actions">
          <button
            className="sl-community-trigger"
            aria-label="Community inbox"
            title="Community inbox"
            onClick={() => openCommunity()}
          >
            <MessageCircle size={21} />
            <span>Inbox</span>
          </button>'''
    )

    app = replace(
        app,
        '<small>Community messaging and exchange requests are coming in the next phase.</small>',
        '''<div>
          {selected.available ? (
            <button
              className="button lime sl-connect-button"
              onClick={() => openCommunity(selected)}
            >
              {selected.kind === "donation"
                ? "Request this item"
                : "Offer to help"}
              <MessageCircle size={19} />
            </button>
          ) : (
            <small>This listing is currently closed.</small>
          )}
          <small>Connect safely through SecondLife.</small>
        </div>'''
    )

    app = replace(
        app,
        "<AnimatePresence>" + chr(10) + "        {editing &&",
        '''<AnimatePresence>
        {communityOpen && user && (
          <CommunityPanel
            key={connectItem ? `connect-${connectItem.id}` : "inbox"}
            user={user}
            listing={connectItem}
            onClose={() => {
              setCommunityOpen(false);
              setConnectItem(null);
            }}
            onSent={() => {
              setCommunityOpen(false);
              setConnectItem(null);
              setToast("Connection sent! Check your inbox.");
            }}
          />
        )}

        {editing &&'''
    )


# =============================================
# SAVE ALL FILES
# =============================================

compile(models, "models.py", "exec")
compile(routes, "community_routes.py", "exec")
compile(main, "main.py", "exec")

write("backend/app/models.py", models)
write("backend/app/community_routes.py", routes)
write("backend/app/main.py", main)

write("frontend/src/services/api.ts", api)
write("frontend/src/components/CommunityPanel.tsx", panel)
write("frontend/src/components/CommunityPanel.css", css)
write("frontend/src/App.tsx", app)

print()
print("SUCCESS: COMMUNITY MODULE INSTALLED")
print("EXISTING HOMEPAGE AND 3D DESIGN PRESERVED")
