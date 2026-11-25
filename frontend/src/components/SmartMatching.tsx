
import { useEffect, useState } from "react";
import { motion } from "motion/react";

import {
  X, Sparkles, ArrowUpRight,
  MapPin, Package, RefreshCw,
  Heart, Gift
} from "lucide-react";

import { matchingApi, imageUrl } from "../services/api";
import type { MatchFeed, Listing } from "../services/api";

import "./SmartMatching.css";

export default function SmartMatching({
  onClose,
  onSelect,
  onCreate
}: {
  onClose: () => void;
  onSelect: (item: Listing) => void;
  onCreate: (kind: "donation" | "request") => void;
}) {
  const [feed, setFeed] = useState<MatchFeed | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function refresh() {
    setLoading(true);
    setError("");

    try {
      setFeed(await matchingApi.mine());
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to find matches."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let alive = true;

    matchingApi.mine()
      .then(data => {
        if (alive) setFeed(data);
      })
      .catch(err => {
        if (alive) setError(err.message);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });

    return () => { alive = false; };
  }, []);

  useEffect(() => {
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }

    window.addEventListener("keydown", escape);

    return () => {
      window.removeEventListener("keydown", escape);
    };
  }, [onClose]);

  return (
    <motion.div
      className="modal-backdrop sl-match-overlay"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <motion.section
        className="modal sl-match-panel"
        role="dialog"
        aria-modal="true"
        aria-label="Smart Matching"
        initial={{ opacity: 0, y: 25 }}
        animate={{ opacity: 1, y: 0 }}
        onClick={event => event.stopPropagation()}
      >
        <button
          className="close-button"
          aria-label="Close matches"
          onClick={onClose}
        >
          <X />
        </button>

        <div className="sl-match-emblem">
          <Sparkles size={31} strokeWidth={1.5} />
        </div>

        <div className="section-tag">
          THE GOOD COLLECTIVE / SMART CONNECTIONS
        </div>

        <h2>Somewhere, there's <em>a match.</em></h2>

        <p className="sl-match-intro">
          Discover belongings and people whose needs
          align with your own.
        </p>

        <div className="sl-match-toolbar">
          <strong>
            {loading
              ? "Finding connections..."
              : `${feed?.total ?? 0} possible matches`}
          </strong>

          <button
            onClick={refresh}
            disabled={loading}
            aria-label="Refresh matches"
          >
            <RefreshCw size={17} />
            Refresh
          </button>
        </div>

        {error && (
          <p className="sl-auth-error" role="alert">
            {error}
          </p>
        )}

        {!loading && !error &&
          feed?.groups.length === 0 && (
          <div className="sl-match-empty">
            <Heart size={45} strokeWidth={1.3} />

            <h3>Every connection starts somewhere.</h3>

            <p>
              Publish an available donation or request
              to discover meaningful matches.
            </p>

            <div className="sl-match-empty-actions">
              <button
                className="button blue"
                onClick={() => onCreate("donation")}
              >
                Give something <Gift size={17} />
              </button>

              <button
                className="button lime"
                onClick={() => onCreate("request")}
              >
                Make a request <ArrowUpRight size={17} />
              </button>
            </div>
          </div>
        )}

        {!loading && !error && feed?.groups.map(group => (
          <section
            className="sl-match-group"
            key={group.source_id}
          >
            <div className="sl-match-source">
              <small>
                YOUR {group.source_kind.toUpperCase()}
              </small>

              <strong>{group.source_title}</strong>
            </div>

            {group.matches.length === 0 && (
              <p className="sl-match-no-results">
                No strong matches yet. Check again as
                more people join the community.
              </p>
            )}

            {group.matches.map(match => (
              <article
                className="sl-match-card"
                key={match.listing.id}
              >
                <div className="sl-match-card-top">
                  <div className="sl-match-photo">
                    {match.listing.image_urls?.length ? (
                      <img
                        src={imageUrl(match.listing.image_urls[0])}
                        alt={match.listing.title}
                        loading="lazy"
                      />
                    ) : (
                      <Package size={34} strokeWidth={1.3} />
                    )}
                  </div>

                  <div className="sl-match-item-info">
                    <small>{match.listing.kind.toUpperCase()}</small>

                    <h3>{match.listing.title}</h3>

                    <span>
                      <MapPin size={13} />
                      {match.listing.location}
                    </span>
                  </div>

                  <div className="sl-match-score">
                    <strong>{match.score}</strong>
                    <small>/ 100</small>
                  </div>
                </div>

                <div className="sl-match-track">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{
                      width: `${match.score}%`
                    }}
                    transition={{ duration: 0.6 }}
                  />
                </div>

                <div className="sl-match-reasons">
                  {match.reasons.map(reason => (
                    <span key={reason}>{reason}</span>
                  ))}
                </div>

                <button
                  className="sl-match-open"
                  onClick={() => onSelect(match.listing)}
                >
                  Explore this match
                  <ArrowUpRight size={17} />
                </button>
              </article>
            ))}
          </section>
        ))}

        <div className="sl-match-footnote">
          <Sparkles size={16} />
          Matches are suggestions based on categories,
          shared words and locality text. They do not
          guarantee suitability or physical proximity.
        </div>

      </motion.section>
    </motion.div>
  );
}
