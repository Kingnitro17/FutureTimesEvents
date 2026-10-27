"use client";
import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from "react";
import { ZIMBABWE_CITY_NAMES } from "@/lib/zimbabwe-locations";
import {
  ONBOARDING_PENDING_KEY,
  DISCOVERY_STORAGE_KEY,
  EMPTY_PREFERENCES,
  parseDiscoveryPreferences,
  type DiscoveryPreferences,
} from "@/lib/discovery-preferences";
export const DISCOVERY_CITIES = ZIMBABWE_CITY_NAMES;
type Context = {
  city: string;
  setCity: (city: string) => void;
  interests: string[];
  completed: boolean;
  ready: boolean;
  completeOnboarding: (city: string, interests: string[]) => boolean;
};
const LocationContext = createContext<Context | null>(null);
export function DiscoveryLocationProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [preferences, setPreferences] =
      useState<DiscoveryPreferences>(EMPTY_PREFERENCES),
    [ready, setReady] = useState(false);
  useEffect(() => {
    const load = () => {
      try {
        setPreferences(
          parseDiscoveryPreferences(
            localStorage.getItem(DISCOVERY_STORAGE_KEY),
          ),
        );
      } catch {
        /* Use the current visit when storage is blocked. */
      }
      setReady(true);
    };
    const timer = window.setTimeout(load, 0);
    const sync = (event: StorageEvent) => {
      if (event.key === DISCOVERY_STORAGE_KEY || event.key === null) load();
    };
    window.addEventListener("storage", sync);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("storage", sync);
    };
  }, []);
  const persist = useCallback((next: DiscoveryPreferences) => {
    setPreferences(next);
    try {
      localStorage.setItem(DISCOVERY_STORAGE_KEY, JSON.stringify(next));
      return true;
    } catch {
      return false;
    }
  }, []);
  const setCity = (city: string) => {
    persist(
      parseDiscoveryPreferences(JSON.stringify({ ...preferences, city })),
    );
  };
  const completeOnboarding = (city: string, interests: string[]) => {
    const saved = persist(
      parseDiscoveryPreferences(
        JSON.stringify({ version: 1, city, interests, completed: true }),
      ),
    );
    try {
      localStorage.removeItem(ONBOARDING_PENDING_KEY);
    } catch {
      /* Continue with this visit. */
    }
    return saved;
  };
  return (
    <LocationContext.Provider
      value={{ ...preferences, setCity, completeOnboarding, ready }}
    >
      {children}
    </LocationContext.Provider>
  );
}
export function useDiscoveryLocation() {
  const location = useContext(LocationContext);
  if (!location) throw Error("DiscoveryLocationProvider is required.");
  return location;
}
