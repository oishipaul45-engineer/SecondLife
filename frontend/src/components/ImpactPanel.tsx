
import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { X, Heart, Gift, PackageCheck, Users } from "lucide-react";
import { impactApi } from "../services/api";
import type { Impact } from "../services/api";
import "./ImpactExperience.css";

export default function ImpactPanel({
  onClose
}: {
  onClose: () => void;
}) {
  const [data, setData] = useState<Impact | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;

    impactApi.me()
      .then(result => {
        if (alive) setData(result);
      })
      .catch(err => {
        if (alive) setError(err.message);
      });

    function escape(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }

    window.addEventListener("keydown", escape);

    return () => {
      alive = false;
      window.removeEventListener("keydown", escape);
    };
  }, [onClose]);

  return (
    <motion.div
      className="modal-backdrop sl-impact-overlay"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      onClick={onClose}
    >
      <motion.section
        className="modal sl-impact-panel"
        role="dialog"
        aria-modal="true"
        aria-label="My impact"
        initial={{ y: 30 }}
        animate={{ y: 0 }}
        onClick={event => event.stopPropagation()}
      >
        <button className="close-button" onClick={onClose} aria-label="Close">
          <X />
        </button>

        <div className="section-tag">05 / THE GOOD YOU DO</div>

        <h2>Small acts.<br /><em>Big difference.</em></h2>

        <p>Every successful exchange is another story worth celebrating.</p>

        {!data && !error && <p>Discovering your impact...</p>}

        {error && <p className="sl-auth-error" role="alert">{error}</p>}

        {data && (
          <>
            <div className="sl-impact-grid">
              {[
                { value: data.given, label: "Items given", Icon: Gift },
                { value: data.received, label: "Items received", Icon: Heart },
                { value: data.people_helped, label: "People helped", Icon: Users },
                { value: data.completed, label: "Completed exchanges", Icon: PackageCheck }
              ].map(({ value, label, Icon }) => (
                <div key={label} className="sl-impact-stat">
                  <Icon size={24} />
                  <motion.strong
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                  >
                    {String(value).padStart(2, "0")}
                  </motion.strong>
                  <span>{label}</span>
                </div>
              ))}
            </div>

            <div className="section-tag">YOUR KINDNESS JOURNEY</div>

            {data.history.length === 0 ? (
              <div className="sl-impact-empty">
                <Heart size={42} />
                <h3>Your story starts here.</h3>
                <p>Complete your first exchange to see it appear in your journey.</p>
              </div>
            ) : (
              <div className="sl-impact-history">
                {data.history.map(item => (
                  <article key={item.id}>
                    <div>
                      <strong>{item.title}</strong>
                      <small>{item.category} / {item.direction === "given" ? "Passed on" : "Received"}</small>
                    </div>
                    <PackageCheck size={23} />
                  </article>
                ))}
              </div>
            )}

            <small>Statistics reflect exchanges confirmed by both participants.</small>
          </>
        )}
      </motion.section>
    </motion.div>
  );
}
