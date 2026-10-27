import { findLocation } from "./zimbabwe-locations.ts";
export const ONBOARDING_PENDING_KEY = "fte-pending-welcome";
export const DISCOVERY_STORAGE_KEY = "fte-discovery-v1";
export const EVENT_INTERESTS = [
  "Music",
  "Concerts",
  "Sports",
  "Comedy",
  "Festivals",
  "Nightlife",
  "Business",
  "Culture",
  "Community",
  "Family",
] as const;
export interface DiscoveryPreferences {
  version: 1;
  completed: boolean;
  city: string;
  interests: string[];
}
export const EMPTY_PREFERENCES: DiscoveryPreferences = {
  version: 1,
  completed: false,
  city: "",
  interests: [],
};
export function parseDiscoveryPreferences(
  raw: string | null,
): DiscoveryPreferences {
  try {
    const value = JSON.parse(raw ?? "null");
    if (!value || value.version !== 1) return { ...EMPTY_PREFERENCES };
    return {
      version: 1,
      completed: value.completed === true,
      city:
        typeof value.city === "string"
          ? (findLocation(value.city)?.name ?? "")
          : "",
      interests: Array.isArray(value.interests)
        ? [
            ...new Set<string>(
              (value.interests as unknown[]).filter(
                (v: unknown): v is string =>
                  typeof v === "string" &&
                  (EVENT_INTERESTS as readonly string[]).includes(v),
              ),
            ),
          ]
        : [],
    };
  } catch {
    return { ...EMPTY_PREFERENCES };
  }
}
export function welcomeDestination(value: string | null) {
  if (
    !value ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    /[\\\r\n]/.test(value) ||
    /^\/(welcome|login|signup|auth|reset-password|forgot-password)(\/|\?|$)/.test(
      value,
    )
  )
    return "/";
  return value;
}
export function matchesInterests(
  event: { category: string; categoryLabel?: string; tags: string[] },
  interests: string[],
) {
  const aliases: Record<string, string[]> = {
    Music: ["music"],
    Concerts: ["concert", "concerts"],
    Sports: ["sport", "sports"],
    Comedy: ["comedy"],
    Festivals: ["festival", "festivals"],
    Nightlife: ["nightlife", "club"],
    Business: ["business", "conference", "tech"],
    Culture: ["culture", "art", "arts"],
    Community: ["community"],
    Family: ["family"],
  };
  const words = [event.category, event.categoryLabel ?? "", ...event.tags]
    .join(" ")
    .toLowerCase()
    .split(/[^a-z]+/);
  return interests.some((interest) =>
    (aliases[interest] ?? []).some((word) => words.includes(word)),
  );
}
