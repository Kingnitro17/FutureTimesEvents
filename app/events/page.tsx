"use client";
import { Suspense, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { Search, MapPin, SlidersHorizontal, X } from "lucide-react";
import DiscoveryCard from "@/components/events/DiscoveryCard";
import { useEvents } from "@/lib/useEvents";
import { haversineKm } from "@/lib/geography";
import {
  filterDiscovery,
  zimbabweToday,
  type DiscoveryDate,
} from "@/lib/home-discovery";
import { DISCOVERY_CITIES } from "@/components/home/DiscoveryLocation";
const EventsMap = dynamic(() => import("@/components/events/EventsMap"), {
  ssr: false,
});
function EventsContent() {
  const params = useSearchParams();
  const router = useRouter();
  const { events, loading, error, refetch } = useEvents();
  const [more, setMore] = useState(false);
  const [map, setMap] = useState(false);
  const [location, setLocation] = useState<[number, number] | null>(null);
  const [locationMessage, setLocationMessage] = useState("");
  function locate() {
    if (!navigator.geolocation) { setLocationMessage("Choose a city above to find events nearby."); return; }
    setLocationMessage("Finding your location…");
    navigator.geolocation.getCurrentPosition(({coords}) => {
      setLocation([coords.latitude, coords.longitude]);
      setLocationMessage("Location ready. Choose Nearest in Sort by.");
    }, () => setLocationMessage("Location unavailable. You can still choose a city."), {timeout:10000, maximumAge:300000});
  }
  const query = params?.get("q") || "";
  const city = params?.get("city") || "";
  const category = params?.get("cat") || "all";
  const rawDate = params?.get("date");
  const date: DiscoveryDate = ["today", "this_week", "this_month"].includes(
    rawDate || "",
  )
    ? (rawDate as DiscoveryDate)
    : "upcoming";
  const rawPrice = params?.get("price");
  const price =
    rawPrice !== null && Number.isFinite(Number(rawPrice))
      ? Math.max(0, Number(rawPrice))
      : 1000;
  const sort = params?.get("sort") || "Date";
  function change(key: string, value: string) {
    const next = new URLSearchParams(params?.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    router.replace(`/events?${next}`, { scroll: false });
  }
  const today = zimbabweToday();
  const results = filterDiscovery(
    events,
    { query, city, category, date },
    today,
  ).filter((e) => price >= 1000 || e.price <= price);
  if (sort === "Nearest" && location) {
    const distance = (event: typeof results[number]) => event.lat != null && event.lng != null ? haversineKm(location[0], location[1], event.lat, event.lng) : Infinity;
    results.sort((a,b) => distance(a)-distance(b));
  }
  if (sort === "Price: Low") results.sort((a, b) => a.price - b.price);
  if (sort === "Price: High") results.sort((a, b) => b.price - a.price);
  if (sort === "Popularity") results.sort((a, b) => b.attendees - a.attendees);
  const categories = [
    ...new Map(
      events
        .filter((e) => e.dateISO >= today)
        .map((e) => [e.category, e.categoryLabel]),
    ).entries(),
  ];
  const active = Boolean(
    query || city || category !== "all" || date !== "upcoming" || price < 1000,
  );
  const reset = () => router.replace("/events", { scroll: false });
  return (
    <div className="container ft-page collection-page">
      <header className="collection-heading">
        <span className="ft-eyebrow">GO OUT. BE THERE.</span>
        <h1>
          Find your next <span>good time.</span>
        </h1>
        <p>
          Live music, culture and something a little unexpected. Made in
          Zimbabwe.
        </p>
      </header>
      <div className="collection-search">
        <Search size={20} />
        <label className="sr-only" htmlFor="events-search">
          Search events
        </label>
        <input
          id="events-search"
          type="search"
          value={query}
          onChange={(e) => change("q", e.target.value)}
          placeholder="Events, artists or places…"
        />
      </div>
      <div className="collection-toolbar">
        <div className="collection-dates" aria-label="Event dates">
          {[
            ["upcoming", "Any date"],
            ["today", "Today"],
            ["this_week", "Next 7 days"],
            ["this_month", "This month"],
          ].map(([value, label]) => (
            <button
              key={value}
              aria-pressed={date === value}
              onClick={() => change("date", value)}
            >
              {label}
            </button>
          ))}
        </div>
        <button
          className="collection-control"
          aria-expanded={more}
          aria-controls="discovery-filters"
          onClick={() => setMore(!more)}
        >
          <SlidersHorizontal size={16} />
          Filters
        </button>
        <button
          className="collection-control"
          aria-pressed={map}
          onClick={() => setMap(!map)}
        >
          <MapPin size={16} />
          {map ? "Hide map" : "Map"}
        </button>
      </div>
      <div className="collection-selects">
        <label>
          Where
          <select
            aria-label="Event city"
            value={city}
            onChange={(e) => change("city", e.target.value)}
          >
            <option value="">Across Zimbabwe</option>
            {DISCOVERY_CITIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label>
          Your interests
          <select
            aria-label="Event category"
            value={category}
            onChange={(e) => change("cat", e.target.value)}
          >
            <option value="all">All categories</option>
            {categories.map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Sort by
          <select value={sort} onChange={(e) => change("sort", e.target.value)}>
            {["Date", "Price: Low", "Price: High", "Popularity", ...(location ? ["Nearest"] : [])].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
      </div>
      {more && (
        <div id="discovery-filters" className="collection-extra">
          <button className="collection-control" onClick={locate}>Use my location</button>
          {locationMessage && <p role="status">{locationMessage}</p>}
          <label htmlFor="event-budget">
            Maximum ticket price: {price >= 1000 ? "Any price" : `$${price}`}
          </label>
          <input
            id="event-budget"
            type="range"
            min="0"
            max="1000"
            step="5"
            value={price}
            onChange={(e) => change("price", e.target.value)}
          />
          <button
            className="collection-control"
            onClick={() => change("price", "0")}
          >
            Free events
          </button>
          <button
            className="collection-control"
            onClick={() => change("price", "")}
          >
            Any price
          </button>
        </div>
      )}
      <div className="collection-results-heading">
        <p role="status">
          {loading
            ? "Finding your next experience…"
            : `${results.length} upcoming ${results.length === 1 ? "event" : "events"}${city ? ` in ${city}` : " across Zimbabwe"}`}
        </p>
        {active && (
          <button onClick={reset}>
            Clear filters
            <X size={14} />
          </button>
        )}
      </div>
      {map && (
        <div className="collection-map">
          <EventsMap events={results} userLocation={location} defaultZoom={7} />
        </div>
      )}
      {loading ? (
        <div
          className="collection-grid"
          aria-label="Loading events"
          aria-busy="true"
        >
          {[1, 2, 3].map((n) => (
            <div key={n} className="ft-event-skeleton" />
          ))}
        </div>
      ) : error ? (
        <div className="ft-empty" role="alert">
          <h2>Let’s try that again.</h2>
          <p>{error}</p>
          <button
            className="ft-button ft-button-outline"
            onClick={() => void refetch()}
          >
            Retry
          </button>
        </div>
      ) : results.length ? (
        <div className="collection-grid">
          {results.map((event, i) => (
            <DiscoveryCard key={event.id} event={event} priority={i < 3} />
          ))}
        </div>
      ) : (
        <div className="ft-empty">
          <Search size={32} />
          <h2>A different plan might be the one.</h2>
          <p>Try another date, category or city.</p>
          <button className="ft-button ft-button-outline" onClick={reset}>
            Clear filters
          </button>
        </div>
      )}
    </div>
  );
}
export default function EventsPage() {
  return (
    <Suspense
      fallback={
        <div className="container ft-page" role="status">
          Loading discovery…
        </div>
      }
    >
      <EventsContent />
    </Suspense>
  );
}
