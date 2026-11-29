import { isValidCoordinates } from "./geography.ts";
import { findLocation } from "./zimbabwe-locations.ts";
// Area locations are discovery aids, never exact venue coordinates.
const AREAS: Record<string, [number, number]> = {
  harare: [-17.8216, 31.0492],
  bulawayo: [-20.15, 28.5833],
  mutare: [-18.9728, 32.6693],
  gweru: [-19.45, 29.8167],
  bindura: [-17.3019, 31.3306],
  shamva: [-17.3116, 31.5756],
  marondera: [-18.1853, 31.5519],
  "victoria falls": [-17.9333, 25.8333],
  masvingo: [-20.0744, 30.8328],
  kadoma: [-18.3333, 29.9167],
  chinhoyi: [-17.3667, 30.2],
  "honde valley": [-18.4968, 32.8532],
};
export function eventMapLocation(event: {
  lat?: number | null;
  lng?: number | null;
  city: string;
}) {
  if (
    event.lat != null &&
    event.lng != null &&
    isValidCoordinates(event.lat, event.lng)
  )
    return { lat: event.lat, lng: event.lng, approximate: false };
  const known = findLocation(event.city);
  const area = known
    ? [known.lat, known.lng]
    : AREAS[event.city.trim().toLowerCase()];
  return area ? { lat: area[0], lng: area[1], approximate: true } : null;
}
export function eventMapDestination(event: {
  lat?: number | null;
  lng?: number | null;
  city: string;
  venue: string;
  address: string;
  approximate?: boolean;
}) {
  const point = eventMapLocation(event);
  return point && !point.approximate && !event.approximate
    ? point.lat + "," + point.lng
    : [event.venue, event.address, event.city, "Zimbabwe"]
        .map((part) => part.trim())
        .filter(
          (part) =>
            part && !/^(venue to be announced|to be confirmed|tba)$/i.test(part),
        )
        .join(", ");
}
