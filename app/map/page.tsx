"use client";

import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import {
  filterDiscovery,
  zimbabweToday,
  type DiscoveryDate,
} from "@/lib/home-discovery";
import { Navigation } from "lucide-react";
import {
  ZIMBABWE_LOCATIONS,
  nearestLocation,
  findLocation,
} from "@/lib/zimbabwe-locations";
import { useEvents } from "@/lib/useEvents";
import { isValidCoordinates } from "@/lib/geography";

const EventsMap = dynamic(() => import("@/components/events/EventsMap"), {
  ssr: false,
});

const DEFAULT_CENTER: [number, number] = [-19.0154, 29.1549]; // Zimbabwe center

// City detection based on coordinates (simplified reverse geocoding for Zimbabwe)
const detectCity = (lat: number, lng: number) =>
  nearestLocation(lat, lng)?.name ?? "Your area";
const CITIES = ZIMBABWE_LOCATIONS;

type LocationStatus =
  | "idle"
  | "locating"
  | "located"
  | "denied"
  | "unavailable"
  | "timeout"
  | "unsupported";

export default function MapPage() {
  const { events, loading, error } = useEvents();
  const [selectedEventId, setSelectedEventId] = useState("");
  const [date, setDate] = useState<DiscoveryDate | "all">("upcoming");
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("event");
    if (id) {
      const timer = window.setTimeout(() => {
        setSelectedEventId(id);
        setDate("all");
      }, 0);
      return () => clearTimeout(timer);
    }
  }, []);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [price, setPrice] = useState("all");
  const [province, setProvince] = useState("");
  const [selectedCityName, setSelectedCityName] = useState<string>("Zimbabwe");
  const filtered = filterDiscovery(
    events,
    { query, category, date: date === "all" ? "upcoming" : date, city: "" },
    date === "all" ? "0001-01-01" : zimbabweToday(),
  ).filter(
    (e) =>
      (price === "all" || (price === "free" ? e.price === 0 : e.price > 0)) &&
      (!province || findLocation(e.city)?.province === province) &&
      (!CITIES.some((city) => city.name === selectedCityName) ||
        findLocation(e.city)?.name === selectedCityName),
  );
  const [userLocation, setUserLocation] = useState<[number, number] | null>(
    null,
  );
  const [userCity, setUserCity] = useState<string>(
    "Enable location to calculate distance.",
  );
  const [locationStatus, setLocationStatus] = useState<LocationStatus>("idle");
  const [locationAccuracy, setLocationAccuracy] = useState<number | null>(null);
  const [selectedCenter, setSelectedCenter] =
    useState<[number, number]>(DEFAULT_CENTER);
  const isLocating = locationStatus === "locating";

  const requestLocation = useCallback(() => {
    if (typeof window === "undefined") return;
    if (!("geolocation" in navigator)) {
      setLocationStatus("unsupported");
      setUserCity("Location is not supported by this browser.");
      return;
    }

    if (isLocating) return;
    setLocationStatus("locating");

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        if (!isValidCoordinates(latitude, longitude)) {
          setLocationStatus("unavailable");
          setUserCity(
            "Your browser returned an invalid location. Please try again.",
          );
          return;
        }
        setUserLocation([latitude, longitude]);
        setLocationAccuracy(
          Number.isFinite(pos.coords.accuracy) ? pos.coords.accuracy : null,
        );
        setSelectedCenter([latitude, longitude]);
        setSelectedCityName("My Location");
        const city = detectCity(latitude, longitude);
        setUserCity(`${city}, Zimbabwe`);
        setLocationStatus("located");
      },
      (error) => {
        if (error.code === 1) {
          setLocationStatus("denied");
          setUserCity(
            "Location permission was denied. Enable it in browser settings to calculate distance.",
          );
        } else if (error.code === 2) {
          setLocationStatus("unavailable");
          setUserCity(
            "Your location is currently unavailable. Please try again.",
          );
        } else if (error.code === 3) {
          setLocationStatus("timeout");
          setUserCity("Location took too long. Please try again.");
        } else {
          setLocationStatus("unavailable");
          setUserCity(
            "We could not determine your location. Please try again.",
          );
        }
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 },
    );
  }, [isLocating]);

  return (
    <div
      className="min-h-screen page-offset pb-nav"
      style={{ background: "var(--bg)" }}
    >
      {/* Full Screen Map Section */}
      <div className="container py-6">
        <span className="ft-eyebrow">GOOD TIMES, NEAR YOU</span>
        <h1 className="type-h1 mt-2 mb-3">Explore the map.</h1>
        <p className="text-[var(--text-muted)] mb-6">
          Find events across Zimbabwe. Pick a pin and plan your way there.
        </p>
        <div className="map-filters">
          <select
            className="input"
            aria-label="Province"
            value={province}
            onChange={(e) => {
              setProvince(e.target.value);
              setSelectedCityName("Zimbabwe");
              setSelectedCenter(DEFAULT_CENTER);
            }}
          >
            <option value="">All provinces</option>
            {[...new Set(CITIES.map((city) => city.province))]
              .sort()
              .map((name) => (
                <option key={name}>{name}</option>
              ))}
          </select>
          <label className="sr-only" htmlFor="map-city">
            City or town
          </label>
          <select
            id="map-city"
            className="input"
            value={
              CITIES.some((city) => city.name === selectedCityName)
                ? selectedCityName
                : ""
            }
            onChange={(e) => {
              const city = CITIES.find((city) => city.name === e.target.value);
              setProvince(city?.province ?? "");
              setSelectedCityName(city?.name ?? "Zimbabwe");
              setSelectedCenter(city ? [city.lat, city.lng] : DEFAULT_CENTER);
            }}
          >
            <option value="">All Zimbabwe · choose a city</option>
            {CITIES.map((city) => (
              <option key={city.name} value={city.name}>
                {city.name} · {city.province}
              </option>
            ))}
          </select>
          <input
            className="input"
            type="search"
            aria-label="Search map events"
            placeholder="Search events, venues or cities"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <select
            className="input"
            aria-label="Event category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            <option value="all">All categories</option>
            {[...new Set(events.map((e) => e.category))].map((c) => (
              <option key={c} value={c}>
                {events.find((e) => e.category === c)?.categoryLabel}
              </option>
            ))}
          </select>
          <select
            className="input"
            aria-label="Event dates"
            value={date}
            onChange={(e) => setDate(e.target.value as DiscoveryDate | "all")}
          >
            <option value="upcoming">Upcoming</option>
            <option value="all">All dates</option>
            <option value="today">Today</option>
            <option value="this_week">Next 7 days</option>
            <option value="this_month">This month</option>
          </select>
          <select
            className="input"
            aria-label="Ticket price"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
          >
            <option value="all">Any price</option>
            <option value="free">Free</option>
            <option value="paid">Paid</option>
          </select>
        </div>
        {loading && (
          <p role="status" className="mb-4">
            Loading events…
          </p>
        )}
        {error && (
          <p role="alert" className="mb-4">
            Events could not be loaded. Please refresh and try again.
          </p>
        )}
        {/* City Navigation Header */}
        <div className="mb-4">
          <div className="mx-3 sm:mx-auto sm:max-w-none rounded-[var(--r-2xl)] border border-[var(--border)] bg-[var(--bg-card)] shadow-[var(--shadow-card)] p-2 pointer-events-auto">
            <div
              className="flex gap-2 overflow-x-auto scrollbar-hide cursor-grab active:cursor-grabbing items-center justify-start"
              onMouseDown={(e) => {
                const slider = e.currentTarget;
                slider.dataset.isDown = "true";
                slider.dataset.startX = (
                  e.pageX - slider.offsetLeft
                ).toString();
                slider.dataset.scrollLeft = slider.scrollLeft.toString();
              }}
              onMouseLeave={(e) => {
                e.currentTarget.dataset.isDown = "false";
              }}
              onMouseUp={(e) => {
                e.currentTarget.dataset.isDown = "false";
              }}
              onMouseMove={(e) => {
                const slider = e.currentTarget;
                if (slider.dataset.isDown !== "true") return;
                e.preventDefault();
                const startX = parseFloat(slider.dataset.startX || "0");
                const scrollLeft = parseFloat(slider.dataset.scrollLeft || "0");
                const x = e.pageX - slider.offsetLeft;
                const walk = (x - startX) * 2;
                slider.scrollLeft = scrollLeft - walk;
              }}
            >
              {/* My Location Pill */}
              <button
                onClick={() => {
                  if (userLocation) {
                    setSelectedCityName("My Location");
                    setSelectedCenter(userLocation);
                  } else {
                    requestLocation();
                  }
                }}
                disabled={isLocating}
                aria-pressed={selectedCityName === "My Location"}
                className={`shrink-0 min-h-11 px-4 py-2 rounded-full text-sm font-bold whitespace-nowrap transition-all flex items-center gap-2 disabled:opacity-60
                ${
                  selectedCityName === "My Location"
                    ? "btn-grad text-white shadow-[var(--shadow-sm)]"
                    : "text-[var(--text-muted)] hover:text-[var(--text)] bg-[var(--bg-secondary)]"
                }`}
              >
                <Navigation size={16} />
                {isLocating ? "Locating..." : "My Location"}
              </button>

              {CITIES.filter((city) => city.major).map((city) => (
                <button
                  key={city.name}
                  onClick={() => {
                    setProvince(city.province);
                    setSelectedCityName(city.name);
                    setSelectedCenter([city.lat, city.lng]);
                  }}
                  aria-pressed={selectedCityName === city.name}
                  className={`shrink-0 min-h-11 px-4 py-2 rounded-full text-sm font-bold whitespace-nowrap transition-all
                  ${
                    selectedCityName === city.name
                      ? "btn-grad text-white shadow-[var(--shadow-sm)]"
                      : "text-[var(--text-muted)] hover:text-[var(--text)] bg-[var(--bg-secondary)]"
                  }`}
                >
                  {city.name}
                </button>
              ))}
            </div>
            {locationStatus !== "idle" && (
              <p
                className="px-2 pt-1 text-xs text-[var(--text-muted)]"
                role="status"
              >
                {isLocating
                  ? "Requesting your current location…"
                  : `${userCity}${locationStatus === "located" && locationAccuracy != null ? ` · accurate to about ${Math.round(locationAccuracy)} m` : ""}`}
              </p>
            )}
          </div>
        </div>

        <EventsMap
          key={selectedEventId}
          selectedEventId={selectedEventId}
          events={filtered}
          title=""
          subtitle=""
          defaultCenter={selectedCenter}
          defaultZoom={selectedCityName === "Zimbabwe" ? 7 : 12}
          heightClass="h-[42vh] min-h-[300px] sm:h-[480px]"
          userLocation={userLocation}
        />
      </div>
    </div>
  );
}
