
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";

import {
  Bell, X, Heart, Gift, MessageCircle,
  CheckCheck, PackageCheck, ArrowUpRight, RefreshCw
} from "lucide-react";

import { notificationApi } from "../services/api";
import type { NotificationFeed } from "../services/api";

import "./Notifications.css";

export default function Notifications({
  onOpenInbox
}: {
  onOpenInbox: () => void;
}) {
  const [open, setOpen] = useState(false);

  const [feed, setFeed] = useState<NotificationFeed>({
    unread: 0,
    items: []
  });

  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  async function refresh() {
    try {
      setFeed(await notificationApi.list());
      setError("");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load notifications."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let alive = true;

    async function poll() {
      try {
        const result = await notificationApi.list();

        if (alive) {
          setFeed(result);
          setError("");
        }
      } catch (err) {
        if (alive) {
          setError(
            err instanceof Error ? err.message : "Notifications unavailable."
          );
        }
      } finally {
        if (alive) setLoading(false);
      }
    }

    void poll();

    const timer = window.setInterval(poll, 10000);

    return () => {
      alive = false;
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    if (!open) return;

    function escape(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }

    window.addEventListener("keydown", escape);

    return () => window.removeEventListener("keydown", escape);
  }, [open]);

  async function readAll() {
    if (busy) return;

    setBusy(true);

    try {
      await notificationApi.readAll();
      await refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to update notifications."
      );
    } finally {
      setBusy(false);
    }
  }

  async function openNotification(id: string) {
    if (busy) return;

    setBusy(true);

    try {
      await notificationApi.read(id);
      await refresh();

      setOpen(false);
      onOpenInbox();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to open notification."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        className="sl-notification-bell"
        aria-label={`Notifications, ${feed.unread} unread`}
        title="Notifications"
        aria-expanded={open}
        onClick={() => {
          setOpen(true);
          void refresh();
        }}
      >
        <Bell size={21} strokeWidth={1.7} />

        {feed.unread > 0 && (
          <span className="sl-unread-count">
            {feed.unread > 99 ? "99+" : feed.unread}
          </span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            className="modal-backdrop sl-notification-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setOpen(false)}
          >
            <motion.section
              className="modal sl-notification-panel"
              role="dialog"
              aria-modal="true"
              aria-label="Notifications"
              initial={{ opacity: 0, y: 25 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 15 }}
              onClick={event => event.stopPropagation()}
            >
              <button
                className="close-button"
                aria-label="Close notifications"
                onClick={() => setOpen(false)}
              >
                <X />
              </button>

              <div className="section-tag">
                THE GOOD COLLECTIVE.
              </div>

              <h2>Good things are <em>happening.</em></h2>

              <p className="sl-notification-intro">
                Little moments. Meaningful connections.
              </p>

              <div className="sl-notification-toolbar">
                <strong>{feed.unread} unread</strong>

                <button
                  disabled={busy || feed.unread === 0}
                  onClick={readAll}
                >
                  <CheckCheck size={16} />
                  Mark all as read
                </button>

                <button
                  aria-label="Refresh notifications"
                  onClick={refresh}
                >
                  <RefreshCw size={17} />
                </button>
              </div>

              {loading && <p>Finding your updates...</p>}

              {error && (
                <div role="alert" className="sl-auth-error">
                  {error}
                </div>
              )}

              {!loading && !error && feed.items.length === 0 && (
                <div className="sl-notification-empty">
                  <Bell size={46} strokeWidth={1.2} />
                  <h3>All quiet for now.</h3>
                  <p>Good things take time. Your updates will appear here.</p>
                </div>
              )}

              <div className="sl-notification-list">
                {feed.items.map(item => {
                  const Icon =
                    item.kind === "message" ? MessageCircle :
                    item.kind === "accepted" ? Heart :
                    item.kind === "completed" ? PackageCheck :
                    Gift;

                  return (
                    <button
                      key={item.id}
                      disabled={busy}
                      className={`sl-notification-item ${item.read ? "read" : "unread"}`}
                      onClick={() => openNotification(item.id)}
                    >
                      <div className={`sl-notification-icon ${item.kind}`}>
                        <Icon size={23} strokeWidth={1.5} />
                      </div>

                      <div className="sl-notification-content">
                        <strong>{item.title}</strong>
                        <p>{item.description}</p>
                        <small>
                          Open inbox <ArrowUpRight size={12} />
                        </small>
                      </div>

                      {!item.read && (
                        <span
                          className="sl-notification-dot"
                          aria-label="Unread"
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="sl-notification-footer">
                <Heart size={15} />
                A little more human.
              </div>
            </motion.section>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
