"use client";
import { createContext, useContext, useState, type ReactNode } from "react";
export const DISCOVERY_CITIES = [
  "Harare",
  "Bulawayo",
  "Victoria Falls",
  "Mutare",
  "Gweru",
  "Masvingo",
  "Chitungwiza",
  "Chinhoyi",
];
const LocationContext = createContext<{ city: string; setCity: (city: string) => void } | null>(null);
export function DiscoveryLocationProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [city, setCity] = useState("");
  return (
    <LocationContext.Provider value={{ city, setCity }}>
      {children}
    </LocationContext.Provider>
  );
}
export function useDiscoveryLocation() {
  const location = useContext(LocationContext);
  if (!location) throw new Error('DiscoveryLocationProvider is required.');
  return location;
}
