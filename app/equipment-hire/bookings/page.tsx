import type { Metadata } from "next";
import HireBookings from "@/components/hire/HireBookings";
export const metadata: Metadata = {
  title: "My Hire Bookings",
  robots: { index: false, follow: false },
};
export default function Page() {
  return <HireBookings />;
}
