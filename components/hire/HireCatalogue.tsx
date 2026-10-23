"use client";
import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowUpRight,
  Search,
  ArrowRight,
  SlidersHorizontal,
} from "lucide-react";
import { WEB_SERVICES } from "@/lib/web-services";
import styles from "./services.module.css";
export default function HireCatalogue() {
  const [query, setQuery] = useState(""),
    [category, setCategory] = useState("all");
  const visible = WEB_SERVICES.filter(
    (service) =>
      (category === "all" || service.slug === category) &&
      [service.name, service.description, service.detail]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  return (
    <div className={`container ft-page collection-page ${styles.page}`}>
      <div className={styles.breadcrumb}>
        <Link href="/">Home</Link>
        <span>/</span>
        <span>Our services</span>
        <Link href="/equipment-hire/bookings" className={styles.bookings}>
          My hire bookings <ArrowUpRight size={15} />
        </Link>
      </div>
      <header className="collection-heading">
        <span className="ft-eyebrow">SIX SERVICES. ONE FUTURE TIMES TEAM.</span>
        <h1>
          Your event. <span>Our setup.</span>
        </h1>
        <p>
          From the first arrival to the last great moment. Explore the equipment
          and services we currently offer at Future Times Events.
        </p>
      </header>
      <div className={styles.toolbar}>
        <label className={styles.search}>
          <Search size={19} aria-hidden />
          <span className="sr-only">Search our services</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Find your next event setup…"
          />
        </label>
        <label className={styles.select}>
          <SlidersHorizontal size={16} aria-hidden />
          <span className="sr-only">Service category</span>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            <option value="all">All services</option>
            {WEB_SERVICES.map((service) => (
              <option key={service.slug} value={service.slug}>
                {service.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className={styles.results} role="status">
        <span>
          {visible.length} {visible.length === 1 ? "service" : "services"} to
          explore
        </span>
        <span>Provided by Future Times Events</span>
      </div>
      {visible.length ? (
        <div className={styles.grid}>
          {visible.map((service, index) => (
            <Link
              className={styles.card}
              href={`/equipment-hire/${service.slug}`}
              key={service.slug}
            >
              <div className={styles.art}>
                <Image
                  src={service.image}
                  alt={service.name}
                  fill
                  sizes="(max-width:640px) 90vw, (max-width:1024px) 45vw, 30vw"
                  priority={index === 0 && !query && category === "all"}
                />
              </div>
              <div className={styles.body}>
                <span className="ft-eyebrow">FUTURE TIMES EVENTS</span>
                <h2>{service.name}</h2>
                <p>{service.description}</p>
                <span className={styles.cardLink}>
                  Explore service <ArrowUpRight size={17} aria-hidden />
                </span>
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <div className={styles.empty}>
          <Search size={28} />
          <h2>No services match just yet.</h2>
          <p>Try another search or browse the full collection.</p>
          <button
            className="ft-button ft-button-outline"
            onClick={() => {
              setQuery("");
              setCategory("all");
            }}
          >
            Clear filters
          </button>
        </div>
      )}
      <section className={styles.planning}>
        <div>
          <span className="ft-eyebrow">LET’S MAKE IT HAPPEN</span>
          <h2>A little planning. A great event.</h2>
          <p>
            Choose a service, share your dates and discuss your setup with our
            team. Published packages show their booking details; a request is
            confirmed only after the required payment and approval.
          </p>
        </div>
        <Link href="/dashboard" className="ft-button ft-button-outline">
          Your organiser workspace <ArrowRight size={16} />
        </Link>
      </section>
    </div>
  );
}
