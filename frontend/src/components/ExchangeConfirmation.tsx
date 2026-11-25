
import { useEffect, useState } from "react";
import { CheckCircle2, PackageCheck, Heart } from "lucide-react";
import { impactApi } from "../services/api";
import type { ExchangeStatus } from "../services/api";
import "./ImpactExperience.css";

export default function ExchangeConfirmation({
  id,
  onCompleted
}: {
  id: number;
  onCompleted: () => void;
}) {
  const [status, setStatus] = useState<ExchangeStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;

    async function update() {
      try {
        const result = await impactApi.status(id);

        if (alive) {
          setStatus(result);
          setError("");
        }
      } catch (err) {
        if (alive) {
          setError(err instanceof Error ? err.message : "Unable to load exchange.");
        }
      }
    }

    void update();

    const timer = window.setInterval(update, 4000);

    return () => {
      alive = false;
      window.clearInterval(timer);
    };
  }, [id]);

  async function confirm() {
    if (busy || !status) return;

    const question = status.my_role === "donor"
      ? "Have you physically handed over this item?"
      : "Have you physically received this item?";

    if (!window.confirm(question)) return;

    setBusy(true);
    setError("");

    try {
      const result = await impactApi.confirm(id);

      setStatus(result);

      if (result.status === "completed") onCompleted();

    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to confirm.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="sl-exchange">
      <div className="section-tag">THE NEXT CHAPTER</div>

      {status?.status === "completed" ? (
        <>
          <Heart size={34} />
          <h3>Another life begins.</h3>
          <p>Both people have confirmed the exchange. Your impact has been recorded.</p>
        </>
      ) : (
        <>
          <h3><PackageCheck size={23} /> Complete the exchange</h3>

          <p>Confirm only after the item has actually been handed over.</p>

          {status && (
            <>
              <div className="sl-confirmation-row">
                <span>Donor confirmation</span>
                <strong>{status.donor_confirmed ? "Confirmed" : "Waiting"}</strong>
              </div>

              <div className="sl-confirmation-row">
                <span>Recipient confirmation</span>
                <strong>{status.recipient_confirmed ? "Confirmed" : "Waiting"}</strong>
              </div>

              <button
                className="button blue"
                disabled={busy || status.my_confirmed || status.status !== "accepted"}
                onClick={confirm}
              >
                {busy ? "Confirming..." :
                  status.my_confirmed ? "Confirmation recorded" :
                  status.my_role === "donor" ? "Confirm handover" :
                  "Confirm receipt"}
                <CheckCircle2 size={19} />
              </button>
            </>
          )}
        </>
      )}

      {error && <p role="alert" className="sl-auth-error">{error}</p>}
    </section>
  );
}
