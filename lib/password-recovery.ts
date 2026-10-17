/** Recovery credentials live in memory only; no URL or token belongs in browser storage. */
export const RECOVERY_URL = "https://www.futuretimesevents.com/reset-password";
export const RECOVERY_MARKER_KEY = "fte:password-recovery";
export const RESET_COOLDOWN_KEY = "fte:password-reset-next-send";
export const RECOVERY_SESSION_MS = 15 * 60 * 1000;
export const RESET_COOLDOWN_SECONDS = 60;
export type RecoveryLink =
  | { kind: "token"; tokenHash: string }
  | { kind: "code"; code: string }
  | { kind: "legacy"; accessToken: string; refreshToken: string }
  | { kind: "missing" }
  | { kind: "invalid" };
export interface RecoveryMarker {
  userId: string;
  verifiedAt: number;
}
export interface RecoveryAuth {
  verifyOtp(input: {
    token_hash: string;
    type: "recovery";
  }): Promise<{ error: unknown }>;
  exchangeCodeForSession(code: string): Promise<{ error: unknown }>;
  setSession(input: {
    access_token: string;
    refresh_token: string;
  }): Promise<{ error: unknown }>;
  getUser(): Promise<{
    data: { user: { id: string; email?: string } | null };
    error: unknown;
  }>;
}
export function parseRecoveryLink(href: string): RecoveryLink {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return { kind: "invalid" };
  }
  const query = url.searchParams,
    hash = new URLSearchParams(url.hash.slice(1));
  if (
    query.has("error") ||
    query.has("error_code") ||
    hash.has("error") ||
    hash.has("error_code")
  )
    return { kind: "invalid" };
  const token = query.get("token_hash"),
    code = query.get("code");
  const access = hash.get("access_token"),
    refresh = hash.get("refresh_token");
  const hasToken = query.has("token_hash"),
    hasCode = query.has("code"),
    hasLegacy = hash.has("access_token") || hash.has("refresh_token");
  if ([hasToken, hasCode, hasLegacy].filter(Boolean).length > 1)
    return { kind: "invalid" };
  if (query.getAll("token_hash").length > 1 || query.getAll("code").length > 1)
    return { kind: "invalid" };
  if (hasToken)
    return token && token.length <= 2048 && query.get("type") === "recovery"
      ? { kind: "token", tokenHash: token }
      : { kind: "invalid" };
  if (hasCode)
    return code &&
      code.length <= 2048 &&
      (!query.has("type") || query.get("type") === "recovery")
      ? { kind: "code", code }
      : { kind: "invalid" };
  if (hasLegacy)
    return access &&
      refresh &&
      access.length <= 16384 &&
      refresh.length <= 2048 &&
      hash.get("type") === "recovery"
      ? { kind: "legacy", accessToken: access, refreshToken: refresh }
      : { kind: "invalid" };
  return query.has("type") || hash.has("type")
    ? { kind: "invalid" }
    : { kind: "missing" };
}
export async function verifyRecoveryLink(
  auth: RecoveryAuth,
  link: RecoveryLink,
) {
  if (link.kind === "missing" || link.kind === "invalid")
    throw new Error("Invalid recovery link");
  const result =
    link.kind === "token"
      ? await auth.verifyOtp({ token_hash: link.tokenHash, type: "recovery" })
      : link.kind === "code"
        ? await auth.exchangeCodeForSession(link.code)
        : await auth.setSession({
            access_token: link.accessToken,
            refresh_token: link.refreshToken,
          });
  if (result.error) throw new Error("Invalid recovery link");
  const { data, error } = await auth.getUser();
  if (error || !data.user) throw new Error("Invalid recovery session");
  return data.user;
}
export function readRecoveryMarker(
  value: string | null,
  now = Date.now(),
): RecoveryMarker | null {
  try {
    const marker: unknown = JSON.parse(value ?? "null");
    if (
      !marker ||
      typeof marker !== "object" ||
      !("userId" in marker) ||
      !("verifiedAt" in marker)
    )
      return null;
    if (
      typeof marker.userId !== "string" ||
      !marker.userId ||
      typeof marker.verifiedAt !== "number" ||
      !Number.isFinite(marker.verifiedAt)
    )
      return null;
    if (
      marker.verifiedAt > now ||
      now - marker.verifiedAt >= RECOVERY_SESSION_MS
    )
      return null;
    return { userId: marker.userId, verifiedAt: marker.verifiedAt };
  } catch {
    return null;
  }
}
export function recoveryRedirect(origin: string) {
  try {
    const url = new URL(origin);
    if (
      ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) &&
      ["http:", "https:"].includes(url.protocol)
    )
      return `${url.origin}/reset-password`;
  } catch {
    /* Use the canonical production receiver. */
  }
  return RECOVERY_URL;
}
export function cooldownSeconds(deadline: number, now = Date.now()) {
  return Number.isFinite(deadline)
    ? Math.max(
        0,
        Math.min(RESET_COOLDOWN_SECONDS, Math.ceil((deadline - now) / 1000)),
      )
    : 0;
}
export function recoveryErrorMessage(error: unknown, updating = false) {
  const code =
    error && typeof error === "object" && "code" in error
      ? String(error.code)
      : "";
  if (
    [
      "over_email_send_rate_limit",
      "over_request_rate_limit",
      "rate_limit_exceeded",
    ].includes(code)
  )
    return "Please wait a minute before trying again.";
  if (updating && code === "same_password")
    return "Choose a password different from your current password.";
  if (updating && code === "weak_password")
    return "Please choose a stronger password. A longer, unique passphrase works well.";
  if (
    updating &&
    [
      "session_not_found",
      "session_expired",
      "otp_expired",
      "reauthentication_needed",
      "reauthentication_not_valid",
    ].includes(code)
  )
    return "Your reset session has expired. Request a new reset link.";
  return updating
    ? "We couldn’t update your password. Please try again or request a fresh link."
    : "We couldn’t send a reset link right now. Please wait a moment and try again.";
}
