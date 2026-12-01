import type { Metadata } from "next";
import LiveServiceCatalogue from "@/components/hire/LiveServiceCatalogue";
export const metadata: Metadata = {
  title: "Equipment Hire & Event Services",
  description:
    "Explore Future Times Events mascots, cabanas, stage hire, photography and videography, paintball target shooting and premium sound hire in Zimbabwe.",
};
export default function Page() {
  return <LiveServiceCatalogue />;
}
