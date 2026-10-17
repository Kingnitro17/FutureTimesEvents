"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  LockKeyhole,
  Mail,
  CheckCircle2,
  Eye,
  EyeOff,
  ArrowLeft,
  ShieldCheck,
  RefreshCw,
} from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import {
  recoveryEmailSchema,
  newPasswordSchema,
} from "@/lib/account-validation";
import {
  parseRecoveryLink,
  verifyRecoveryLink,
  readRecoveryMarker,
  recoveryRedirect,
  cooldownSeconds,
  recoveryErrorMessage,
  RECOVERY_MARKER_KEY,
  RESET_COOLDOWN_KEY,
  RESET_COOLDOWN_SECONDS,
  type RecoveryLink,
  type RecoveryMarker,
} from "@/lib/password-recovery";

type Stage = "loading" | "confirm" | "ready" | "invalid";
function readStorage(key: string) {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}
function writeStorage(key: string, value?: string) {
  try {
    if (value === undefined) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, value);
  } catch {
    /* The flow also works without storage; refreshing requires a new link. */
  }
}

export default function PasswordRecovery({
  reset = false,
}: {
  reset?: boolean;
}) {
  const [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [confirm, setConfirm] = useState("");
  const [stage, setStage] = useState<Stage>(reset ? "loading" : "ready");
  const [busy, setBusy] = useState(false),
    [sent, setSent] = useState(false),
    [error, setError] = useState("");
  const [show, setShow] = useState(false),
    [showConfirm, setShowConfirm] = useState(false);
  const [remaining, setRemaining] = useState(0),
    [verifiedEmail, setVerifiedEmail] = useState(""),
    [sessionWarning, setSessionWarning] = useState(false);
  const link = useRef<RecoveryLink>({ kind: "missing" }),
    marker = useRef<RecoveryMarker | null>(null);
  const lock = useRef(false),
    initialization = useRef<Promise<{ stage: Stage; email?: string }> | null>(
      null,
    );
  const emailInput = useRef<HTMLInputElement>(null),
    passwordInput = useRef<HTMLInputElement>(null);
  const deadline = useRef(0);
  useEffect(() => {
    if (!reset) {
      deadline.current = Number(readStorage(RESET_COOLDOWN_KEY)) || 0;
      const tick = () => setRemaining(cooldownSeconds(deadline.current));
      tick();
      const timer = window.setInterval(tick, 1000);
      return () => window.clearInterval(timer);
    }
    let active = true;
    if (!initialization.current)
      initialization.current = (async () => {
        // Loading the page never consumes a link: email security scanners may visit it.
        link.current = parseRecoveryLink(window.location.href);
        window.history.replaceState(null, "", "/reset-password");
        if (link.current.kind === "invalid") {
          writeStorage(RECOVERY_MARKER_KEY);
          return { stage: "invalid" as const };
        }
        if (link.current.kind !== "missing") {
          writeStorage(RECOVERY_MARKER_KEY);
          return { stage: "confirm" as const };
        }
        const saved = readRecoveryMarker(readStorage(RECOVERY_MARKER_KEY));
        if (!saved) return { stage: "invalid" as const };
        const { data, error } = await getSupabaseBrowserClient().auth.getUser();
        if (error || data.user?.id !== saved.userId) {
          writeStorage(RECOVERY_MARKER_KEY);
          return { stage: "invalid" as const };
        }
        marker.current = saved;
        return { stage: "ready" as const, email: data.user.email };
      })().catch(() => ({ stage: "invalid" as const }));
    void initialization.current.then((result) => {
      if (active) {
        setStage(result.stage);
        setVerifiedEmail(result.email ?? "");
      }
    });
    return () => {
      active = false;
    };
  }, [reset]);

  function beginCooldown() {
    deadline.current = Date.now() + RESET_COOLDOWN_SECONDS * 1000;
    writeStorage(RESET_COOLDOWN_KEY, String(deadline.current));
    setRemaining(RESET_COOLDOWN_SECONDS);
  }
  async function continueRecovery() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const user = await verifyRecoveryLink(
        getSupabaseBrowserClient().auth,
        link.current,
      );
      link.current = { kind: "missing" };
      marker.current = { userId: user.id, verifiedAt: Date.now() };
      writeStorage(RECOVERY_MARKER_KEY, JSON.stringify(marker.current));
      setVerifiedEmail(user.email ?? "");
      setStage("ready");
    } catch {
      link.current = { kind: "missing" };
      writeStorage(RECOVERY_MARKER_KEY);
      setStage("invalid");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  async function submit(e?: React.FormEvent) {
    e?.preventDefault();
    if (lock.current || (!reset && cooldownSeconds(deadline.current) > 0))
      return;
    setError("");
    const parsed = reset
      ? newPasswordSchema.safeParse({ password, confirm })
      : recoveryEmailSchema.safeParse(email);
    if (!parsed.success) {
      setError(parsed.error.issues[0].message);
      if (reset) passwordInput.current?.focus();
      else emailInput.current?.focus();
      return;
    }
    lock.current = true;
    setBusy(true);
    try {
      const client = getSupabaseBrowserClient();
      if (reset) {
        const proof = readRecoveryMarker(
          marker.current ? JSON.stringify(marker.current) : null,
        );
        if (!proof) {
          setStage("invalid");
          return;
        }
        // Never reset a different account if another tab changed the session.
        const current = await client.auth.getUser();
        if (current.error || current.data.user?.id !== proof.userId) {
          writeStorage(RECOVERY_MARKER_KEY);
          marker.current = null;
          setStage("invalid");
          return;
        }
        const result = await client.auth.updateUser({ password });
        if (result.error) throw result.error;
        setPassword("");
        setConfirm("");
        marker.current = null;
        writeStorage(RECOVERY_MARKER_KEY);
        // Password changes succeeded even if a later sign-out request fails.
        try {
          const result = await client.auth.signOut({ scope: "global" });
          setSessionWarning(!!result.error);
        } catch {
          setSessionWarning(true);
        }
        setSent(true);
      } else {
        const result = await client.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: recoveryRedirect(window.location.origin),
        });
        if (result.error) {
          if (
            [
              "over_email_send_rate_limit",
              "over_request_rate_limit",
              "rate_limit_exceeded",
            ].includes(result.error.code ?? "")
          )
            beginCooldown();
          throw result.error;
        }
        beginCooldown();
        setSent(true);
      }
    } catch (cause) {
      if (!reset) setSent(false);
      setError(recoveryErrorMessage(cause, reset));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  const invalid = reset && stage === "invalid" && !sent;
  const title = sent
    ? reset
      ? "Password updated."
      : "Check your inbox."
    : invalid
      ? "Let’s get you a fresh link."
      : reset
        ? "Reset your password."
        : "Forgot your password?";
  return (
    <div className="recovery-page container">
      <section
        className="recovery-card"
        aria-labelledby="recovery-title"
        aria-busy={busy}
      >
        <Link
          href="/"
          className="recovery-brand"
          aria-label="Future Times Events home"
        >
          <Image src="/assets/app-logo.webp" width={48} height={48} alt="" />
          <span>
            future times<small>EVENTS</small>
          </span>
        </Link>
        <div className="recovery-heading">
          <span className="ft-eyebrow">ONE ACCOUNT. APP & WEB.</span>
          <h1 id="recovery-title">{title}</h1>
          <p>
            {sent
              ? reset
                ? "Your new password works on the Future Times app and website. Sign in again to carry on."
                : "If an account exists for that email, we’ll send a secure reset link. Check your spam or junk folder too."
              : invalid
                ? "This link is missing, has expired, or has already been used. Request a new one to continue."
                : reset
                  ? stage === "ready"
                    ? "Choose a unique password you haven’t used before."
                    : "You’re in the right place. Continue to securely verify your reset link."
                  : "Enter your account email. We’ll send you a secure link to choose a new password on our website."}
          </p>
        </div>
        {sent ? (
          <div className="recovery-success" role="status">
            <CheckCircle2 size={32} aria-hidden />
            {reset ? (
              <>
                {sessionWarning && (
                  <p className="recovery-error">
                    Your password is updated, but we couldn’t close existing
                    sessions. Sign out on any devices you don’t recognise.
                  </p>
                )}
                <Link href="/login" className="ft-button ft-button-primary">
                  Back to sign in
                </Link>
                <p>
                  Using the app? Return to Future Times and sign in with your
                  new password.
                </p>
              </>
            ) : (
              <>
                <div className="recovery-email-note">
                  <Mail size={18} aria-hidden />
                  <span>
                    Requested for <strong>{email.trim()}</strong>
                  </span>
                </div>
                <p>
                  The email link opens the website and can only be used once.
                  After resetting, use your new password on either platform.
                </p>
                <button
                  type="button"
                  className="ft-button ft-button-primary"
                  disabled={busy || remaining > 0}
                  onClick={() => void submit()}
                >
                  {busy
                    ? "Sending your link…"
                    : remaining > 0
                      ? `Send another link in ${remaining}s`
                      : "Send another link"}
                </button>
                <button
                  type="button"
                  className="ft-text-link"
                  onClick={() => {
                    setSent(false);
                    setError("");
                  }}
                >
                  Use a different email
                </button>
                <Link className="ft-text-link" href="/login">
                  Back to sign in
                </Link>
              </>
            )}
          </div>
        ) : invalid ? (
          <Link className="ft-button ft-button-primary" href="/forgot-password">
            Request a new reset link
          </Link>
        ) : (
          <>
            {reset && stage === "loading" ? (
              <p className="recovery-checking" role="status">
                <RefreshCw size={18} aria-hidden />
                Checking your reset session…
              </p>
            ) : reset && stage === "confirm" ? (
              <>
                <button
                  type="button"
                  disabled={busy}
                  className="ft-button ft-button-primary"
                  onClick={() => void continueRecovery()}
                >
                  <ShieldCheck size={18} aria-hidden />
                  {busy ? "Verifying your link…" : "Continue securely"}
                </button>
                <Link href="/forgot-password" className="ft-text-link">
                  Request a different reset link
                </Link>
              </>
            ) : (
              <form className="ft-form" onSubmit={submit} noValidate>
                {!reset ? (
                  <label htmlFor="recovery-email">
                    Email address
                    <div className="recovery-input">
                      <Mail size={18} aria-hidden />
                      <input
                        id="recovery-email"
                        ref={emailInput}
                        type="email"
                        autoComplete="email"
                        inputMode="email"
                        autoCapitalize="none"
                        spellCheck={false}
                        placeholder="you@example.com"
                        value={email}
                        disabled={busy}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          setError("");
                        }}
                        required
                        maxLength={254}
                        aria-invalid={!!error}
                        aria-describedby={error ? "recovery-error" : undefined}
                      />
                    </div>
                  </label>
                ) : (
                  <>
                    {verifiedEmail && (
                      <p className="recovery-email-note">
                        <ShieldCheck size={18} aria-hidden />
                        <span>
                          Resetting password for{" "}
                          <strong>{verifiedEmail}</strong>
                        </span>
                      </p>
                    )}
                    <label htmlFor="recovery-password">
                      New password
                      <div className="recovery-input">
                        <LockKeyhole size={18} aria-hidden />
                        <input
                          id="recovery-password"
                          ref={passwordInput}
                          type={show ? "text" : "password"}
                          autoComplete="new-password"
                          value={password}
                          disabled={busy}
                          onChange={(e) => {
                            setPassword(e.target.value);
                            setError("");
                          }}
                          minLength={12}
                          maxLength={128}
                          required
                          aria-describedby="recovery-password-help"
                        />
                        <button
                          type="button"
                          aria-label={
                            show ? "Hide new password" : "Show new password"
                          }
                          aria-pressed={show}
                          onClick={() => setShow(!show)}
                        >
                          {show ? <EyeOff size={18} /> : <Eye size={18} />}
                        </button>
                      </div>
                      <small id="recovery-password-help">
                        At least 12 characters, including uppercase, lowercase and a number.
                      </small>
                    </label>
                    <label htmlFor="recovery-confirm">
                      Confirm new password
                      <div className="recovery-input">
                        <LockKeyhole size={18} aria-hidden />
                        <input
                          id="recovery-confirm"
                          type={showConfirm ? "text" : "password"}
                          autoComplete="new-password"
                          value={confirm}
                          disabled={busy}
                          onChange={(e) => {
                            setConfirm(e.target.value);
                            setError("");
                          }}
                          maxLength={128}
                          required
                          aria-describedby={
                            error ? "recovery-error" : undefined
                          }
                        />
                        <button
                          type="button"
                          aria-label={
                            showConfirm
                              ? "Hide password confirmation"
                              : "Show password confirmation"
                          }
                          aria-pressed={showConfirm}
                          onClick={() => setShowConfirm(!showConfirm)}
                        >
                          {showConfirm ? (
                            <EyeOff size={18} />
                          ) : (
                            <Eye size={18} />
                          )}
                        </button>
                      </div>
                    </label>
                    <p className="recovery-session-note">
                      For security, we’ll sign your account out on your devices
                      after the reset.
                    </p>
                  </>
                )}
                {error && (
                  <p
                    id="recovery-error"
                    className="recovery-error"
                    role="alert"
                  >
                    {error}
                  </p>
                )}
                <button
                  disabled={busy || (!reset && remaining > 0)}
                  className="ft-button ft-button-primary"
                  type="submit"
                >
                  {busy
                    ? reset
                      ? "Saving your password…"
                      : "Sending your link…"
                    : !reset && remaining > 0
                      ? `Try again in ${remaining}s`
                      : reset
                        ? "Save new password"
                        : "Send reset link"}
                </button>
                {reset && (
                  <Link className="ft-text-link" href="/forgot-password">
                    Need a new reset link?
                  </Link>
                )}
                {!reset && (
                  <Link className="ft-text-link" href="/login">
                    <ArrowLeft size={14} aria-hidden />
                    Back to sign in
                  </Link>
                )}
              </form>
            )}
          </>
        )}
        <div className="recovery-footer">
          <ShieldCheck size={15} aria-hidden />
          <span>Secure recovery for your Future Times account.</span>
        </div>
      </section>
    </div>
  );
}
