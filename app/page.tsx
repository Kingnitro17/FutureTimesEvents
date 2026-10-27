"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import WelcomePrompt from "@/components/onboarding/WelcomePrompt";
import CityDirectory from "@/components/onboarding/CityDirectory";
import { matchesInterests } from "@/lib/discovery-preferences";
import HomeServices from "@/components/home/HomeServices";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  MapPin,
  Search,
  SlidersHorizontal,
  Ticket,
} from "lucide-react";
import { useEvents } from "@/lib/useEvents";
import DiscoveryCard from "@/components/events/DiscoveryCard";
import type { Event } from "@/types";
import {
  filterDiscovery,
  discoveryHref,
  zimbabweToday,
  type DiscoveryDate,
} from "@/lib/home-discovery";
import {
  DISCOVERY_CITIES,
  useDiscoveryLocation,
} from "@/components/home/DiscoveryLocation";
import styles from "./home.module.css";

function EventRail({ events, label }: { events: Event[]; label: string }) {
  const rail = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState(0);
  const [atEnd, setAtEnd] = useState(false);
  useEffect(() => {
    const element = rail.current;
    if (!element) return;
    const measure = () =>
      setAtEnd(
        element.scrollLeft + element.clientWidth >= element.scrollWidth - 2,
      );
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    const frame = requestAnimationFrame(measure);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [events.length]);
  function scroll(direction: number) {
    const element = rail.current;
    const card = element?.firstElementChild as HTMLElement | null;
    if (element && card)
      element.scrollBy({
        left: direction * (card.offsetWidth + 16),
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
      });
  }
  return (
    <div className={styles.railWrap}>
      <div
        ref={rail}
        className={styles.rail}
        role="region"
        aria-roledescription="carousel"
        aria-label={label}
        tabIndex={0}
        onScroll={(e) => {
          const el = e.currentTarget;
          setAtEnd(el.scrollLeft + el.clientWidth >= el.scrollWidth - 2);
          const card = el.firstElementChild as HTMLElement | null;
          if (card)
            setPosition(
              Math.min(
                events.length - 1,
                Math.round(el.scrollLeft / (card.offsetWidth + 16)),
              ),
            );
        }}
      >
        {events.map((event, i) => (
          <DiscoveryCard key={event.id} event={event} priority={i === 0} />
        ))}
      </div>
      {events.length > 1 && (
        <div className={styles.railControls}>
          <span>
            {String(position + 1).padStart(2, "0")}{" "}
            <span>/ {String(events.length).padStart(2, "0")}</span>
          </span>
          <div>
            <button
              aria-label="Previous featured event"
              disabled={position === 0}
              onClick={() => scroll(-1)}
            >
              <ArrowLeft size={17} />
            </button>
            <button
              aria-label="Next featured event"
              disabled={atEnd}
              onClick={() => scroll(1)}
            >
              <ArrowRight size={17} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
function SectionHeading({
  title,
  note,
  action,
}: {
  title: string;
  note?: string;
  action?: ReactNode;
}) {
  return (
    <div className={styles.sectionHeading}>
      <div>
        <h2>{title}</h2>
        {note && <p>{note}</p>}
      </div>
      {action}
    </div>
  );
}
export default function HomePage() {
  const { events, loading, error, refetch } = useEvents();
  const { city, setCity, interests } = useDiscoveryLocation();
  const [query, setQuery] = useState("");
  const [date, setDate] = useState<DiscoveryDate>("upcoming");
  const [category, setCategory] = useState("all");
  const today = zimbabweToday();
  const filters = { city, query, date, category };
  const results = filterDiscovery(events, filters, today);
  const picked = results
    .filter((event) => matchesInterests(event, interests))
    .slice(0, 6);
  const nationwide = filterDiscovery(events, { ...filters, city: "" }, today);
  const spotlight = [...results]
    .sort(
      (a, b) =>
        Number(b.featured) - Number(a.featured) ||
        a.dateISO.localeCompare(b.dateISO),
    )
    .slice(0, 6);
  const trending = [...nationwide]
    .filter((e) => e.attendees > 0)
    .sort((a, b) => b.attendees - a.attendees)
    .slice(0, 4);
  const moreEvents = trending.length ? trending : nationwide.slice(0, 4);
  const categories = [
    ...new Map(
      events
        .filter((e) => e.dateISO >= today)
        .map((e) => [e.category, e.categoryLabel]),
    ).entries(),
  ].sort((a, b) => a[1].localeCompare(b[1]));
  const activeFilters = Boolean(
    city || query || category !== "all" || date !== "upcoming",
  );
  function clearFilters() {
    setQuery("");
    setDate("upcoming");
    setCategory("all");
    setCity("");
  }
  return (
    <div className={styles.home}>
      <div className="container">
        <section className={styles.intro} aria-labelledby="home-title">
          <div>
            <span className={styles.eyebrow}>GO OUT. BE THERE.</span>
            <h1 id="home-title">
              Good times. <span>Future Times.</span>
            </h1>
            <p>Your next great plan is closer than you think.</p>
          </div>
          <Link href="/equipment-hire" className={styles.organiserLink}>
            Making the moment?
            <span>
              Explore equipment hire <ArrowUpRight size={15} />
            </span>
          </Link>
        </section>
        <section className={styles.discovery} aria-label="Find your next event">
          <form className={styles.search} onSubmit={(e) => e.preventDefault()}>
            <Search size={19} aria-hidden="true" />
            <label className="sr-only" htmlFor="home-search">
              Search events, artists or places
            </label>
            <input
              id="home-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Events, artists, or places…"
            />
            <button type="submit" aria-label="Search events">
              <ArrowRight size={19} />
            </button>
          </form>
          <div className={styles.filters}>
            <div className={styles.dateChips} aria-label="Event dates">
              {(
                [
                  ["upcoming", "Any date"],
                  ["today", "Today"],
                  ["this_week", "Next 7 days"],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={date === value}
                  onClick={() => setDate(value)}
                >
                  {value === "upcoming" && <CalendarDays size={14} />}
                  {label}
                </button>
              ))}
            </div>
            <label className={styles.category}>
              <SlidersHorizontal size={14} />
              <span className="sr-only">Event category</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                <option value="all">All categories</option>
                {categories.map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </section>
        <section className={styles.spotlight} aria-labelledby="spotlight-title">
          <div className={styles.sectionHeading}>
            <div>
              <h2 id="spotlight-title">
                {activeFilters ? "Your next plans" : "Worth stepping out for"}
              </h2>
              <p aria-live="polite">
                {loading
                  ? "Finding your next experience…"
                  : error
                    ? "Let’s get you back to discovering."
                    : `${results.length} upcoming ${results.length === 1 ? "event" : "events"} ${city ? `in ${city}` : "across Zimbabwe"}`}
              </p>
            </div>
            <Link href={discoveryHref(filters)}>
              View all <ArrowUpRight size={16} />
            </Link>
          </div>
          {loading ? (
            <div
              className={styles.skeletonRail}
              aria-busy="true"
              aria-label="Loading events"
            >
              {[0, 1, 2].map((i) => (
                <div key={i} className={styles.skeleton}>
                  <div />
                  <span />
                  <span />
                </div>
              ))}
            </div>
          ) : error ? (
            <div className={styles.empty} role="status">
              <CalendarDays size={24} />
              <h3>Plans are still out there.</h3>
              <p>
                We couldn’t load events. Check your connection and try again.
              </p>
              <button
                className="ft-button ft-button-outline"
                onClick={() => void refetch()}
              >
                Try again
              </button>
            </div>
          ) : spotlight.length ? (
            <EventRail
              key={`${city}:${query}:${date}:${category}`}
              events={spotlight}
              label="Featured and upcoming events"
            />
          ) : (
            <div className={styles.empty}>
              <CalendarDays size={24} />
              <h3>
                {activeFilters
                  ? "A different plan might be the one."
                  : "Something good is on its way."}
              </h3>
              <p>
                {activeFilters
                  ? "No upcoming events match these filters. Try another date, category or city."
                  : "New experiences will appear here as organisers publish them."}
              </p>
              {activeFilters ? (
                <button
                  className="ft-button ft-button-outline"
                  onClick={clearFilters}
                >
                  Clear filters
                </button>
              ) : (
                <Link className="ft-text-link" href="/map">
                  Explore the map <ArrowUpRight size={16} />
                </Link>
              )}
            </div>
          )}
        </section>
        <WelcomePrompt />
        {!loading && !error && interests.length > 0 && (
          <section
            className={styles.section}
            aria-label="Events picked for you"
          >
            <SectionHeading
              title="Picked for you"
              note="Based on your interests and current discovery filters."
              action={
                <Link href="/welcome">
                  Edit preferences <ArrowUpRight size={16} />
                </Link>
              }
            />
            {picked.length ? (
              <EventRail events={picked} label="Events picked for you" />
            ) : (
              <p className={styles.quietEmpty}>
                No events match your interests here yet. Explore more below or
                change your preferences.
              </p>
            )}
          </section>
        )}
        {!loading && !error && (
          <div className={styles.discoveryColumns}>
            <section className={styles.section}>
              <SectionHeading
                title={
                  trending.length ? "Trending in Zimbabwe" : "More to discover"
                }
                note={
                  trending.length
                    ? "Popular by attendance. Find your crowd."
                    : "Fresh plans from around the country."
                }
                action={
                  <Link href={discoveryHref({ ...filters, city: "" })}>
                    Explore <ArrowUpRight size={16} />
                  </Link>
                }
              />
              <div className={styles.smallGrid}>
                {moreEvents.map((event) => (
                  <DiscoveryCard key={event.id} event={event} compact />
                ))}
              </div>
              {!moreEvents.length && (
                <p className={styles.quietEmpty}>
                  No events match your date or category yet.
                </p>
              )}
            </section>
            <section className={styles.section}>
              <SectionHeading
                title="Near you"
                note={
                  city
                    ? `Good things happening in ${city}.`
                    : "Your city. Your kind of good time."
                }
              />
              <label className={styles.nearSelect}>
                <MapPin size={17} />
                <span className="sr-only">City for nearby events</span>
                <select value={city} onChange={(e) => setCity(e.target.value)}>
                  <option value="">Choose your city</option>
                  {DISCOVERY_CITIES.map((value) => (
                    <option key={value}>{value}</option>
                  ))}
                </select>
              </label>
              {city ? (
                results.length ? (
                  <div className={styles.nearList}>
                    {results.slice(0, 3).map((event) => (
                      <Link key={event.id} href={`/events/${event.slug}`}>
                        <span className={styles.dateTile}>
                          {new Date(
                            `${event.dateISO}T00:00:00+02:00`,
                          ).toLocaleDateString("en-GB", {
                            timeZone: "Africa/Harare",
                            month: "short",
                          })}
                          <strong>{event.dateISO.slice(-2)}</strong>
                        </span>
                        <div>
                          <h3>{event.title}</h3>
                          <p>{event.venue || event.city}</p>
                          <span>
                            {event.priceLabel}
                            {event.time ? ` · ${event.time}` : ""}
                          </span>
                        </div>
                        <ArrowUpRight size={16} />
                      </Link>
                    ))}
                  </div>
                ) : (
                  <p className={styles.quietEmpty}>
                    No matching events in {city} yet. Try another city or clear
                    your filters.
                  </p>
                )
              ) : (
                <div className={styles.cityPrompt}>
                  <MapPin size={24} />
                  <h3>Stay close. Discover more.</h3>
                  <p>Choose a city to see what’s happening nearby.</p>
                  <div>
                    {["Harare", "Bulawayo", "Victoria Falls"].map((value) => (
                      <button key={value} onClick={() => setCity(value)}>
                        {value}
                        <ArrowUpRight size={13} />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </section>
          </div>
        )}
        <section
          className={styles.editorial}
          aria-label="The Future Times experience"
        >
          <div className={styles.editorialImage}>
            <Image
              src="/assets/app-hero.webp"
              alt="Future Times — music, people and a night to remember"
              fill
              sizes="(max-width: 640px) 100vw, 50vw"
            />
          </div>
          <div className={styles.editorialCopy}>
            <span className={styles.eyebrow}>THE FUTURE TIMES EDIT</span>
            <h2>
              Less scrolling.
              <br />
              More “you had to be there”.
            </h2>
            <p>
              The live set. The familiar faces. The story you’ll tell tomorrow.
              Make room for the moments that stay with you.
            </p>
            <Link href="/events?date=upcoming">
              Find your next experience <ArrowUpRight size={17} />
            </Link>
          </div>
        </section>
        <div className="container">
          <CityDirectory events={nationwide} />
        </div>
        <HomeServices />
        <section className={styles.organise}>
          <span className={styles.organiseIcon}>
            <Ticket size={24} />
          </span>
          <div>
            <span className={styles.eyebrow}>
              ON THE OTHER SIDE OF THE STAGE?
            </span>
            <h2>Make your next event happen.</h2>
            <p>
              Mascots, cabanas, stage hire, photography & videography, target
              shooting and premium sound. From Future Times Events.
            </p>
          </div>
          <div>
            <Link
              className="ft-button ft-button-outline"
              href="/equipment-hire"
            >
              Equipment hire <ArrowUpRight size={16} />
            </Link>
            <Link className={styles.hostLink} href="/dashboard">
              Host an event <ArrowRight size={15} />
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
