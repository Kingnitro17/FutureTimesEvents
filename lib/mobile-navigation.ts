export const MOBILE_DESTINATIONS = [
  { href: "/", label: "Home", icon: "home" },
  { href: "/events", label: "Discover", icon: "compass" },
  { href: "/equipment-hire", label: "Hire", icon: "speaker" },
  { href: "/tickets", label: "Tickets", icon: "ticket" },
  { href: "/profile", label: "Profile", icon: "user" },
] as const;
const matches = (path: string, root: string) =>
  path === root || path.startsWith(root + "/");
export function hideMobileNavigation(path: string) {
  return (
    [
      "/welcome",
      "/ticket",
      "/checkin",
      "/checkout",
      "/login",
      "/signup",
      "/forgot-password",
      "/reset-password",
      "/auth",
    ].some((root) => matches(path, root)) || path.startsWith("/events/")
  );
}
export function activeMobileDestination(path: string) {
  if (matches(path, "/tickets")) return "/tickets";
  if (matches(path, "/events")) return "/events";
  if (matches(path, "/map")) return "/events";
  if (matches(path, "/equipment-hire")) return "/equipment-hire";
  if (
    [
      "/profile",
      "/settings",
      "/notifications",
      "/community",
      "/saved",
      "/dashboard",
      "/admin",
    ].some((root) => matches(path, root))
  )
    return "/profile";
  return "/";
}
