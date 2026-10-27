"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  Car,
  UtensilsCrossed,
  Plus,
  Minus,
  ArrowUpRight,
  Copy,
  MapPin,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import { cartItems } from "@/lib/companion";
import styles from "@/components/companion/companion.module.css";
type MenuItem = {
  id: string;
  name: string;
  description: string | null;
  category: string;
  price: number | string;
  currency: string;
  stock: number | null;
  image_url: string | null;
  is_available: boolean;
};
export default function EventExtras({
  eventId,
  venue,
  city,
  latitude,
  longitude,
}: {
  eventId: string;
  venue: string;
  city: string;
  latitude: number | null;
  longitude: number | null;
}) {
  const { user } = useAuth();
  const [items, setItems] = useState<MenuItem[]>([]),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [cart, setCart] = useState<Record<string, number>>({}),
    [note, setNote] = useState(""),
    [busy, setBusy] = useState(false),
    [order, setOrder] = useState(""),
    [attempt, setAttempt] = useState(0),
    [copied, setCopied] = useState(false);
  const lock = useRef(false),
    requestId = useRef<string | null>(null);
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const rows: MenuItem[] = [];
        for (let from = 0; ; from += 200) {
          const { data, error } = await getSupabaseBrowserClient()
            .from("menu_items")
            .select(
              "id,name,description,category,price,currency,stock,image_url,is_available",
            )
            .eq("event_id", eventId)
            .order("name")
            .range(from, from + 199);
          if (error) throw error;
          rows.push(...(data ?? []));
          if (!data || data.length < 200) break;
        }
        if (active) {
          setItems(rows);
          setError("");
        }
      } catch {
        if (active)
          setError("The venue menu couldn’t be loaded. Please retry.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [eventId, attempt]);
  const currencies = [
    ...new Set(
      items.filter((i) => (cart[i.id] ?? 0) > 0).map((i) => i.currency),
    ),
  ];
  const total = items.reduce(
    (sum, item) => sum + Number(item.price) * (cart[item.id] ?? 0),
    0,
  );
  const count = Object.values(cart).reduce((a, b) => a + b, 0);
  function quantity(item: MenuItem, delta: number) {
    if (busy) return;
    requestId.current = null;
    setCart((current) => ({
      ...current,
      [item.id]: Math.max(
        0,
        Math.min((current[item.id] ?? 0) + delta, 20, item.stock ?? 20),
      ),
    }));
    setOrder("");
  }
  async function place() {
    if (!user || lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const payload = cartItems(cart);
      if (!payload.length) throw Error("Choose at least one item.");
      if (currencies.length !== 1)
        throw Error("Choose items priced in the same currency.");
      requestId.current ??= crypto.randomUUID();
      const { data, error } = await getSupabaseBrowserClient().rpc(
        "place_web_venue_order",
        {
          p_event_id: eventId,
          p_items: payload,
          p_request_id: requestId.current,
          p_note: note.trim() || null,
        },
      );
      if (error)
        throw Error(
          /stock|unavailable/i.test(error.message)
            ? "An item is no longer available in that quantity. Refresh the menu and adjust your order."
            : "We couldn’t confirm the order. Retry to check the same request safely.",
        );
      setOrder(String(data));
      setCart({});
      setNote("");
      requestId.current = null;
      setAttempt((n) => n + 1);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "We couldn’t place your order.",
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const destination = [venue, city].filter(Boolean).join(", ");
  return (
    <section className={styles.section} aria-labelledby="plan-event">
      <div className={styles.heading}>
        <div>
          <span className="ft-eyebrow">MAKE A NIGHT OF IT</span>
          <h2 id="plan-event">The plan beyond your ticket.</h2>
          <p>Your venue menu and the ride there, in one place.</p>
        </div>
      </div>
      <div className={styles.eventTools}>
        <section className={styles.panel}>
          <UtensilsCrossed size={24} />
          <h2 style={{ marginTop: 12 }}>Food & drinks.</h2>
          <p>
            Browse this event’s venue menu. Orders are submitted to the venue
            for confirmation.
          </p>
          {loading ? (
            <p role="status">Loading the menu…</p>
          ) : items.length ? (
            <>
              <div className={styles.menu}>
                {items.map((item) => (
                  <article className={styles.item} key={item.id}>
                    {item.image_url && /^https?:\/\//.test(item.image_url) && (
                      <Image
                        width={640}
                        height={360}
                        unoptimized
                        src={item.image_url}
                        alt=""
                        loading="lazy"
                        onError={(e) => {
                          e.currentTarget.style.display = "none";
                        }}
                      />
                    )}
                    <p className="ft-eyebrow">{item.category}</p>
                    <h3>{item.name}</h3>
                    {item.description && <p>{item.description}</p>}
                    <p>
                      <strong>
                        {item.currency} {Number(item.price).toFixed(2)}
                      </strong>
                    </p>
                    {!item.is_available || item.stock === 0 ? (
                      <p>Currently unavailable</p>
                    ) : (
                      <div className={styles.quantity}>
                        <button
                          aria-label={`Remove one ${item.name}`}
                          disabled={!cart[item.id] || busy}
                          onClick={() => quantity(item, -1)}
                        >
                          <Minus size={16} />
                        </button>
                        <output aria-label={`${item.name} quantity`}>
                          {cart[item.id] ?? 0}
                        </output>
                        <button
                          aria-label={`Add one ${item.name}`}
                          disabled={
                            busy ||
                            (cart[item.id] ?? 0) >=
                              Math.min(20, item.stock ?? 20)
                          }
                          onClick={() => quantity(item, 1)}
                        >
                          <Plus size={16} />
                        </button>
                      </div>
                    )}
                  </article>
                ))}
              </div>
              {count > 0 && (
                <div className={styles.cart}>
                  <strong>
                    {count} items · {currencies.join(" / ")} {total.toFixed(2)}
                  </strong>
                  <label className={styles.field}>
                    Note to the venue
                    <textarea
                      value={note}
                      disabled={busy}
                      maxLength={1000}
                      onChange={(e) => {
                        setNote(e.target.value);
                        requestId.current = null;
                      }}
                      placeholder="Any requirements for your order?"
                    />
                  </label>
                  {user ? (
                    <button
                      className={`${styles.button} ${styles.primary}`}
                      disabled={busy || currencies.length !== 1}
                      style={{ marginTop: 16, width: "100%" }}
                      onClick={() => void place()}
                    >
                      {busy ? "Submitting…" : "Place order request"}
                    </button>
                  ) : (
                    <Link
                      className={styles.button}
                      href={`/login?next=${encodeURIComponent(`/events/${eventId}`)}`}
                    >
                      Sign in to order
                    </Link>
                  )}
                  <p className={styles.muted}>
                    Payment is not collected here. Confirm payment and
                    collection with the venue.
                  </p>
                </div>
              )}
            </>
          ) : (
            <p>No menu has been published for this event yet.</p>
          )}
          {error && (
            <div className={styles.error} role="alert">
              {error}
              <button
                className={styles.button}
                onClick={() => {
                  setLoading(true);
                  setAttempt((n) => n + 1);
                }}
              >
                Refresh menu
              </button>
            </div>
          )}
          {order && (
            <div className={styles.success} role="status">
              <strong>Order request received.</strong>
              <p>Reference: {order}</p>
              <p>
                Confirm collection and payment with the venue. Your order is
                pending.
              </p>
            </div>
          )}
        </section>
        <section className={styles.panel}>
          <Car size={24} />
          <h2 style={{ marginTop: 12 }}>Your ride to the good times.</h2>
          <p>
            Arrange your ride with Tap & Go. Copy the venue below and set it as
            your destination in the provider’s app.
          </p>
          <div className={styles.item} style={{ marginTop: 20 }}>
            <span className="ft-eyebrow">DROP-OFF</span>
            <h3 style={{ marginTop: 8 }}>{venue || "Event venue"}</h3>
            <p>
              <MapPin size={14} className="inline" /> {destination}
            </p>
            {latitude !== null && longitude !== null && (
              <p>
                {latitude}, {longitude}
              </p>
            )}
          </div>
          <div className={styles.links}>
            <button
              className={styles.button}
              onClick={() =>
                void navigator.clipboard
                  .writeText(
                    destination +
                      (latitude !== null && longitude !== null
                        ? ` (${latitude}, ${longitude})`
                        : ""),
                  )
                  .then(() => setCopied(true))
                  .catch(() => setCopied(false))
              }
            >
              <Copy size={16} />
              {copied ? "Destination copied" : "Copy destination"}
            </button>
            <a
              className={`${styles.button} ${styles.primary}`}
              href="https://www.tapandgo.co.zw/"
              target="_blank"
              rel="noopener noreferrer"
            >
              Open Tap & Go <ArrowUpRight size={16} />
            </a>
          </div>
          <p className={styles.muted}>
            Your fare, pickup and booking are confirmed by Tap & Go. Opening the
            provider does not book a ride.
          </p>
          <Link
            className={styles.button}
            href={`/map?event=${eventId}`}
            style={{ marginTop: 20 }}
          >
            See venue and directions <MapPin size={16} />
          </Link>
        </section>
      </div>
    </section>
  );
}
