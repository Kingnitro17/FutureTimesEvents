"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import {
  listServices,
  formatMoney,
  labelCategory,
  type HireService,
} from "@/lib/services";
import HireArtwork from "./HireArtwork";
import styles from "./services.module.css";
export default function LiveServiceCatalogue() {
  const [services, setServices] = useState<HireService[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  useEffect(() => {
    let active = true;
    listServices()
      .then((data) => {
        if (active) {
          setServices(data);
          setError("");
        }
      })
      .catch(() => {
        if (active)
          setError(
            "The live catalogue is unavailable. Reconnect and try again.",
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [attempt]);
  const visible = services.filter(
    (s) =>
      (!category || s.category === category) &&
      `${s.name} ${s.description || ""}`
        .toLowerCase()
        .includes(query.toLowerCase().trim()),
  );
  return (
    <div className={`container ft-page ${styles.page}`}>
      <header className="collection-heading">
        <span className="ft-eyebrow">FUTURE TIMES EQUIPMENT & SERVICES</span>
        <h1>Your event. Our setup.</h1>
        <p>
          Explore our live catalogue. Published rates are estimates for
          planning; final availability and quotations are confirmed through the
          existing booking process.
        </p>
      </header>
      <div className={styles.toolbar}>
        <input
          className="input"
          aria-label="Search services"
          placeholder="Search equipment and services"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <select
          className="input"
          aria-label="Service category"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          <option value="">All categories</option>
          {[...new Set(services.map((s) => s.category))].sort().map((c) => (
            <option key={c} value={c}>
              {labelCategory(c)}
            </option>
          ))}
        </select>
      </div>
      <p className={styles.results} role="status">
        {loading ? "Loading live services…" : `${visible.length} services`}
      </p>
      {error && (
        <div role="alert">
          <p>{error}</p>
          <button
            className="ft-button ft-button-outline"
            onClick={() => {
              setLoading(true);
              setAttempt((n) => n + 1);
            }}
          >
            Retry
          </button>
        </div>
      )}
      {!loading && !error && !visible.length && (
        <p>No services match your filters.</p>
      )}
      <div className={styles.grid}>
        {visible.map((s) => (
          <Link
            className={styles.card}
            key={s.id}
            href={`/equipment-hire/${s.id}`}
          >
            <div className={styles.art}>
              <HireArtwork src={s.image_url} category={s.category} />
            </div>
            <div className={styles.body}>
              <span className="ft-eyebrow">{labelCategory(s.category)}</span>
              <h2>{s.name}</h2>
              <p>{s.description}</p>
              <strong>
                {formatMoney(s.base_price, s.currency)} / {s.unit}
              </strong>
              <p>{s.deposit_percent}% deposit · subject to availability</p>
              <span className={styles.cardLink}>
                View package & booking options
              </span>
            </div>
          </Link>
        ))}
      </div>
      <section className={styles.planning}>
        <div>
          <h2>Planning something bigger?</h2>
          <p>
            Ask Future AI to help compare services and prepare an estimated
            production budget. Customers can enquire directly; organisers can
            link bookings to their events.
          </p>
        </div>
        <Link className="ft-button ft-button-primary" href="/future-ai">
          Plan with Future AI
        </Link>
        <Link href="/equipment-hire/bookings">My hire bookings</Link>
        <a href="mailto:support@futuretimesevents.com">Request a quotation</a>
      </section>
    </div>
  );
}
