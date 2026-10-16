"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { LockKeyhole, Mail, CheckCircle2, Eye, EyeOff } from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import {
  recoveryEmailSchema,
  newPasswordSchema,
} from "@/lib/account-validation";

export default function PasswordRecovery({
  reset = false,
}: {
  reset?: boolean;
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [show, setShow] = useState(false);
  const [ready, setReady] = useState(!reset);
  const verification = useRef<Promise<boolean> | null>(null);
  useEffect(() => {
    if (!reset) return;
    let active = true;
    if (!verification.current)
      verification.current = (async () => {
        const url = new URL(window.location.href);
        const hash = new URLSearchParams(url.hash.slice(1));
        const token = url.searchParams.get("token_hash");
        const code = url.searchParams.get("code");
        const type = url.searchParams.get("type") || hash.get("type");
        window.history.replaceState(null, "", "/reset-password");
        if (url.searchParams.has("error") || hash.has("error")) return false;
        const client = getSupabaseBrowserClient();
        if (token) {
          if (type !== "recovery") return false;
          const { error } = await client.auth.verifyOtp({
            token_hash: token,
            type: "recovery",
          });
          if (error) return false;
        } else if (code) {
          const { error } = await client.auth.exchangeCodeForSession(code);
          if (error) return false;
        } else if (
          hash.get("access_token") &&
          hash.get("refresh_token") &&
          type === "recovery"
        ) {
          const { error } = await client.auth.setSession({
            access_token: hash.get("access_token")!,
            refresh_token: hash.get("refresh_token")!,
          });
          if (error) return false;
        }
        const { data, error } = await client.auth.getUser();
        return !error && !!data.user;
      })().catch(() => false);
    verification.current.then((valid) => {
      if (active) {
        setReady(valid);
        if (!valid)
          setError(
            "This reset link has expired or is invalid. Request a new one below.",
          );
      }
    });
    return () => {
      active = false;
    };
  }, [reset]);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError("");
    const parsed = reset
      ? newPasswordSchema.safeParse({ password, confirm })
      : recoveryEmailSchema.safeParse(email);
    if (!parsed.success) {
      setError(parsed.error.issues[0].message);
      return;
    }
    setBusy(true);
    try {
      const client = getSupabaseBrowserClient();
      const result = reset
        ? await client.auth.updateUser({ password })
        : await client.auth.resetPasswordForEmail(email.trim(), {
            redirectTo: `${window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1" ? window.location.origin : "https://www.futuretimesevents.com"}/reset-password`,
          });
      if (result.error) throw result.error;
      setPassword("");
      setConfirm("");
      setSent(true);
    } catch {
      setError(
        reset
          ? "Your password could not be updated. Request a fresh link and try again."
          : "We could not send a reset link right now. Please wait a moment and try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="recovery-page container">
      <div className="recovery-card">
        <Image
          src="/assets/app-logo.webp"
          width={48}
          height={48}
          alt="Future Times"
        />
        <span className="ft-eyebrow">YOUR FUTURE TIMES ACCOUNT</span>
        <h1>
          {sent
            ? reset
              ? "You’re ready to go."
              : "Check your inbox."
            : reset
              ? "A fresh start."
              : "Forgot your password?"}
        </h1>
        <p>
          {sent
            ? reset
              ? "Your new password works on the website and in the Future Times app."
              : "If an account exists for that email, a reset link is on its way. Check spam too."
            : reset
              ? "Choose a new password for your account."
              : "Enter your account email and we’ll help you get back to the good times."}
        </p>
        {sent ? (
          <div className="recovery-success" role="status">
            <CheckCircle2 size={32} />
            <Link href="/login" className="ft-button ft-button-primary">
              Back to sign in
            </Link>
            {reset && (
              <p>
                You can now return to the app and sign in with your new
                password.
              </p>
            )}
          </div>
        ) : (
          <>
            {reset && !ready && !error && (
              <p role="status">Checking your secure link…</p>
            )}
            {(!reset || ready) && (
              <form className="ft-form" onSubmit={submit}>
                {!reset ? (
                  <label>
                    Email address
                    <div className="recovery-input">
                      <Mail size={18} />
                      <input
                        type="email"
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                        maxLength={254}
                      />
                    </div>
                  </label>
                ) : (
                  <>
                    <label>
                      New password
                      <div className="recovery-input">
                        <LockKeyhole size={18} />
                        <input
                          type={show ? "text" : "password"}
                          autoComplete="new-password"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          minLength={8}
                          maxLength={128}
                          required
                        />
                        <button
                          type="button"
                          aria-label={show ? "Hide password" : "Show password"}
                          onClick={() => setShow(!show)}
                        >
                          {show ? <EyeOff size={18} /> : <Eye size={18} />}
                        </button>
                      </div>
                      <small>
                        At least 8 characters. Use a password you haven’t used
                        before.
                      </small>
                    </label>
                    <label>
                      Confirm password
                      <input
                        type={show ? "text" : "password"}
                        autoComplete="new-password"
                        value={confirm}
                        onChange={(e) => setConfirm(e.target.value)}
                        required
                      />
                    </label>
                  </>
                )}
                <button
                  disabled={busy}
                  className="ft-button ft-button-primary"
                  type="submit"
                >
                  {busy
                    ? "Please wait…"
                    : reset
                      ? "Save new password"
                      : "Send reset link"}
                </button>
              </form>
            )}
            {error && (
              <p className="recovery-error" role="alert">
                {error}
              </p>
            )}
            <Link
              className="ft-text-link"
              href={reset ? "/forgot-password" : "/login"}
            >
              {reset ? "Request a new reset link" : "Back to sign in"}
            </Link>
          </>
        )}
      </div>
    </div>
  );
}
