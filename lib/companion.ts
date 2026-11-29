import { isValidCoordinates } from "./geography.ts";

export function cleanQrPayload(value: string) {
  const clean = value.replace(/[\r\n]+$/g, "").trim();
  if (
    clean.length < 8 ||
    clean.length > 4096 ||
    /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(clean)
  )
    throw new Error("Scan a complete ticket QR code.");
  if (
    /^FTE:[^:]+:[^:]+$/i.test(clean) ||
    /^FTE-\d+$/i.test(clean) ||
    /^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(clean)
  )
    throw new Error(
      "Use the ticket’s QR code, rather than its reference number.",
    );
  return clean;
}
export function cartItems(cart: Record<string, number>) {
  return Object.entries(cart)
    .filter(([, quantity]) => quantity > 0)
    .map(([menu_item_id, quantity]) => {
      if (
        !/^[0-9a-f-]{36}$/i.test(menu_item_id) ||
        !Number.isInteger(quantity) ||
        quantity < 1 ||
        quantity > 20
      )
        throw Error("Choose between 1 and 20 of each item.");
      return { menu_item_id, quantity };
    });
}
export function isCoordinateDestination(destination: string) {
  if (!/^-?\d+(\.\d+)?,-?\d+(\.\d+)?$/.test(destination)) return false;
  const [latitude, longitude] = destination.split(",").map(Number);
  return isValidCoordinates(latitude, longitude);
}

export function directionsHref(
  destination: string,
  mode = "driving",
  provider = "google",
  origin?: [number, number],
) {
  const modes = ["driving", "walking", "bicycling", "transit"];
  const travel = modes.includes(mode) ? mode : "driving";
  const source =
    origin && isValidCoordinates(...origin) ? origin.join(",") : "";
  if (provider === "apple")
    return `https://maps.apple.com/directions?${new URLSearchParams({
      destination,
      mode: travel === "bicycling" ? "cycling" : travel,
      ...(source ? { source } : {}),
    })}`;
  if (
    provider === "waze" &&
    travel === "driving" &&
    isCoordinateDestination(destination)
  )
    return `https://waze.com/ul?${new URLSearchParams({
      ll: destination,
      navigate: "yes",
    })}`;
  return `https://www.google.com/maps/dir/?${new URLSearchParams({
    api: "1",
    destination,
    travelmode: travel,
    dir_action: "navigate",
    ...(source ? { origin: source } : {}),
  })}`;
}
