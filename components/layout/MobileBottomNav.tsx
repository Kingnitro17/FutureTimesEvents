"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Ticket, Compass, Speaker, UserRound } from "lucide-react";
import {
  MOBILE_DESTINATIONS,
  activeMobileDestination,
  hideMobileNavigation,
} from "@/lib/mobile-navigation";
import styles from "./mobile-nav.module.css";
const icons = {
  home: Home,
  ticket: Ticket,
  compass: Compass,
  speaker: Speaker,
  user: UserRound,
};
export default function MobileBottomNav() {
  const pathname = usePathname() ?? "/";
  if (hideMobileNavigation(pathname)) return null;
  const selected = activeMobileDestination(pathname);
  return (
    <div className={styles.dock} data-mobile-navigation>
      <nav aria-label="Mobile navigation" className={styles.bar}>
        {MOBILE_DESTINATIONS.map(({ href, label, icon }) => {
          const active = href === selected,
            Icon = icons[icon];
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={styles.item}
              onClick={(event) => {
                if (
                  active &&
                  pathname === href &&
                  !window.location.search &&
                  !event.metaKey &&
                  !event.ctrlKey &&
                  !event.shiftKey &&
                  !event.altKey &&
                  event.button === 0
                ) {
                  event.preventDefault();
                  window.scrollTo({
                    top: 0,
                    behavior: window.matchMedia(
                      "(prefers-reduced-motion: reduce)",
                    ).matches
                      ? "auto"
                      : "smooth",
                  });
                }
              }}
            >
              <span className={styles.icon}>
                <Icon size={24} strokeWidth={active ? 2.5 : 2} aria-hidden />
              </span>
              <span className={styles.label}>{label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
