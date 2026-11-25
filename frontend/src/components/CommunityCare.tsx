
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { ShieldCheck, Flag, UserRoundX, X } from "lucide-react";
import { safetyApi } from "../services/api";
import type { BlockedUser } from "../services/api";
import "./CommunityCare.css";

export type CareTarget = {
  id: number;
  ownerId: number;
  name: string;
  type: "listing" | "user";
};

export default function CommunityCare({
  target,
  onClose
}: {
  target: CareTarget | null;
  onClose: () => void;
}) {
  const [reason, setReason] = useState("Suspicious activity");
  const [details, setDetails] = useState("");
  const [blocks, setBlocks] = useState<BlockedUser[]>([]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function refresh() {
    try {
      setBlocks(await safetyApi.blocks());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load.");
    }
  }

  useEffect(() => {
    let alive = true;

    safetyApi.blocks().then(data => {
      if (alive) setBlocks(data);
    }).catch(err => {
      if (alive) setError(err.message);
    });

    return () => { alive = false; };
  }, []);

  async function report(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!target || busy) return;

    setBusy(true);
    setError("");
    setMessage("");

    try {
      await safetyApi.report({
        target_type: target.type,
        target_id: target.id,
        reason,
        details
      });

      setMessage("Your report has been submitted for review.");
      setDetails("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to report.");
    } finally {
      setBusy(false);
    }
  }

  async function block() {
    if (!target || busy) return;

    if (!window.confirm(
      "Block this person? Your pending and active connections with them will be cancelled."
    )) return;

    setBusy(true);
    setError("");
    setMessage("");

    try {
      await safetyApi.block(target.ownerId);
      await refresh();
      setMessage("This user has been blocked.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to block.");
    } finally {
      setBusy(false);
    }
  }

  async function unblock(id: number) {
    if (busy) return;

    setBusy(true);
    setError("");
    setMessage("");

    try {
      await safetyApi.unblock(id);
      await refresh();
      setMessage("User unblocked.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to unblock.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="modal-backdrop sl-care-overlay" onClick={onClose}>
      <section
        className="modal sl-care-panel"
        role="dialog"
        aria-modal="true"
        aria-label="Community Care"
        onClick={e => e.stopPropagation()}
      >
        <button className="close-button" onClick={onClose} aria-label="Close">
          <X />
        </button>

        <div className="sl-care-emblem">
          <ShieldCheck size={32} strokeWidth={1.5} />
        </div>

        <div className="section-tag">
          THE GOOD COLLECTIVE / COMMUNITY CARE
        </div>

        <h2>Kindness begins with trust.</h2>

        <p>Help us keep SecondLife safe and respectful for everyone.</p>

        {target && (
          <>
            <div className="sl-care-card">
              <small>CONCERNING</small>
              <strong>{target.name}</strong>
            </div>

            <form onSubmit={report}>
              <h3><Flag size={20} /> Submit a report</h3>

              <label>
                Reason
                <select value={reason} onChange={e => setReason(e.target.value)}>
                  {[
                    "Misleading listing",
                    "Suspicious activity",
                    "Prohibited item",
                    "Harassment",
                    "Spam",
                    "Other"
                  ].map(value => <option key={value}>{value}</option>)}
                </select>
              </label>

              <label>
                Additional information
                <textarea
                  value={details}
                  onChange={e => setDetails(e.target.value)}
                  maxLength={1000}
                  rows={4}
                  placeholder="Tell us what happened..."
                />
              </label>

              <button className="button blue" disabled={busy} type="submit">
                Submit confidential report
              </button>
            </form>

            <button
              className="sl-care-block"
              disabled={busy || blocks.some(b => b.id === target.ownerId)}
              onClick={block}
            >
              <UserRoundX size={19} />
              {blocks.some(b => b.id === target.ownerId)
                ? "User already blocked"
                : "Block this person"}
            </button>
          </>
        )}

        <div className="sl-care-guidelines">
          <h3>Our community promises</h3>
          <p>Give freely. Never demand payment for donations.</p>
          <p>Share only safe, lawful and usable belongings.</p>
          <p>No weapons, illegal substances or unsafe products.</p>
          <p>Respect privacy. Never share passwords, OTPs or home addresses.</p>
          <p>Arrange exchanges in safe public locations.</p>
        </div>

        <h3>Blocked accounts</h3>

        {blocks.length === 0 && <p>No blocked accounts.</p>}

        {blocks.map(user => (
          <div className="sl-care-user" key={user.id}>
            <span>{user.name}</span>
            <button disabled={busy} onClick={() => unblock(user.id)}>
              Unblock
            </button>
          </div>
        ))}

        {message && <p className="sl-care-success" role="status">{message}</p>}
        {error && <p className="sl-auth-error" role="alert">{error}</p>}
      </section>
    </div>
  );
}
