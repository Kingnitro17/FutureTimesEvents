import { Suspense } from "react";
import type { Metadata } from "next";
import WelcomeFlow from "@/components/onboarding/WelcomeFlow";
export const metadata: Metadata = {
  title: "Welcome to Future Times",
  description:
    "Find your kind of good time. Choose your interests and explore events across Zimbabwe.",
  robots: { index: false, follow: true },
};
export default function WelcomePage() {
  return (
    <Suspense
      fallback={
        <div className="container py-12" role="status">
          Getting your welcome ready…
        </div>
      }
    >
      <WelcomeFlow />
    </Suspense>
  );
}
