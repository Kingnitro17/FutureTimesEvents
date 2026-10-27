"use client";
import { Bookmark } from "lucide-react";
import { useSavedEvent } from "@/lib/useSavedEvent";
import styles from "@/app/events/[slug]/event-detail.module.css";
export default function SaveEventButton({ eventId }: { eventId: string }) {
  const { saved, busy, toggle } = useSavedEvent(eventId);
  return (
    <button
      className={styles.button}
      aria-pressed={saved}
      aria-label={saved ? "Unsave event" : "Save event"}
      disabled={busy}
      onClick={() => void toggle()}
    >
      <Bookmark size={17} fill={saved ? "currentColor" : "none"} />
      {saved ? "Saved" : "Save"}
    </button>
  );
}
