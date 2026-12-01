"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Copy, RefreshCw, Send, Sparkles, Trash2 } from "lucide-react";
import { z } from "zod";
import { useAuth } from "@/lib/auth-context";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import styles from "./future-ai.module.css";

const reference = z.object({
  id: z.string().uuid(),
  title: z.string(),
  href: z.string().regex(/^\/(events|equipment-hire)\/[a-zA-Z0-9%_-]+$/),
});
const responseSchema = z.object({
  answer: z.string().max(6000),
  remaining: z.number().int().min(0).max(4),
  events: z.array(reference).max(6),
  services: z.array(reference).max(6),
});
type Message = {
  role: "user" | "assistant";
  content: string;
  references?: z.infer<typeof reference>[];
};
const suggestions = [
  "What’s happening in Harare?",
  "Help plan an event for 100 guests",
  "Ndezvipi zviitiko zviri kuuya?",
  "Find sound and stage hire",
];

export default function FutureAIPage() {
  const { user, isLoading } = useAuth();
  // History is in memory only: no shared-device persistence, and never stored in the database.
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState<number | null>(null);
  const [remaining, setRemaining] = useState<number | null>(null);
  const inFlight = useRef(false);
  const generation = useRef(0);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest" });
  }, [messages, busy]);
  useEffect(() => {
    generation.current++;
    const frame = requestAnimationFrame(() => {
      setMessages([]);
      setError("");
      setRemaining(null);
      setDraft("");
    });
    const invalidate = () => {
      generation.current++;
    };
    return () => {
      invalidate();
      cancelAnimationFrame(frame);
    };
  }, [user?.id]);
  async function send(text = draft, regenerate = false) {
    if (inFlight.current || !user || !text.trim()) return;
    if (!navigator.onLine) {
      setError("You’re offline. Reconnect to ask Future AI.");
      return;
    }
    inFlight.current = true;
    setBusy(true);
    setError("");
    setCopied(null);
    const currentGeneration = generation.current;
    const prior = regenerate
      ? messages.slice(0, messages.map((m) => m.role).lastIndexOf("user"))
      : messages;
    const next: Message[] = [...prior, { role: "user", content: text.trim() }];
    setMessages(next);
    setDraft("");
    try {
      const { data, error: invokeError } =
        await getSupabaseBrowserClient().functions.invoke("future-ai", {
          body: {
            message: text.trim(),
            history: prior
              .slice(-6)
              .map((m) => ({
                role: m.role,
                content: m.content.slice(0, 2000),
              })),
          },
        });
      if (invokeError) {
        let message =
          "Future AI is unavailable. Browse events and services below or try again later.";
        if (invokeError.context instanceof Response) {
          const payload = await invokeError.context.json().catch(() => null);
          if (typeof payload?.error === "string")
            message = payload.error.slice(0, 300);
        }
        throw new Error(message);
      }
      const answer = responseSchema.parse(data);
      if (currentGeneration !== generation.current) return;
      setMessages([
        ...next,
        {
          role: "assistant",
          content: answer.answer,
          references: [...answer.events, ...answer.services],
        },
      ]);
      setRemaining(answer.remaining);
    } catch (e) {
      if (currentGeneration === generation.current)
        setError(e instanceof Error ? e.message : "Future AI is unavailable.");
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }
  const lastQuestion = messages.findLast((m) => m.role === "user")?.content;
  return (
    <div className={`container ${styles.page}`}>
      <header className={styles.heading}>
        <Sparkles aria-hidden="true" />
        <div>
          <h1>Future AI</h1>
          <p>Your Zimbabwe event concierge · English & Shona</p>
        </div>
      </header>
      <section className={styles.chat} aria-label="Future AI conversation">
        <div className={styles.toolbar}>
          <span>
            {remaining === null
              ? "Five questions per day · free allowance applies"
              : `${remaining} questions left today`}
          </span>
          <button
            disabled={busy}
            onClick={() => {
              setMessages([]);
              setError("");
            }}
          >
            <Trash2 size={16} /> Clear chat
          </button>
        </div>
        <div
          className={styles.history}
          role="log"
          aria-live="polite"
          aria-busy={busy}
        >
          {!messages.length && (
            <div className={styles.welcome}>
              <h2>Let’s make some plans.</h2>
              <p>
                Find events, compare published services or plan your next
                celebration. Estimates are not quotations, and chat cannot
                confirm bookings.
              </p>
              <div className={styles.suggestions}>
                {suggestions.map((s) => (
                  <button
                    key={s}
                    disabled={!user || busy}
                    onClick={() => void send(s)}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}
          {messages.map((message, i) => (
            <article
              key={i}
              className={
                message.role === "user" ? styles.user : styles.assistant
              }
            >
              <strong>{message.role === "user" ? "You" : "Future AI"}</strong>
              <p>{message.content}</p>
              {!!message.references?.length && (
                <div className={styles.references}>
                  {message.references.map((ref) => (
                    <Link key={ref.id} href={ref.href}>
                      {ref.title}
                      <span>View details</span>
                    </Link>
                  ))}
                </div>
              )}
              {message.role === "assistant" && (
                <button
                  className={styles.copy}
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(message.content);
                      setCopied(i);
                    } catch {
                      setError(
                        "Copy is unavailable. Select the response text to copy it.",
                      );
                    }
                  }}
                >
                  <Copy size={16} />
                  {copied === i ? "Copied" : "Copy"}
                </button>
              )}
            </article>
          ))}
          {busy && (
            <p role="status">Future AI is checking the live catalogue…</p>
          )}
          <div ref={end} />
        </div>
        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}
        {lastQuestion && (
          <button
            className={styles.retry}
            disabled={busy || !user}
            onClick={() => void send(lastQuestion, true)}
          >
            <RefreshCw size={16} /> {error ? "Retry" : "Regenerate"} · uses one
            question
          </button>
        )}
        {!user ? (
          <p className={styles.signin}>
            {isLoading ? (
              "Checking your account…"
            ) : (
              <Link href="/login?next=%2Ffuture-ai">
                Sign in to ask Future AI
              </Link>
            )}
          </p>
        ) : (
          <form
            className={styles.composer}
            onSubmit={(e) => {
              e.preventDefault();
              void send();
            }}
          >
            <label className="sr-only" htmlFor="future-ai-message">
              Your question
            </label>
            <textarea
              id="future-ai-message"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              maxLength={1500}
              rows={2}
              placeholder="Your city, date, interests or budget…"
              disabled={busy}
            />
            <button disabled={busy || !draft.trim()} aria-label="Send question">
              <Send size={20} />
            </button>
          </form>
        )}
        <p className={styles.notice}>
          Questions are sent to Groq to generate answers. Don’t share payment
          details, passwords or ticket QR codes. History lasts only while this
          page is open.
        </p>
      </section>
      <nav className={styles.fallback} aria-label="Browse without AI">
        <Link href="/events">Discover events</Link>
        <Link href="/equipment-hire">Equipment & services</Link>
        <Link href="/dashboard">Organiser workspace</Link>
        <a href="mailto:support@futuretimesevents.com">Contact support</a>
      </nav>
    </div>
  );
}
