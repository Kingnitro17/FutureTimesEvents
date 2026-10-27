"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import {
  Ticket,
  UserRound,
  Settings,
  Bell,
  Bookmark,
  LayoutDashboard,
  ShieldCheck,
  ScanLine,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
const routes = [
  "/login",
  "/signup",
  "/forgot-password",
  "/reset-password",
  "/tickets",
  "/settings",
  "/checkin",
  "/dashboard",
  "/admin",
  "/notifications",
  "/profile",
  "/saved",
  "/community",
];
export default function AccountExperience({
  children,
}: {
  children: React.ReactNode;
}) {
  useEffect(() => {
    try {
      document.documentElement.classList.toggle(
        "dark",
        localStorage.getItem("ed-theme") === "dark",
      );
    } catch {
      /* Browser storage may be unavailable. */
    }
  }, []);
  const path = usePathname() || "";
  const { user, isOrganizer, isAdmin } = useAuth();
  if (!routes.includes(path)) return <>{children}</>;
  const auth = [
    "/login",
    "/signup",
    "/forgot-password",
    "/reset-password",
  ].includes(path);
  const links = [
    { href: "/tickets", label: "My tickets", icon: Ticket },
    { href: "/saved", label: "Saved events", icon: Bookmark },
    { href: "/community", label: "Likes & following", icon: UserRound },
    { href: "/notifications", label: "Updates", icon: Bell },
    { href: "/profile", label: "Profile", icon: UserRound },
    { href: "/settings", label: "Settings", icon: Settings },
    ...(isOrganizer || isAdmin
      ? [{ href: "/dashboard", label: "Organiser", icon: LayoutDashboard }]
      : []),
    ...(["host", "event_manager", "admin", "super_admin"].includes(
      user?.role || "",
    )
      ? [{ href: "/checkin", label: "Check in", icon: ScanLine }]
      : []),
    ...(isAdmin ? [{ href: "/admin", label: "Admin", icon: ShieldCheck }] : []),
  ];
  return (
    <div
      className={`account-experience ${auth ? "auth-experience" : "member-experience"} account-${path.slice(1)}`}
    >
      {!auth && user && (
        <div className="account-nav-bar">
          <nav className="account-nav container" aria-label="Your account">
            {links.map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                aria-current={path === href ? "page" : undefined}
              >
                <Icon size={16} />
                {label}
              </Link>
            ))}
          </nav>
        </div>
      )}
      {children}
    </div>
  );
}
