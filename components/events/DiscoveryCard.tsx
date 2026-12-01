"use client";
import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { MapPin, Music2, ArrowUpRight, Bookmark } from "lucide-react";
import EventLike from "./EventLike";
import { useSavedEvent } from "@/lib/useSavedEvent";
import type { Event } from "@/types";
import styles from "@/app/home.module.css";
import { canOptimizeImage } from "@/lib/image-delivery";
export default function DiscoveryCard({
  event,
  priority = false,
  compact = false,
}: {
  event: Event;
  priority?: boolean;
  compact?: boolean;
}) {
  const { saved, busy, toggle } = useSavedEvent(event.id);
  const [failed, setFailed] = useState(false);
  return (
    <article className={`${styles.card} ${compact ? styles.compactCard : ""}`}>
      <Link href={`/events/${event.slug}`} className={styles.cardLink}>
        <div className={styles.eventImage}>
          {event.image && !failed ? (
            <Image
              src={event.image}
              alt=""
              fill
              unoptimized={!canOptimizeImage(event.image)}
              sizes="(max-width: 640px) 85vw, (max-width: 1000px) 48vw, 33vw"
              loading={priority ? "eager" : "lazy"}
              onError={() => setFailed(true)}
            />
          ) : (
            <div className={styles.imageFallback}>
              <Music2 size={40} />
              <span>{event.categoryLabel}</span>
            </div>
          )}
          {event.featured && (
            <span className={styles.featuredLabel}>FEATURED</span>
          )}
        </div>
        <div className={styles.cardBody}>
          <span className={styles.eventDate}>
            {event.date}
            {event.time ? ` · ${event.time}` : ""}
          </span>
          <h3>{event.title}</h3>
          <p>
            <MapPin size={13} />
            {[event.venue, event.city].filter(Boolean).join(", ") ||
              "Venue to be announced"}
          </p>
          <div className={styles.cardFoot}>
            <span>{event.categoryLabel}</span>
            <strong>
              {event.price === 0 ? "Free entry" : event.priceLabel}
              <ArrowUpRight size={15} />
            </strong>
          </div>
        </div>
      </Link>
      <div style={{ padding: "0 12px 8px" }}>
        <EventLike eventId={event.id} compact />
      </div>
      <button
        className={styles.saveButton}
        aria-label={`${saved ? "Unsave" : "Save"} ${event.title}`}
        aria-pressed={saved}
        disabled={busy}
        onClick={() => void toggle()}
      >
        <Bookmark size={18} fill={saved ? "currentColor" : "none"} />
      </button>
    </article>
  );
}
