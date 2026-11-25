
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
import ExchangeConfirmation from "./ExchangeConfirmation";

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

            {(current.status === "accepted" || current.status === "completed") && (
              <ExchangeConfirmation
                key={current.id}
                id={current.id}
                onCompleted={() => { void refresh(); }}
              />
            )}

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
                    c.status === "cancelled" || c.status === "completed") && (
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
