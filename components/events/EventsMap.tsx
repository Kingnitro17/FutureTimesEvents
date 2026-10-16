"use client";
import { useEffect, useMemo, useState } from "react";
import {
  MapContainer,
  Marker,
  TileLayer,
  Tooltip,
  useMap,
} from "react-leaflet";
import L from "leaflet";
import Link from "next/link";
import { MapPin } from "lucide-react";
import { haversineKm, isValidCoordinates } from "@/lib/geography";
import EventDirections from "./EventDirections";
import type { Event } from "@/types";
const CENTER: [number, number] = [-19.0154, 29.1549];
interface Props {
  events: Event[];
  title?: string;
  subtitle?: string;
  defaultCenter?: [number, number];
  defaultZoom?: number;
  heightClass?: string;
  userLocation?: [number, number] | null;
}
function Center({ center, zoom }: { center: [number, number]; zoom: number }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, zoom);
  }, [map, center, zoom]);
  return null;
}
function FocusEvent({ event }: { event: Event | undefined }) {
  const map = useMap();
  useEffect(() => {
    if (event)
      map.setView([event.lat!, event.lng!], Math.max(map.getZoom(), 12));
  }, [map, event]);
  return null;
}
function marker(event: Event, selected: boolean) {
  // Match Flutter CategoryColors.forCategory, including singular category names.
  const category = event.category.toLowerCase().trim();
  const color = /music|concert/.test(category)
    ? "#8B5CF6"
    : /sport|game/.test(category)
      ? "#10B981"
      : /food|drink/.test(category)
        ? "#F59E0B"
        : /night|club/.test(category)
          ? "#3B82F6"
          : /expo|business|conference/.test(category)
            ? "#EF4444"
            : /art|culture/.test(category)
              ? "#EC4899"
              : "#64748B";
  const node = document.createElement("div");
  node.className = `ft-map-pin ${selected ? "selected" : ""}`;
  node.style.borderColor = color;
  node.textContent = event.title.charAt(0);
  if (event.image) {
    try {
      const url = new URL(event.image, window.location.origin);
      if (["https:", "http:"].includes(url.protocol)) {
        const img = document.createElement("img");
        img.src = url.href;
        img.alt = "";
        img.onerror = () => img.remove();
        node.append(img);
      }
    } catch {
      /* Keep the initial fallback. */
    }
  }
  return L.divIcon({
    className: "ft-map-marker",
    html: node,
    iconSize: [48, 48],
    iconAnchor: [24, 48],
  });
}
export default function EventsMap({
  events,
  title = "Event map",
  subtitle = "Find your next good time.",
  defaultCenter = CENTER,
  defaultZoom = 7,
  heightClass = "h-[380px] sm:h-[480px]",
  userLocation,
}: Props) {
  const [selectedId, setSelectedId] = useState("");
  const points = useMemo(
    () =>
      events.filter(
        (e) =>
          e.lat != null && e.lng != null && isValidCoordinates(e.lat, e.lng),
      ),
    [events],
  );
  const selected = points.find((e) => e.id === selectedId);
  return (
    <section className="ft-map-surface">
      {title && (
        <div className="p-4">
          <h2 className="type-h3">{title}</h2>
          <p className="text-sm text-[var(--text-muted)]">{subtitle}</p>
        </div>
      )}
      <div className={`${heightClass} relative isolate`}>
        <MapContainer
          center={defaultCenter}
          zoom={defaultZoom}
          scrollWheelZoom={false}
          style={{ height: "100%", width: "100%" }}
        >
          <Center center={defaultCenter} zoom={defaultZoom} />
          <FocusEvent event={selected} />
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          {points.map((event) => (
            <Marker
              key={event.id}
              position={[event.lat!, event.lng!]}
              icon={marker(event, event.id === selectedId)}
              title={event.title}
              eventHandlers={{ click: () => setSelectedId(event.id) }}
            >
              <Tooltip>{event.title}</Tooltip>
            </Marker>
          ))}
          {userLocation && (
            <Marker
              position={userLocation}
              icon={L.divIcon({
                className: "ft-location-pin",
                html: "",
                iconSize: [20, 20],
              })}
            >
              <Tooltip>Your location</Tooltip>
            </Marker>
          )}
        </MapContainer>
      </div>
      {selected ? (
        <div className="ft-map-selection">
          <div>
            <span className="ft-eyebrow">
              {selected.date} · {selected.time}
            </span>
            <h3 className="type-h3 mt-2">{selected.title}</h3>
            <p className="text-sm text-[var(--text-muted)] mt-2">
              {selected.venue} · {selected.city}
              {userLocation
                ? ` · ${haversineKm(...userLocation, selected.lat!, selected.lng!).toFixed(1)} km away (straight line)`
                : ""}
            </p>
            <p className="font-semibold mt-2">{selected.priceLabel}</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link className="btn btn-outline" href={`/events/${selected.slug}`}>
              View event
            </Link>
            <EventDirections destination={`${selected.lat},${selected.lng}`} />
          </div>
        </div>
      ) : (
        <p className="p-4 text-sm text-[var(--text-muted)] flex gap-2">
          <MapPin size={18} />
          {points.length
            ? "Choose a pin or an event below for details and directions."
            : "No events with a map location match your filters."}
        </p>
      )}
      {points.length > 0 && (
        <div className="ft-map-events" aria-label="Events on the map">
          {points.map((event) => (
            <button
              className="ft-map-event"
              key={event.id}
              aria-pressed={event.id === selectedId}
              onClick={() => setSelectedId(event.id)}
            >
              <span>
                {event.date} · {event.city}
              </span>
              <strong>{event.title}</strong>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
