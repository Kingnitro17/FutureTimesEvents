"use client";
import { useEffect, useMemo, useState } from "react";
import {
  MapContainer,
  Marker,
  Polyline,
  TileLayer,
  Tooltip,
  useMap,
} from "react-leaflet";
import L from "leaflet";
import Link from "next/link";
import { MapPin } from "lucide-react";
import { haversineKm, isValidCoordinates } from "@/lib/geography";
import EventDirections from "./EventDirections";
import { eventMapLocation, eventMapDestination } from "@/lib/event-map";
import styles from "@/components/companion/companion.module.css";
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
  selectedEventId?: string;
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
function marker(event: Event, selected: boolean, count = 1) {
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
  node.textContent = count > 1 ? String(count) : event.title.charAt(0);
  if (event.image && count === 1) {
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
  selectedEventId = "",
}: Props) {
  const [selectedId, setSelectedId] = useState(selectedEventId);
  const points = useMemo(
    () =>
      events.flatMap((event) => {
        const location = eventMapLocation(event);
        return location ? [{ ...event, ...location }] : [];
      }),
    [events],
  );
  const selected = points.find((e) => e.id === selectedId);
  const groups = points
    .filter(
      (event, index) =>
        points.findIndex(
          (other) => other.lat === event.lat && other.lng === event.lng,
        ) === index,
    )
    .map((event) => {
      const siblings = points.filter(
        (other) => other.lat === event.lat && other.lng === event.lng,
      );
      const representative =
        siblings.find((other) => other.id === selectedId) ?? event;
      return { ...representative, mapCount: siblings.length };
    });
  const [localOrigin, setLocalOrigin] = useState<[number, number] | null>(null);
  const [requested, setRequested] = useState("");
  const [routeAttempt, setRouteAttempt] = useState(0);
  const [route, setRoute] = useState<{
    eventId: string;
    positions: [number, number][];
    km: number;
    minutes: number;
    error: string;
  }>({ eventId: "", positions: [], km: 0, minutes: 0, error: "" });
  const origin = userLocation ?? localOrigin;
  const originLat = origin?.[0],
    originLng = origin?.[1],
    targetLat = selected?.lat,
    targetLng = selected?.lng;
  useEffect(() => {
    if (
      !requested ||
      requested !== selectedId ||
      originLat === undefined ||
      originLng === undefined ||
      targetLat == null ||
      targetLng == null
    )
      return;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 10000);
    let active = true;
    void fetch(
      `https://router.project-osrm.org/route/v1/driving/${originLng},${originLat};${targetLng},${targetLat}?overview=full&geometries=geojson`,
      { signal: controller.signal },
    )
      .then(async (response) => {
        if (!response.ok) throw Error("routing unavailable");
        const data = await response.json();
        const result = data?.routes?.[0];
        if (
          data.code !== "Ok" ||
          !result ||
          !Number.isFinite(result.distance) ||
          !Number.isFinite(result.duration) ||
          !Array.isArray(result.geometry?.coordinates) ||
          result.geometry.coordinates.length > 100000
        )
          throw Error("invalid route");
        const positions: [number, number][] = result.geometry.coordinates.map(
          (point: number[]) => {
            if (
              !Array.isArray(point) ||
              point.length < 2 ||
              !isValidCoordinates(point[1], point[0])
            )
              throw Error("invalid coordinates");
            return [point[1], point[0]];
          },
        );
        if (active)
          setRoute({
            eventId: requested,
            positions,
            km: result.distance / 1000,
            minutes: Math.max(1, Math.round(result.duration / 60)),
            error: "",
          });
      })
      .catch(() => {
        if (active)
          setRoute({
            eventId: requested,
            positions: [],
            km: 0,
            minutes: 0,
            error:
              "Route preview is unavailable. You can still open directions in your navigation app.",
          });
      })
      .finally(() => clearTimeout(timeout));
    return () => {
      active = false;
      clearTimeout(timeout);
      controller.abort();
    };
  }, [
    requested,
    selectedId,
    originLat,
    originLng,
    targetLat,
    targetLng,
    routeAttempt,
  ]);
  function previewRoute() {
    if (!selected || selected.approximate) return;
    const id = selected.id;
    setRouteAttempt((n) => n + 1);
    if (origin) {
      setRoute({ eventId: "", positions: [], km: 0, minutes: 0, error: "" });
      setRequested(id);
      return;
    }
    if (!navigator.geolocation) {
      setRoute({
        eventId: id,
        positions: [],
        km: 0,
        minutes: 0,
        error:
          "Location is unavailable in this browser. Open directions to choose your starting point.",
      });
      return;
    }
    setRequested(id);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (
          isValidCoordinates(
            position.coords.latitude,
            position.coords.longitude,
          )
        )
          setLocalOrigin([position.coords.latitude, position.coords.longitude]);
      },
      () =>
        setRoute({
          eventId: id,
          positions: [],
          km: 0,
          minutes: 0,
          error:
            "Your location wasn’t available. Open directions to set a starting point manually.",
        }),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  }
  const activeRoute = selected && route.eventId === selected.id ? route : null;

  return (
    <section className="ft-map-surface">
      {title && (
        <div className="p-4">
          <h2 className="type-h3">{title}</h2>
          <p className="text-sm text-[var(--text-muted)]">{subtitle}</p>
        </div>
      )}
      {points.some((event) => event.approximate) && (
        <p className="px-4 py-3 text-sm text-[var(--text-muted)]">
          Area locations are approximate. Numbered pins contain multiple events;
          choose an event below for venue details.
        </p>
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
          {activeRoute?.positions.length ? (
            <>
              <Polyline
                positions={activeRoute.positions}
                pathOptions={{ color: "#7222e3", weight: 5, opacity: 0.85 }}
              />
              <FitRoute positions={activeRoute.positions} />
            </>
          ) : null}
          {groups.map((event) => (
            <Marker
              key={event.id}
              position={[event.lat!, event.lng!]}
              icon={marker(event, event.id === selectedId, event.mapCount)}
              title={event.title}
              eventHandlers={{ click: () => setSelectedId(event.id) }}
            >
              <Tooltip>
                {event.mapCount > 1
                  ? `${event.mapCount} events · choose one from the list below`
                  : event.title}
                {event.approximate ? " · approximate area" : ""}
              </Tooltip>
            </Marker>
          ))}
          {origin && (
            <Marker
              position={origin}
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
              {origin && !selected.approximate
                ? ` · ${haversineKm(...origin, selected.lat!, selected.lng!).toFixed(1)} km away (straight line)`
                : ""}
            </p>
            <p className="font-semibold mt-2">{selected.priceLabel}</p>
            {selected.approximate && (
              <p className="text-sm text-[var(--text-muted)] mt-2">
                Approximate {selected.city} area. The organiser has not added an
                exact venue pin. Open directions to search for the venue and
                confirm the location before travelling.
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-3">
            <Link className="btn btn-outline" href={`/events/${selected.slug}`}>
              View event
            </Link>
            {!selected.approximate && (
              <button className="btn btn-primary" onClick={previewRoute}>
                Preview driving route
              </button>
            )}
            {(!selected.approximate ||
              (selected.venue &&
                !/^(venue to be announced|to be confirmed|tba)$/i.test(
                  selected.venue.trim(),
                ))) && (
              <EventDirections
                destination={eventMapDestination(
                  selected.approximate
                    ? { ...selected, lat: null, lng: null }
                    : selected,
                )}
                origin={origin ?? undefined}
              />
            )}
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
      {selected && (activeRoute || requested === selected.id) && (
        <div className={styles.routeInfo} role="status">
          {activeRoute?.error ? (
            <p>{activeRoute.error}</p>
          ) : activeRoute?.positions.length ? (
            <>
              <strong>
                {activeRoute.km.toFixed(1)} km · about {activeRoute.minutes} min
                driving
              </strong>
              <span>Route estimate. Open directions for live navigation.</span>
            </>
          ) : (
            <p>Finding your driving route…</p>
          )}
        </div>
      )}
      {events.some((event) => !eventMapLocation(event)) && (
        <div className="p-4 text-sm">
          <p className="text-[var(--text-muted)]">
            These events need a venue location from the organiser:
          </p>
          {events
            .filter((event) => !eventMapLocation(event))
            .map((event) => (
              <Link
                key={event.id}
                className="btn btn-outline mt-2 mr-2"
                href={`/events/${event.slug}`}
              >
                {event.title}
              </Link>
            ))}
        </div>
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
                {event.approximate ? " · Area location" : ""}
              </span>
              <strong>{event.title}</strong>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

function FitRoute({ positions }: { positions: [number, number][] }) {
  const map = useMap();
  useEffect(() => {
    if (positions.length)
      map.fitBounds(positions, { padding: [32, 32], maxZoom: 15 });
  }, [map, positions]);
  return null;
}
