"use client";
import { useState } from "react";
import { Navigation } from "lucide-react";
import { directionsHref } from "@/lib/companion";
import styles from "@/components/companion/companion.module.css";
export default function EventDirections({
  destination,
  origin,
}: {
  destination: string;
  origin?: [number, number];
}) {
  const [mode, setMode] = useState("driving"),
    [provider, setProvider] = useState("google");
  return (
    <div className={styles.links} style={{ padding: "16px 0" }}>
      <label className={styles.field} style={{ margin: 0 }}>
        <span className="sr-only">Travel mode</span>
        <select
          aria-label="Travel mode"
          value={mode}
          onChange={(e) => {
            setMode(e.target.value);
            if (provider === "waze") setProvider("google");
          }}
        >
          <option value="driving">Driving</option>
          <option value="walking">Walking</option>
          <option value="bicycling">Cycling</option>
          <option value="transit">Public transport</option>
        </select>
      </label>
      <label className={styles.field} style={{ margin: 0 }}>
        <span className="sr-only">Navigation app</span>
        <select
          aria-label="Navigation app"
          value={provider}
          onChange={(e) => {
            setProvider(e.target.value);
            if (e.target.value === "waze") setMode("driving");
          }}
        >
          <option value="google">Google Maps</option>
          <option value="apple">Apple Maps</option>
          {/^-?\d+(\.\d+)?,-?\d+(\.\d+)?$/.test(destination) && (
            <option value="waze">Waze</option>
          )}
        </select>
      </label>
      <a
        className={`${styles.button} ${styles.primary}`}
        href={directionsHref(destination, mode, provider, origin)}
        target="_blank"
        rel="noopener noreferrer"
      >
        <Navigation size={16} />
        Open directions
      </a>
    </div>
  );
}
