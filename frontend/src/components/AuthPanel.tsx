import { useState, useEffect } from "react";
import type { FormEvent } from "react";
import { motion } from "motion/react";
import { ArrowUpRight, X, Heart, Recycle, Eye, EyeOff } from "lucide-react";
import { api, saveToken } from "../services/api";
import type { User } from "../services/api";
import "./AuthPanel.css";

type Props = {
  onClose: () => void;
  onSuccess: (user: User) => void;
};

export default function AuthPanel({ onClose, onSuccess }: Props) {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape" && !busy) onClose();
    }

    window.addEventListener("keydown", escape);

    return () => window.removeEventListener("keydown", escape);
  }, [onClose, busy]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (busy) return;

    const form = new FormData(event.currentTarget);

    setBusy(true);
    setError("");

    try {
      const email = String(form.get("email")).trim();
      const password = String(form.get("password"));

      const result = mode === "signup"
        ? await api.signup({
            full_name: String(form.get("full_name")).trim(),
            email,
            password,
            location: String(form.get("location")).trim()
          })
        : await api.login({ email, password });

      saveToken(result.access_token);

      onSuccess(result.user);

    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to continue.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <motion.div
      className="sl-auth-overlay"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <motion.section
        className="sl-auth-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-title"
        initial={{ opacity: 0, y: 35, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 20 }}
      >
        <div className="sl-auth-art">
          <div className="sl-auth-brand">secondlife.</div>

          <div className="sl-auth-orbit">
            <Heart size={110} strokeWidth={1.2} />
          </div>

          <h2>GOOD<br />GOES<br /><em>ROUND.</em></h2>

          <p>Small acts of kindness. A world of difference.</p>

          <div className="sl-auth-sticker">
            <Recycle size={35} />
            <span>GOOD THINGS<br />GO ROUND.</span>
          </div>

          <div className="sl-auth-edition">02 / THE COMMUNITY</div>
        </div>

        <div className="sl-auth-content">
          <button
            className="sl-auth-close"
            aria-label="Close authentication"
            disabled={busy}
            onClick={onClose}
          >
            <X />
          </button>

          <div className="section-tag">KINDNESS STARTS HERE.</div>

          <h2 id="auth-title">
            {mode === "login" ? "Hello again." : "Let's do good."}
          </h2>

          <p>
            {mode === "login"
              ? "Welcome back to a community that cares."
              : "Join a community giving everyday things another story."}
          </p>

          <form onSubmit={submit}>
            {mode === "signup" && (
              <label>
                Full name
                <input
                  autoFocus
                  name="full_name"
                  autoComplete="name"
                  placeholder="Your name"
                  required
                  minLength={2}
                  maxLength={100}
                />
              </label>
            )}

            <label>
              Email address
              <input
                autoFocus={mode === "login"}
                name="email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                required
              />
            </label>

            <label>
              Password
              <div className="sl-password">
                <input
                  name="password"
                  type={visible ? "text" : "password"}
                  autoComplete={mode === "signup" ? "new-password" : "current-password"}
                  placeholder="Your password"
                  minLength={mode === "signup" ? 8 : 1}
                  maxLength={128}
                  required
                />
                <button
                  type="button"
                  aria-label={visible ? "Hide password" : "Show password"}
                  onClick={() => setVisible(!visible)}
                >
                  {visible ? <EyeOff size={19} /> : <Eye size={19} />}
                </button>
              </div>
            </label>

            {mode === "signup" && (
              <label>
                City or locality (optional)
                <input
                  name="location"
                  placeholder="Your city, not your address"
                  maxLength={100}
                />
              </label>
            )}

            {error && (
              <div className="sl-auth-error" role="alert">{error}</div>
            )}

            <button className="button blue" type="submit" disabled={busy}>
              {busy
                ? "Please wait..."
                : mode === "login" ? "Sign in" : "Join SecondLife"}
              <ArrowUpRight />
            </button>
          </form>

          <div className="sl-auth-switch">
            {mode === "login" ? "New around here?" : "Already a member?"}

            <button
              disabled={busy}
              onClick={() => {
                setMode(mode === "login" ? "signup" : "login");
                setError("");
                setVisible(false);
              }}
            >
              {mode === "login" ? "Join the community" : "Sign in"}
            </button>
          </div>

          <div className="sl-auth-note">
            NO PRICE TAGS. NO JUDGEMENT. JUST KINDNESS.
          </div>
        </div>
      </motion.section>
    </motion.div>
  );
}
