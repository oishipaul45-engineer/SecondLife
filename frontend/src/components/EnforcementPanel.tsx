
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { getToken } from "../services/api";
import { ShieldCheck, X } from "lucide-react";
import "./EnforcementPanel.css";

const API = (
  import.meta.env.VITE_API_URL ||
  "http://127.0.0.1:8001"
).replace(/\/$/, "");

type Member = {
  id: number;
  name: string;
  email: string;
  suspended: boolean;
  administrator: boolean;
};

type Listing = {
  id: number;
  title: string;
  category: string;
  restricted: boolean;
};

type Audit = {
  id: number;
  target_type: string;
  target_id: number;
  action: string;
  reason: string;
  created_at: string;
};

async function call<T>(
  path: string,
  method = "GET",
  body?: object
): Promise<T> {
  const response = await fetch(API + path, {
    method,
    headers: {
      Authorization: "Bearer " + getToken(),
      "Content-Type": "application/json"
    },
    body: body ? JSON.stringify(body) : undefined
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      typeof data.detail === "string"
        ? data.detail
        : "Moderation request failed."
    );
  }

  return data as T;
}

export default function EnforcementPanel(
  { userId }: { userId: number }
) {
  const [allowed, setAllowed] = useState(false);
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState("members");
  const [members, setMembers] = useState<Member[]>([]);
  const [listings, setListings] = useState<Listing[]>([]);
  const [history, setHistory] = useState<Audit[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState("");

  const [decision, setDecision] = useState<{
    path: string;
    action: "restrict" | "restore";
    label: string;
  } | null>(null);

  const [reason, setReason] = useState("");

  useEffect(() => {
    let active = true;
    setAllowed(false);
    setOpen(false);

    call<{ allowed?: boolean; is_admin?: boolean }>(
      "/admin/access"
    ).then(data => {
      if (active) {
        setAllowed(Boolean(data.allowed || data.is_admin));
      }
    }).catch(() => {});

    return () => { active = false; };
  }, [userId]);

  async function refresh() {
    setError("");

    try {
      const [m, l, h] = await Promise.all([
        call<Member[]>("/moderation/members"),
        call<Listing[]>("/moderation/listings"),
        call<Audit[]>("/moderation/audit")
      ]);

      setMembers(m);
      setListings(l);
      setHistory(h);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Unable to load."
      );
    }
  }

  async function apply() {
    if (!decision || reason.trim().length < 5) return;

    setBusy(true);
    setError("");

    try {
      await call(decision.path, "PATCH", {
        action: decision.action,
        reason: reason.trim()
      });

      setDecision(null);
      setReason("");
      await refresh();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Action failed."
      );
    } finally {
      setBusy(false);
    }
  }

  if (!allowed) return null;

  return <>
    <button onClick={event => {
      event.currentTarget.closest("details")
        ?.removeAttribute("open");
      setOpen(true);
      void refresh();
    }}>
      <ShieldCheck size={17} /> Enforcement
    </button>

    {open && createPortal(
      <div className="sl-enforce-overlay">
        <section
          className="sl-enforce-panel"
          role="dialog"
          aria-modal="true"
          aria-label="Moderation enforcement"
        >
          <button
            className="sl-enforce-close"
            aria-label="Close enforcement"
            onClick={() => {
              setOpen(false);
              setDecision(null);
              setReason("");
            }}
          ><X /></button>

          <small>THE STEWARD ROOM / PRIVATE</small>
          <h2>A safer collective.</h2>

          <div className="sl-enforce-tabs">
            {["members", "listings", "history"].map(t =>
              <button
                key={t}
                aria-pressed={tab === t}
                onClick={() => {
                  setTab(t);
                  setSearch("");
                }}
              >{t}</button>
            )}
          </div>

          {error && <p role="alert">{error}</p>}

          <input
            aria-label="Search records"
            placeholder="Search records..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />

          {tab === "members" && members.filter(m =>
            (m.name + " " + m.email)
              .toLowerCase().includes(search.toLowerCase())
          ).map(m =>
            <article key={m.id}>
              <div>
                <strong>{m.name}</strong>
                <p>{m.email}</p>
                <small>
                  {m.administrator ? "Administrator" :
                    m.suspended ? "Suspended" : "Active"}
                </small>
              </div>

              {!m.administrator && <button
                disabled={busy}
                onClick={() => {
                  setReason("");
                  setDecision({
                    path: "/moderation/members/" + m.id,
                    action: m.suspended ? "restore" : "restrict",
                    label: m.name
                  });
                }}
              >{m.suspended ? "Restore" : "Suspend"}</button>}
            </article>
          )}

          {tab === "listings" && listings.filter(l =>
            l.title.toLowerCase().includes(search.toLowerCase())
          ).map(l =>
            <article key={l.id}>
              <div>
                <strong>{l.title}</strong>
                <p>{l.category}</p>
                <small>{l.restricted ? "Restricted" : "Not restricted"}</small>
              </div>
              <button disabled={busy} onClick={() => {
                setReason("");
                setDecision({
                  path: "/moderation/listings/" + l.id,
                  action: l.restricted ? "restore" : "restrict",
                  label: l.title
                });
              }}>{l.restricted ? "Restore" : "Hide"}</button>
            </article>
          )}

          {tab === "history" && history.filter(h =>
            (h.action + " " + h.reason + " " + h.target_type)
              .toLowerCase().includes(search.toLowerCase())
          ).map(h =>
            <article key={h.id}>
              <div>
                <strong>{h.action} / {h.target_type} #{h.target_id}</strong>
                <p>{h.reason}</p>
                <small>{new Date(h.created_at).toLocaleString()}</small>
              </div>
            </article>
          )}

          {decision && <div className="sl-enforce-decision">
            <strong>{decision.action}: {decision.label}</strong>

            <textarea
              aria-label="Moderation reason"
              placeholder="Explain the reason for this decision"
              value={reason}
              maxLength={1000}
              onChange={e => setReason(e.target.value)}
            />

            <button disabled={busy || reason.trim().length < 5}
              onClick={() => void apply()}>
              {busy ? "Saving..." : "Confirm decision"}
            </button>

            <button disabled={busy}
              onClick={() => setDecision(null)}>
              Cancel
            </button>
          </div>}
        </section>
      </div>, document.body
    )}
  </>;
}
