"use client";
import { useState } from "react";
import { Navigation } from "lucide-react";
export default function EventDirections({
  destination,
}: {
  destination: string;
}) {
  const [mode, setMode] = useState("driving");
  const url = `https://www.google.com/maps/dir/?${new URLSearchParams({ api: "1", destination, travelmode: mode })}`;
  return (
    <div className="flex flex-wrap gap-2 items-center">
      <select
        aria-label="Travel mode"
        className="input !w-auto"
        value={mode}
        onChange={(e) => setMode(e.target.value)}
      >
        <option value="driving">Driving</option>
        <option value="walking">Walking</option>
        <option value="bicycling">Cycling</option>
        <option value="transit">Public transport</option>
      </select>
      <a
        className="btn btn-primary"
        href={url}
        target="_blank"
        rel="noopener noreferrer"
      >
        <Navigation size={16} />
        Directions
      </a>
    </div>
  );
}
