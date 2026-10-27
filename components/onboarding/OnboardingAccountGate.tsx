"use client";
import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { useDiscoveryLocation } from "@/components/home/DiscoveryLocation";
import {
  ONBOARDING_PENDING_KEY,
  welcomeDestination,
} from "@/lib/discovery-preferences";
export default function OnboardingAccountGate() {
  const { user, isLoading } = useAuth(),
    { ready, completed } = useDiscoveryLocation(),
    path = usePathname(),
    router = useRouter();
  useEffect(() => {
    if (!user || isLoading || !ready || (path !== "/profile" && path !== "/"))
      return;
    try {
      const pending = localStorage.getItem(ONBOARDING_PENDING_KEY);
      if (pending === null) return;
      const next = welcomeDestination(pending);
      if (completed) {
        localStorage.removeItem(ONBOARDING_PENDING_KEY);
        if (path !== next) router.replace(next);
      } else router.replace("/welcome?next=" + encodeURIComponent(next));
    } catch {
      /* A welcome link remains available when browser storage is blocked. */
    }
  }, [user, isLoading, ready, completed, path, router]);
  return null;
}
