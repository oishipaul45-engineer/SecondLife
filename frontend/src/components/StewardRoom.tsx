
import { useEffect, useState } from "react";

import {
  ShieldCheck, Users, Package,
  HandHeart, Flag, X, RefreshCw,
  BookOpen, ClipboardList
} from "lucide-react";

import { adminApi } from "../services/api";

import type {
  AdminOverview,
  AdminReport,
  AdminAudit
} from "../services/api";

import "./StewardRoom.css";

export default function StewardRoom({
  userId
}: {
  userId: number;
}) {
  const [allowed, setAllowed] = useState(false);
  const [open, setOpen] = useState(false);

  const [overview, setOverview] =
    useState<AdminOverview | null>(null);

  const [reports, setReports] =
    useState<AdminReport[]>([]);

  const [audit, setAudit] =
    useState<AdminAudit[]>([]);

  const [tab, setTab] =
    useState<"reports" | "audit">("reports");

  const [filter, setFilter] = useState("pending");

  const [selected, setSelected] =
    useState<AdminReport | null>(null);

  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let alive = true;

    setAllowed(false);
    setOpen(false);

    adminApi.access()
      .then(result => {
        if (alive) setAllowed(result.allowed);
      })
      .catch(() => {
        if (alive) setAllowed(false);
      });

    return () => { alive = false; };
  }, [userId]);

  async function refresh() {
    setLoading(true);
    setError("");

    try {
      const [stats, queue, history] =
        await Promise.all([
          adminApi.overview(),
          adminApi.reports(),
          adminApi.audit()
        ]);

      setOverview(stats);
      setReports(queue);
      setAudit(history);

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load administration data."
      );

    } finally {
      setLoading(false);
    }
  }

  async function decide(
    status: "resolved" | "dismissed"
  ) {
    if (!selected || !note.trim() || busy) return;

    setBusy(true);
    setError("");
    setMessage("");

    try {
      await adminApi.review(
        selected.id,
        status,
        note.trim()
      );

      setSelected(null);
      setNote("");
      setMessage("Review saved to the moderation history.");

      await refresh();

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to save review."
      );

    } finally {
      setBusy(false);
    }
  }

  if (!allowed) return null;

  const cards = [
    {
      title: "Community members",
      value: overview?.members,
      icon: Users
    },
    {
      title: "Active listings",
      value: overview?.active_listings,
      icon: Package
    },
    {
      title: "Completed exchanges",
      value: overview?.completed,
      icon: HandHeart
    },
    {
      title: "Pending reports",
      value: overview?.pending_reports,
      icon: Flag
    },
    {
      title: "Available donations",
      value: overview?.donations,
      icon: Package
    },
    {
      title: "Community requests",
      value: overview?.requests,
      icon: BookOpen
    }
  ];

  const visibleReports = reports.filter(
    item => filter === "all" || item.status === filter
  );

  return (
    <>
      <button
        className="sl-steward-trigger"
        title="The Steward Room"
        aria-label="Administration"
        onClick={() => {
          setOpen(true);
          void refresh();
        }}
      >
        <ShieldCheck size={21} />
        <span>Admin</span>
      </button>

      {open && (
        <div
          className="modal-backdrop sl-steward-overlay"
          onClick={() => setOpen(false)}
        >
          <section
            className="modal sl-steward-panel"
            role="dialog"
            aria-modal="true"
            aria-label="The Steward Room"
            onClick={event => event.stopPropagation()}
            onKeyDown={event => {
              if (event.key === "Escape") setOpen(false);
            }}
          >
            <button
              className="close-button"
              aria-label="Close administration"
              autoFocus
              onClick={() => setOpen(false)}
            >
              <X />
            </button>

            <div className="sl-steward-emblem">
              <ShieldCheck size={33} strokeWidth={1.5} />
            </div>

            <div className="section-tag">
              PRIVATE ADMINISTRATION / THE GOOD COLLECTIVE
            </div>

            <h2>The Steward <em>Room.</em></h2>

            <p className="sl-steward-intro">
              Taking care of a community that cares.
            </p>

            <div className="sl-steward-stats">
              {cards.map((card, index) => {
                const Icon = card.icon;

                return (
                  <article
                    key={card.title}
                    className={`sl-steward-stat tone-${index % 4}`}
                  >
                    <Icon size={22} strokeWidth={1.5} />

                    <strong>{card.value ?? "-"}</strong>

                    <span>{card.title}</span>
                  </article>
                );
              })}
            </div>

            <div className="sl-steward-toolbar">
              <button
                className={tab === "reports" ? "active" : ""}
                onClick={() => setTab("reports")}
              >
                <Flag size={16} /> Reports
              </button>

              <button
                className={tab === "audit" ? "active" : ""}
                onClick={() => setTab("audit")}
              >
                <ClipboardList size={16} /> History
              </button>

              <button
                disabled={loading}
                onClick={refresh}
              >
                <RefreshCw size={16} /> Refresh
              </button>
            </div>

            {loading && <p>Refreshing community data...</p>}

            {error && (
              <p className="sl-steward-error" role="alert">
                {error}
              </p>
            )}

            {message && (
              <p className="sl-steward-success" role="status">
                {message}
              </p>
            )}

            {tab === "reports" && (
              <>
                <h3>Moderation queue</h3>

                <div className="sl-steward-filters">
                  {[
                    "pending",
                    "resolved",
                    "dismissed",
                    "all"
                  ].map(value => (
                    <button
                      key={value}
                      aria-pressed={filter === value}
                      className={filter === value ? "active" : ""}
                      onClick={() => setFilter(value)}
                    >
                      {value}
                    </button>
                  ))}
                </div>

                {!loading && !error &&
                  visibleReports.length === 0 && (
                    <div className="sl-steward-empty">
                      <ShieldCheck size={44} strokeWidth={1.2} />
                      <h3>Nothing to review here.</h3>
                      <p>Community reports will appear in this space.</p>
                    </div>
                  )}

                {visibleReports.map(report => (
                  <article
                    className="sl-steward-report"
                    key={report.id}
                  >
                    <div className="sl-steward-report-heading">
                      <small>REPORT #{report.id}</small>
                      <span>{report.status}</span>
                    </div>

                    <h3>{report.reason}</h3>

                    <p>
                      {report.target_type}: {report.target_name}
                    </p>

                    <p>{report.details || "No additional details."}</p>

                    <small>
                      {new Date(report.created_at).toLocaleString()}
                    </small>

                    {report.status === "pending" && (
                      <button
                        className="sl-steward-review"
                        onClick={() => {
                          setSelected(report);
                          setNote("");
                        }}
                      >
                        Review report
                      </button>
                    )}
                  </article>
                ))}

                {selected && (
                  <div className="sl-steward-decision">
                    <h3>Review report #{selected.id}</h3>

                    <p>{selected.reason}</p>
                    <p>{selected.target_name}</p>

                    <label>
                      Internal review note

                      <textarea
                        value={note}
                        onChange={event => setNote(event.target.value)}
                        maxLength={1000}
                        rows={4}
                        placeholder="Explain your decision..."
                      />
                    </label>

                    <p className="sl-steward-warning">
                      These actions record your decision.
                      They do not automatically remove a listing
                      or suspend an account.
                    </p>

                    <div className="sl-steward-decisions">
                      <button
                        disabled={busy || !note.trim()}
                        onClick={() => decide("resolved")}
                      >
                        Mark reviewed / resolved
                      </button>

                      <button
                        disabled={busy || !note.trim()}
                        onClick={() => decide("dismissed")}
                      >
                        Dismiss report
                      </button>

                      <button
                        disabled={busy}
                        onClick={() => setSelected(null)}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}

            {tab === "audit" && (
              <>
                <h3>Moderation history</h3>

                {!loading && audit.length === 0 && (
                  <p>No moderation decisions recorded yet.</p>
                )}

                {audit.map(item => (
                  <article
                    key={item.id}
                    className="sl-steward-report"
                  >
                    <small>REPORT #{item.report_id}</small>

                    <h3>{item.new_status}</h3>

                    <p>{item.note}</p>

                    <small>
                      Admin #{item.admin_id} |
                      {new Date(item.created_at).toLocaleString()}
                    </small>
                  </article>
                ))}
              </>
            )}

            <div className="sl-steward-footer">
              Protect the people. Preserve the purpose.
            </div>
          </section>
        </div>
      )}
    </>
  );
}
