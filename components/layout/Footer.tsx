import Image from "next/image";
import Link from "next/link";
const groups = {
  "Find your moment": [
    { href: "/events", label: "Discover events" },
    { href: "/map", label: "Explore Zimbabwe" },
    { href: "/tickets", label: "My tickets" },
  ],
  "Make it happen": [
    { href: "/equipment-hire", label: "Equipment & services" },
    { href: "/equipment-hire/bookings", label: "My hire bookings" },
    { href: "/dashboard", label: "Organiser dashboard" },
  ],
  "Your Future Times": [
    { href: "/future-ai", label: "Ask Future AI" },
    { href: "/download", label: "Download Android app" },
    { href: "/profile", label: "My profile" },
    { href: "/settings", label: "Account settings" },
    { href: "/privacy-policy", label: "Privacy policy" },
  ],
};
export default function Footer() {
  return (
    <footer className="ft-footer">
      <div className="container">
        <div className="ft-footer-grid">
          <div>
            <Link href="/" className="ft-brand">
              <Image
                src="/assets/app-logo.webp"
                alt=""
                width={48}
                height={48}
              />
              <span>
                future times<small>EVENTS</small>
              </span>
            </Link>
            <p>
              Good people. Great experiences.
              <br />
              Your next memory, made in Zimbabwe.
            </p>
          </div>
          {Object.entries(groups).map(([title, links]) => (
            <div key={title}>
              <h3>{title}</h3>
              {links.map((link) => (
                <Link href={link.href} key={link.href}>
                  {link.label}
                </Link>
              ))}
            </div>
          ))}
        </div>
        <div className="ft-footer-bottom">
          <span>© {new Date().getFullYear()} Future Times Events</span>
          <span>Discover. Connect. Experience.</span>
        </div>
      </div>
    </footer>
  );
}
