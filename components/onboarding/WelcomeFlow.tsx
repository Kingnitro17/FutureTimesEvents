"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  ArrowLeft,
  Check,
  MapPin,
  Navigation,
  Ticket,
  Music2,
  Sparkles,
  Users,
  Briefcase,
  Palette,
  Flag,
  Mic2,
  PartyPopper,
  Heart,
  Search,
} from "lucide-react";
import { useDiscoveryLocation } from "@/components/home/DiscoveryLocation";
import {
  EVENT_INTERESTS,
  welcomeDestination,
} from "@/lib/discovery-preferences";
import {
  ZIMBABWE_LOCATIONS,
  searchLocations,
  nearestLocation,
} from "@/lib/zimbabwe-locations";
import toast from "react-hot-toast";
import styles from "./onboarding.module.css";
const icons = [
  Music2,
  Ticket,
  Flag,
  Mic2,
  PartyPopper,
  Sparkles,
  Briefcase,
  Palette,
  Users,
  Heart,
];
function Steps() {
  const preferences = useDiscoveryLocation(),
    router = useRouter(),
    params = useSearchParams();
  const [step, setStep] = useState(0),
    [city, setCity] = useState(preferences.city),
    [interests, setInterests] = useState<string[]>(
      preferences.interests.length
        ? preferences.interests
        : ["Music", "Concerts", "Festivals"],
    );
  const [query, setQuery] = useState(""),
    [showAll, setShowAll] = useState(false),
    [locating, setLocating] = useState(false),
    [message, setMessage] = useState(""),
    [saving, setSaving] = useState(false);
  const title = useRef<HTMLHeadingElement>(null),
    alive = useRef(true),
    locationLock = useRef(false),
    saveLock = useRef(false);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  function move(next: number) {
    setStep(next);
    window.requestAnimationFrame(() => {
      title.current?.focus();
      window.scrollTo({ top: 0, behavior: "instant" });
    });
  }
  function finish(skip = false) {
    if (saveLock.current) return;
    saveLock.current = true;
    setSaving(true);
    const saved = preferences.completeOnboarding(
      skip ? preferences.city : city,
      skip ? preferences.interests : interests,
    );
    if (!saved)
      toast(
        "Preferences applied for this visit. Browser storage is unavailable.",
      );
    router.replace(welcomeDestination(params?.get("next") ?? null));
  }
  function locate() {
    if (locationLock.current) return;
    if (!navigator.geolocation) {
      setMessage(
        "Location is unavailable in this browser. Choose a city below.",
      );
      return;
    }
    locationLock.current = true;
    setLocating(true);
    setMessage("Finding your nearest city…");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (!alive.current) return;
        locationLock.current = false;
        setLocating(false);
        const nearest = nearestLocation(coords.latitude, coords.longitude);
        if (nearest) {
          setCity(nearest.name);
          setMessage(
            "Nearest supported location: " +
              nearest.name +
              ". You can change it below.",
          );
        } else
          setMessage(
            "Choose a Zimbabwean city below. We could not find a supported location nearby.",
          );
      },
      (error) => {
        if (!alive.current) return;
        locationLock.current = false;
        setLocating(false);
        setMessage(
          error.code === 1
            ? "Location permission was denied. You can select a city manually."
            : "Your location is unavailable. Choose a city below.",
        );
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
    );
  }
  const locations = query.trim()
    ? searchLocations(query)
    : showAll
      ? ZIMBABWE_LOCATIONS
      : ZIMBABWE_LOCATIONS.filter((place) => place.major);
  return (
    <div className={styles.page} data-web-onboarding>
      <header className={styles.header}>
        <Link
          href="/"
          aria-label="Future Times Events home"
          className={styles.brand}
        >
          <Image src="/assets/app-logo.webp" width={40} height={40} alt="" />
          <span>
            FUTURE TIMES<span>EVENTS</span>
          </span>
        </Link>
        <div className={styles.topActions}>
          <Link
            href={
              "/login?next=" +
              encodeURIComponent(
                "/welcome?next=" +
                  encodeURIComponent(
                    welcomeDestination(params?.get("next") ?? null),
                  ),
              )
            }
          >
            Sign in
          </Link>
          <button onClick={() => finish(true)} disabled={saving}>
            Skip for now
          </button>
        </div>
      </header>
      <main className={styles.main}>
        <ol className={styles.progress} aria-label="Welcome progress">
          {["Welcome", "Your interests", "Your location"].map(
            (label, index) => (
              <li
                key={label}
                aria-current={step === index ? "step" : undefined}
              >
                <span>{step > index ? <Check size={13} /> : index + 1}</span>
                <span>{label}</span>
              </li>
            ),
          )}
        </ol>
        {step === 0 ? (
          <section className={styles.welcome}>
            <div>
              <span className={styles.eyebrow}>GOOD TIMES START WITH YOU</span>
              <h1 ref={title} tabIndex={-1}>
                Your people.
                <br />
                Your places.
                <br />
                <span>Future Times.</span>
              </h1>
              <p>
                Discover concerts, festivals, sport and unforgettable
                experiences across Zimbabwe. Let’s find your kind of good time.
              </p>
              <div className={styles.benefits}>
                <span>
                  <Ticket size={18} />
                  Events worth showing up for
                </span>
                <span>
                  <MapPin size={18} />
                  45 cities and towns to explore
                </span>
                <span>
                  <Heart size={18} />
                  Save, like and follow your favourites
                </span>
              </div>
              <p className={styles.note}>
                A quick introduction. No account needed to explore.
              </p>
            </div>
            <div className={styles.art}>
              <Image
                src="/assets/app-hero.webp"
                alt="Future Times event experience"
                fill
                priority
                sizes="(max-width:640px) 90vw,45vw"
              />
              <div>
                <span>GO OUT. BE THERE.</span>
                <strong>Make it a moment.</strong>
              </div>
            </div>
          </section>
        ) : step === 1 ? (
          <section className={styles.step}>
            <span className={styles.eyebrow}>FIND YOUR CROWD</span>
            <h1 ref={title} tabIndex={-1}>
              What’s your kind
              <br />
              of good time?
            </h1>
            <p id="interest-help">
              Choose at least two interests. We’ll use them for your “Picked for
              you” events.
            </p>
            <div
              className={styles.interests}
              role="group"
              aria-describedby="interest-help"
              aria-label="Event interests"
            >
              {EVENT_INTERESTS.map((interest, index) => {
                const Icon = icons[index],
                  selected = interests.includes(interest);
                return (
                  <button
                    key={interest}
                    aria-pressed={selected}
                    onClick={() =>
                      setInterests((previous) =>
                        selected
                          ? previous.filter((value) => value !== interest)
                          : [...previous, interest],
                      )
                    }
                  >
                    <Icon size={24} />
                    <strong>{interest}</strong>
                    {selected && <Check size={16} className={styles.check} />}
                  </button>
                );
              })}
            </div>
            <p role="status" className={styles.note}>
              {interests.length} selected ·{" "}
              {interests.length < 2
                ? "Choose " + (2 - interests.length) + " more to continue."
                : "Looking good. You can change these anytime."}
            </p>
          </section>
        ) : (
          <section className={styles.step}>
            <span className={styles.eyebrow}>GOOD TIMES, NEAR YOU</span>
            <h1 ref={title} tabIndex={-1}>
              Where should
              <br />
              we look first?
            </h1>
            <p>
              Choose a city or town, or explore all Zimbabwe. You can change
              this anytime.
            </p>
            <div className={styles.locationActions}>
              <button
                className="btn btn-outline"
                aria-pressed={!city}
                onClick={() => {
                  setCity("");
                  setMessage("Discovering events across all Zimbabwe.");
                }}
              >
                <MapPin size={17} />
                All Zimbabwe{!city && <Check size={15} />}
              </button>
              <button
                className="btn btn-outline"
                onClick={locate}
                disabled={locating}
              >
                <Navigation size={17} />
                {locating ? "Locating…" : "Use my location"}
              </button>
            </div>
            <label className={styles.search}>
              <Search size={18} />
              <span className="sr-only">Search cities, towns or provinces</span>
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search a city, town or province"
              />
            </label>
            <p className={styles.note} role="status">
              {message ||
                "Selected: " +
                  (city || "All Zimbabwe") +
                  ". Your precise location is not stored."}
            </p>
            <div
              className={styles.cities}
              role="group"
              aria-label="Choose your city or town"
            >
              {locations.map((place) => (
                <button
                  key={place.name}
                  aria-pressed={city === place.name}
                  onClick={() => {
                    setCity(place.name);
                    setMessage("Selected: " + place.name);
                  }}
                >
                  <span>
                    <strong>{place.name}</strong>
                    <small>{place.province}</small>
                  </span>
                  {city === place.name ? (
                    <Check size={18} />
                  ) : (
                    <MapPin size={17} />
                  )}
                </button>
              ))}
            </div>
            {!locations.length && (
              <p className={styles.note} role="status">
                No places match that search. Try the town name or its province.
              </p>
            )}
            {!query.trim() && (
              <button
                className={styles.textButton}
                onClick={() => setShowAll(!showAll)}
              >
                {showAll
                  ? "Show popular locations"
                  : "Show all 45 cities & towns"}
              </button>
            )}
            <p className={styles.note}>
              Your discovery preferences are saved in this browser.
            </p>
          </section>
        )}
      </main>
      <footer className={styles.footer}>
        <div>
          <button
            className={styles.back}
            onClick={() => move(step - 1)}
            disabled={step === 0 || saving}
          >
            <ArrowLeft size={18} />
            Back
          </button>
          <span className={styles.note}>{step + 1} of 3</span>
          <button
            className="btn btn-primary"
            onClick={() => (step === 2 ? finish() : move(step + 1))}
            disabled={saving || (step === 1 && interests.length < 2)}
          >
            {saving
              ? "Saving…"
              : step === 0
                ? "Let’s get started"
                : step === 1
                  ? "Continue"
                  : "Find my good times"}
            <ArrowRight size={18} />
          </button>
        </div>
      </footer>
    </div>
  );
}
export default function WelcomeFlow() {
  const { ready } = useDiscoveryLocation();
  return ready ? (
    <Steps />
  ) : (
    <div className={styles.loading} role="status">
      Getting your welcome ready…
    </div>
  );
}
