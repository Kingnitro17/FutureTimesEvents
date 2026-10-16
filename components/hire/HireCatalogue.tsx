"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import HireArtwork from "./HireArtwork";
import { ArrowUpRight, Search, Speaker, ArrowRight } from "lucide-react";
import {
  listServices,
  formatMoney,
  labelCategory,
  type HireService,
} from "@/lib/services";

export default function HireCatalogue() {
  const [services, setServices] = useState<HireService[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [category, setCategory] = useState("all");
  const [query, setQuery] = useState("");
  useEffect(() => {
    let active = true;
    listServices()
      .then((data) => {
        if (active) setServices(data);
      })
      .catch(() => {
        if (active)
          setError(
            "We couldn’t load the catalogue. Please check your connection and try again.",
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
    (service) =>
      (category === "all" || service.category === category) &&
      `${service.name} ${service.description ?? ""}`
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  return (
    <div className="container ft-page collection-page hire-catalogue">
      <div className="ft-section-heading">
        <Link className="ft-text-link" href="/">
          Home / Equipment hire
        </Link>
        <Link href="/equipment-hire/bookings" className="ft-text-link">
          My hire bookings <ArrowUpRight size={16} />
        </Link>
      </div>
      <div className="collection-heading">
        <span className="ft-eyebrow">THE SETUP BEHIND THE GOOD TIMES</span>
        <h1>
          Great events. <span>Start here.</span>
        </h1>
        <p>
          Sound, lighting and the finishing touches. Find the setup for your
          next event.
        </p>
      </div>
      <div className="ft-discovery-search">
        <label>
          <Search size={20} />
          <span className="sr-only">Search equipment and services</span>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Find equipment or services…"
          />
        </label>
      </div>
      <div className="collection-selects hire-selects">
        <label>
          Find your setup
          <select
            aria-label="Service category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            <option value="all">All equipment & services</option>
            {[...new Set(services.map((service) => service.category))]
              .sort()
              .map((value) => (
                <option key={value} value={value}>
                  {labelCategory(value)}
                </option>
              ))}
          </select>
        </label>
        <span>Browse. Check dates. Make it happen.</span>
      </div>
      {loading ? (
        <div
          className="ft-event-grid"
          aria-busy="true"
          aria-label="Loading services"
        >
          {[1, 2, 3].map((n) => (
            <div className="ft-event-skeleton" key={n} />
          ))}
        </div>
      ) : error ? (
        <div className="ft-empty" role="status">
          <Speaker size={32} />
          <h2>The catalogue will be back</h2>
          <p>{error}</p>
          <button
            className="ft-button ft-button-outline"
            onClick={() => {
              setLoading(true);
              setError("");
              setAttempt((n) => n + 1);
            }}
          >
            Try again
          </button>
        </div>
      ) : visible.length ? (
        <>
          <p className="mb-4 text-sm" role="status">
            {visible.length} {visible.length === 1 ? "service" : "services"} to
            explore
          </p>
          <div className="ft-event-grid">
            {visible.map((service, index) => (
              <Link
                className="ft-event-card"
                href={`/equipment-hire/${service.id}`}
                key={service.id}
              >
                <div className="ft-event-image">
                  <HireArtwork src={service.image_url} category={service.category} priority={index < 3}/>
                  <span className="ft-price">
                    {formatMoney(service.base_price, service.currency)} /{" "}
                    {service.unit}
                  </span>
                </div>
                <div className="ft-event-body">
                  <span className="ft-eyebrow">
                    {labelCategory(service.category)}
                  </span>
                  <h3>{service.name}</h3>
                  <p className="hire-description">
                    {service.description ||
                      "See details and check availability for your event."}
                  </p>
                  <p className="mt-4">
                    {service.deposit_percent}% deposit · Check dates{" "}
                    <ArrowUpRight size={16} />
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </>
      ) : (
        <div className="ft-empty">
          <Speaker size={32} />
          <h2>
            {services.length
              ? "No matches just yet"
              : "Our next setup is on its way"}
          </h2>
          <p>
            {services.length
              ? "Try another search or browse all services."
              : "Equipment and services will appear here when the catalogue is published."}
          </p>
          {services.length > 0 && (
            <button
              className="ft-button ft-button-outline"
              onClick={() => {
                setQuery("");
                setCategory("all");
              }}
            >
              Clear filters
            </button>
          )}
        </div>
      )}
      <div className="ft-notice">
        Choose your equipment <ArrowRight size={14} className="inline" /> Check
        dates <ArrowRight size={14} className="inline" /> Create a booking
        request. Payment and approval follow in the Future Times app; a request
        alone does not reserve inventory.
      </div>
      <section className="ft-section">
        <div className="ft-panel">
          <h2>A little planning goes a long way.</h2>
          <div className="ft-event-grid">
            {[
              [
                "01 / Find your setup",
                "Browse the current catalogue for prices, deposit details, and available equipment.",
              ],
              [
                "02 / Choose your dates",
                "Sign in, select an event you organise, and check availability for your hire period.",
              ],
              [
                "03 / Keep it together",
                "Track your request here. Complete payment and the approval process in the app.",
              ],
            ].map(([title, copy]) => (
              <div key={title}>
                <h3 className="mb-4">{title}</h3>
                <p className="text-sm">{copy}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
