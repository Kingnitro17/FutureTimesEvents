"use client";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import {
  ArrowUpRight,
  UserRound,
  Menu,
  X,
  MapPin,
  ChevronDown,
  Sparkles,
} from "lucide-react";
import {
  DISCOVERY_CITIES,
  useDiscoveryLocation,
} from "@/components/home/DiscoveryLocation";
import { useEffect, useRef, useState } from "react";
import AndroidDownloadLink from "./AndroidDownloadLink";
import { ANDROID_RELEASE } from "@/lib/android-release";
const links = [
  { href: "/future-ai", label: "Future AI" },
  { href: "/events", label: "Discover" },
  { href: "/equipment-hire", label: "Equipment hire" },
  { href: "/map", label: "Explore map" },
  { href: "/tickets", label: "My tickets" },
];
export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { city, setCity } = useDiscoveryLocation();
  const { user, isAdmin, isOrganizer, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const showAppPromo = ![
    "/welcome",
    "/login",
    "/signup",
    "/auth",
    "/forgot-password",
    "/reset-password",
    "/ticket",
    "/checkout",
    "/checkin",
    "/dashboard",
    "/admin",
    "/profile",
    "/settings",
    "/notifications",
    "/equipment-hire/bookings",
  ].some((path) => pathname === path || pathname?.startsWith(path + "/"));
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        trigger.current?.focus();
      }
      if (event.key === "Tab") {
        const items = panel.current?.querySelectorAll<HTMLElement>("a, button");
        if (!items?.length) return;
        if (event.shiftKey && document.activeElement === items[0]) {
          event.preventDefault();
          items[items.length - 1].focus();
        } else if (
          !event.shiftKey &&
          document.activeElement === items[items.length - 1]
        ) {
          event.preventDefault();
          items[0].focus();
        }
      }
    };
    panel.current?.querySelector<HTMLElement>("button")?.focus();
    const old = document.body.style.overflow;
    const opener = trigger.current;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = old;
      document.removeEventListener("keydown", onKey);
      opener?.focus();
    };
  }, [open]);
  if (pathname === "/welcome") return null;
  return (
    <>
      <a className="ft-skip" href="#main-content">
        Skip to content
      </a>
      <header className="ft-header" data-app-promo={showAppPromo}>
        <div className="container ft-header-inner">
          <Link
            href="/"
            aria-label="Future Times Events home"
            className="ft-brand"
          >
            <Image
              src="/assets/app-logo.webp"
              alt=""
              width={48}
              height={48}
              priority
            />
            <span>
              future times<small>EVENTS</small>
            </span>
          </Link>
          <label className="ft-header-location">
            <MapPin size={15} aria-hidden="true" />
            <span className="sr-only">Discovery location</span>
            <select
              value={city}
              onChange={(event) => {
                setCity(event.target.value);
                if (pathname !== "/")
                  router.push(
                    `/events?date=upcoming${event.target.value ? `&city=${encodeURIComponent(event.target.value)}` : ""}`,
                  );
              }}
            >
              <option value="">Zimbabwe</option>
              {DISCOVERY_CITIES.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
            <ChevronDown size={12} aria-hidden="true" />
          </label>
          <nav className="ft-desktop-nav" aria-label="Main navigation">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={
                  link.href === "/future-ai" ? "ft-ai-entry" : undefined
                }
                aria-current={
                  pathname?.startsWith(link.href) ? "page" : undefined
                }
              >
                {link.href === "/future-ai" && (
                  <Sparkles size={16} aria-hidden="true" />
                )}
                {link.label}
              </Link>
            ))}
          </nav>
          <div className="ft-header-actions">
            <Link href={user ? "/profile" : "/login"} className="ft-account">
              <UserRound size={18} />
              <span>{user ? "My account" : "Log in"}</span>
            </Link>
            <AndroidDownloadLink className="ft-button ft-button-primary ft-header-download" />
            <button
              ref={trigger}
              className="ft-menu-toggle"
              aria-label="Open menu"
              aria-expanded={open}
              aria-controls="site-menu"
              onClick={() => setOpen(true)}
            >
              <Menu />
            </button>
          </div>
        </div>
        {showAppPromo && (
          <div className="ft-app-strip">
            <div className="container ft-app-strip-inner">
              <Link href="/download" className="ft-app-strip-copy">
                <strong>Get the Android app</strong>
                <span>
                  v{ANDROID_RELEASE.version} · {ANDROID_RELEASE.size}
                </span>
              </Link>
              <AndroidDownloadLink className="ft-app-strip-button" compact />
            </div>
          </div>
        )}
      </header>
      {open && (
        <div className="ft-menu-backdrop" onClick={() => setOpen(false)}>
          <div
            id="site-menu"
            role="dialog"
            aria-modal="true"
            aria-label="Navigation"
            ref={panel}
            className="ft-mobile-menu"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="ft-section-heading">
              <strong>Make some plans.</strong>
              <button
                aria-label="Close menu"
                className="ft-menu-toggle"
                onClick={() => setOpen(false)}
              >
                <X />
              </button>
            </div>
            <div className="ft-menu-download">
              <AndroidDownloadLink onClick={() => setOpen(false)} />
              <Link href="/download" onClick={() => setOpen(false)}>
                App details & installation help
              </Link>
            </div>
            <nav aria-label="More navigation">
              {[
                { href: "/", label: "Home" },
                ...links,
                { href: "/equipment-hire/bookings", label: "My hire bookings" },
                { href: "/dashboard", label: "Organise an event" },
                ...(isAdmin
                  ? [{ href: "/admin", label: "Admin dashboard" }]
                  : []),
                ...(isAdmin || isOrganizer
                  ? [{ href: "/checkin", label: "Check in guests" }]
                  : []),
                { href: "/notifications", label: "Notifications" },
                { href: "/settings", label: "Settings" },
              ].map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setOpen(false)}
                >
                  {link.label}
                  <ArrowUpRight size={18} />
                </Link>
              ))}
            </nav>
            {user ? (
              <button
                className="ft-button ft-button-outline"
                onClick={async () => {
                  await signOut();
                  setOpen(false);
                }}
              >
                Log out
              </button>
            ) : (
              <Link
                href="/signup"
                className="ft-button ft-button-primary"
                onClick={() => setOpen(false)}
              >
                Join Future Times
              </Link>
            )}
          </div>
        </div>
      )}
    </>
  );
}
