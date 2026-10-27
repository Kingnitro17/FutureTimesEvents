"use client";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useDiscoveryLocation } from "@/components/home/DiscoveryLocation";
import styles from "./onboarding.module.css";
export default function WelcomePrompt() {
  const { ready, completed, completeOnboarding, city, interests } =
    useDiscoveryLocation();
  if (!ready || completed) return null;
  return (
    <aside className={styles.prompt} aria-label="Welcome to Future Times">
      <div>
        <strong>A little more you. A lot more good times.</strong>
        <p>Choose your interests and location to make discovery your own.</p>
      </div>
      <div>
        <Link href="/welcome" className="btn btn-primary">
          Make it mine
          <ArrowRight size={16} />
        </Link>
        <button onClick={() => completeOnboarding(city, interests)}>
          Maybe later
        </button>
      </div>
    </aside>
  );
}
