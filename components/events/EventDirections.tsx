"use client";
import { useState } from "react";
import { ChevronDown, MapPin } from "lucide-react";
import { directionsHref, isCoordinateDestination } from "@/lib/companion";
import styles from "./event-map.module.css";
export default function EventDirections({
  destination,
  origin,
}: {
  destination: string;
  origin?: [number, number];
}) {
  const [mode, setMode] = useState("driving"),
    [provider, setProvider] = useState("google");
  const supportsWaze = mode === "driving" && isCoordinateDestination(destination);
  const activeProvider =
    provider === "waze" && !supportsWaze ? "google" : provider;
  const providerLabel =
    activeProvider === "apple"
      ? "Apple Maps"
      : activeProvider === "waze"
        ? "Waze"
        : "Google Maps";
  return (
    <div className={styles.directions}>
      <label className={styles.field}>
        <span>Travel mode</span>
        <span className={styles.select}>
          <select
            aria-label="Travel mode"
            value={mode}
            onChange={(e) => {
              setMode(e.target.value);
              if (provider === "waze" && e.target.value !== "driving")
                setProvider("google");
            }}
          >
            <option value="driving">Driving</option>
            <option value="walking">Walking</option>
            <option value="bicycling">Cycling</option>
            <option value="transit">Public transport</option>
          </select>
          <ChevronDown size={16} aria-hidden="true" />
        </span>
      </label>
      <label className={styles.field}>
        <span>Navigation app</span>
        <span className={styles.select}>
          <select
            aria-label="Navigation app"
            value={activeProvider}
            onChange={(e) => setProvider(e.target.value)}
          >
            <option value="google">Google Maps</option>
            <option value="apple">Apple Maps</option>
            {supportsWaze && <option value="waze">Waze</option>}
          </select>
          <ChevronDown size={16} aria-hidden="true" />
        </span>
      </label>
      <a
        className={styles.openDirections}
        href={directionsHref(destination, mode, activeProvider, origin)}
        aria-label={`Get directions in ${providerLabel} (opens in a new tab)`}
        target="_blank"
        rel="noopener noreferrer"
      >
        <MapPin size={18} aria-hidden="true" />
        Get directions
      </a>
    </div>
  );
}
