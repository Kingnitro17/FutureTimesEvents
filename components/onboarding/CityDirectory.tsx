"use client";
import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Search } from "lucide-react";
import { searchLocations } from "@/lib/zimbabwe-locations";
import styles from "./onboarding.module.css";
export default function CityDirectory({
  events,
}: {
  events: { city: string }[];
}) {
  const [query, setQuery] = useState(""),
    [all, setAll] = useState(false);
  const matches = searchLocations(query),
    places =
      query.trim() || all ? matches : matches.filter((place) => place.major);
  return (
    <section className={styles.directory} aria-labelledby="discover-cities">
      <span className="ft-eyebrow">YOUR COUNTRY. YOUR NEXT PLAN.</span>
      <h2 id="discover-cities">Good times, all over Zimbabwe.</h2>
      <p>Explore all 45 cities and towns from the Future Times app.</p>
      <label className={styles.search}>
        <Search size={18} />
        <span className="sr-only">Search cities, towns and provinces</span>
        <input
          type="search"
          placeholder="Search cities, towns or provinces"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      <div className={styles.places}>
        {places.map((place) => {
          const count = events.filter(
            (event) => event.city.trim().toLowerCase() === place.normalizedName,
          ).length;
          return (
            <Link
              className={styles.place}
              key={place.name}
              href={"/events?city=" + encodeURIComponent(place.name)}
            >
              <div>
                <strong>{place.name}</strong>
                <small>{place.province}</small>
                <small>
                  {count
                    ? count + " matching event" + (count === 1 ? "" : "s")
                    : "No matching events yet"}
                </small>
              </div>
              <ArrowUpRight size={16} />
            </Link>
          );
        })}
      </div>
      {!places.length && (
        <p role="status">
          No places match that search. Try a province or another town.
        </p>
      )}
      {!query.trim() && (
        <button className={styles.textButton} onClick={() => setAll(!all)}>
          {all ? "Show popular locations" : "Explore all 45 cities & towns"}
        </button>
      )}
    </section>
  );
}
