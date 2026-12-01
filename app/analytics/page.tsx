import { redirect } from "next/navigation";

// The organiser workspace owns authenticated live analytics.
export default function AnalyticsPage() {
  redirect("/dashboard");
}
