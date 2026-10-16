import type { Metadata } from "next";
import HireCatalogue from "@/components/hire/HireCatalogue";
export const metadata: Metadata = {
  title: "Equipment Hire & Event Services",
  description:
    "Explore Future Times equipment and event services in Zimbabwe. Check availability and manage your event hire.",
};
export default function Page() {
  return <HireCatalogue />;
}
