"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Cookie, Shield, ChevronRight, Check } from "lucide-react";
import Link from "next/link";

const COOKIE_CONSENT_KEY = "fte_cookie_consent";

interface CookiePreferences {
  necessary: boolean;
  analytics: boolean;
  marketing: boolean;
  accepted: boolean;
  timestamp: string;
}

export default function CookieConsent() {
  const [isVisible, setIsVisible] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [preferences, setPreferences] = useState<CookiePreferences>({
    necessary: true,
    analytics: false,
    marketing: false,
    accepted: false,
    timestamp: "",
  });

  useEffect(() => {
    const timer = window.setTimeout(() => {
      // Check if user has already given consent
      let stored: string | null = null;
      try {
        stored = localStorage.getItem(COOKIE_CONSENT_KEY);
      } catch {
        /* Preferences can still be used for this visit. */
      }
      if (!stored) {
        setIsVisible(true);
      } else {
        try {
          setPreferences(JSON.parse(stored) as CookiePreferences);
        } catch {
          try {
            localStorage.removeItem(COOKIE_CONSENT_KEY);
          } catch {
            /* Storage may be blocked. */
          }
          setIsVisible(true);
        }
      }
    }, 0);

    return () => window.clearTimeout(timer);
  }, []);

  const saveConsent = (prefs: CookiePreferences) => {
    const consent = {
      ...prefs,
      accepted: true,
      timestamp: new Date().toISOString(),
    };
    try {
      localStorage.setItem(COOKIE_CONSENT_KEY, JSON.stringify(consent));
    } catch {
      /* Keep this visit usable when persistence is unavailable. */
    }
    setPreferences(consent);
    setIsVisible(false);

    // Apply consent settings
    if (consent.analytics) {
      // Enable analytics cookies
      document.cookie =
        "fte_analytics=enabled; path=/; max-age=31536000; SameSite=Lax";
    }
    if (consent.marketing) {
      // Enable marketing cookies
      document.cookie =
        "fte_marketing=enabled; path=/; max-age=31536000; SameSite=Lax";
    }
  };

  const acceptAll = () => {
    saveConsent({
      necessary: true,
      analytics: true,
      marketing: true,
      accepted: true,
      timestamp: "",
    });
  };

  const acceptSelected = () => {
    saveConsent(preferences);
  };

  const rejectAll = () => {
    saveConsent({
      necessary: true,
      analytics: false,
      marketing: false,
      accepted: true,
      timestamp: "",
    });
  };

  if (!isVisible) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ y: 100, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 100, opacity: 0 }}
        transition={{ type: "spring", damping: 25, stiffness: 300 }}
        className="fixed bottom-0 left-0 right-0 z-[9999]"
        style={{
          padding: "clamp(1rem, 4vw, 2rem)",
          paddingBottom: "max(1rem, env(safe-area-inset-bottom))",
          boxSizing: "border-box",
        }}
      >
        <div className="max-w-2xl" style={{ marginInline: "auto" }}>
          {!showDetails ? (
            <div
              className="rounded-[var(--r-3xl)] shadow-[var(--shadow-card)] relative overflow-hidden"
              style={{
                background: "var(--bg-card)",
                border: "1px solid var(--border)",
                backdropFilter: "blur(20px)",
                padding: "clamp(1.25rem, 4vw, 2rem)",
                boxSizing: "border-box",
                maxHeight: "min(80vh, 42rem)",
                overflowY: "auto",
              }}
            >
              {/* Gradient glow effect */}
              <div
                className="absolute -top-20 -right-20 w-40 h-40 rounded-full opacity-20 blur-3xl pointer-events-none"
                style={{ background: "var(--accent)" }}
              />

              <div className="flex flex-col gap-5 relative">
                {/* Lock Icon */}
                <div className="flex items-start gap-4">
                  <div
                    className="flex-shrink-0 w-12 h-12 sm:w-14 sm:h-14 rounded-2xl flex items-center justify-center"
                    style={{
                      background: "var(--grad-primary)",
                      boxShadow: "var(--shadow-sm)",
                    }}
                  >
                    <Cookie size={25} className="text-white" />
                  </div>

                  <div
                    className="flex flex-1 min-w-0 flex-col"
                    style={{ gap: "var(--sp-2)" }}
                  >
                    {/* Gradient Title */}
                    <h3
                      className="font-display font-black tracking-tight"
                      style={{
                        color: "var(--text)",
                        fontSize: "clamp(1.15rem, 3vw, 1.5rem)",
                      }}
                    >
                      We value your privacy
                    </h3>
                    <p
                      className="text-sm leading-relaxed"
                      style={{ color: "var(--text)" }}
                    >
                      Future Times Events uses cookies to keep you signed in,
                      remember your preferences, and improve your experience.
                      See our{" "}
                      <Link
                        href="/privacy-policy"
                        className="font-medium hover:underline transition-all"
                        style={{
                          color: "var(--accent)",
                          textShadow: "0 0 20px rgba(114, 34, 227, 0.3)",
                        }}
                      >
                        Privacy Policy
                      </Link>
                      .
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
                  <button
                    onClick={() => setShowDetails(true)}
                    className="btn btn-md btn-ghost flex-1 md:flex-none"
                    style={{
                      color: "var(--text-muted)",
                    }}
                  >
                    Customize
                  </button>
                  <button
                    onClick={rejectAll}
                    className="btn btn-md btn-outline flex-1 md:flex-none"
                    style={{
                      color: "var(--text-muted)",
                    }}
                  >
                    Essential Only
                  </button>
                  <button
                    onClick={acceptAll}
                    className="btn btn-md btn-grad flex-1 md:flex-none text-white"
                  >
                    <Check size={20} strokeWidth={3} />
                    Accept All
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div
              className="rounded-[var(--r-3xl)] bg-[var(--bg-card)] border border-[var(--border)] shadow-[var(--shadow-card)] flex flex-col"
              style={{
                padding: "clamp(1.25rem, 4vw, 2rem)",
                gap: "var(--sp-4)",
                boxSizing: "border-box",
                maxHeight: "min(80vh, 42rem)",
                overflowY: "auto",
              }}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Shield size={24} style={{ color: "var(--accent)" }} />
                  <h3
                    className="font-bold text-lg"
                    style={{ color: "var(--text)" }}
                  >
                    Cookie Preferences
                  </h3>
                </div>
                <button
                  onClick={() => setShowDetails(false)}
                  className="w-8 h-8 rounded-full flex items-center justify-center transition-colors"
                  style={{
                    background: "var(--bg-secondary)",
                    color: "var(--text-muted)",
                  }}
                >
                  <X size={16} />
                </button>
              </div>

              <div className="flex flex-col" style={{ gap: "var(--sp-2)" }}>
                {/* Necessary - Always on */}
                <div
                  className="flex items-center justify-between gap-4 rounded-xl"
                  style={{
                    background: "var(--bg-secondary)",
                    padding: "var(--sp-3)",
                  }}
                >
                  <div
                    className="flex min-w-0 flex-col"
                    style={{ gap: "var(--sp-1)" }}
                  >
                    <h4
                      className="font-semibold text-sm mb-0.5"
                      style={{ color: "var(--text)" }}
                    >
                      Necessary
                    </h4>
                    <p
                      className="text-xs"
                      style={{ color: "var(--text-muted)" }}
                    >
                      Essential for the website to function properly
                    </p>
                  </div>
                  <div className="w-11 h-6 rounded-full bg-green-500 flex items-center px-0.5">
                    <div className="w-5 h-5 rounded-full bg-white shadow-sm translate-x-5" />
                  </div>
                </div>

                {/* Analytics */}
                <div
                  className="flex items-center justify-between gap-4 rounded-xl"
                  style={{
                    background: "var(--bg-secondary)",
                    padding: "var(--sp-3)",
                  }}
                >
                  <div
                    className="flex min-w-0 flex-col"
                    style={{ gap: "var(--sp-1)" }}
                  >
                    <h4
                      className="font-semibold text-sm mb-0.5"
                      style={{ color: "var(--text)" }}
                    >
                      Analytics
                    </h4>
                    <p
                      className="text-xs"
                      style={{ color: "var(--text-muted)" }}
                    >
                      Helps us understand how visitors interact with our website
                    </p>
                  </div>
                  <button
                    onClick={() =>
                      setPreferences((p) => ({ ...p, analytics: !p.analytics }))
                    }
                    className="w-11 h-6 rounded-full p-0.5 transition-colors"
                    style={{
                      background: preferences.analytics
                        ? "var(--accent)"
                        : "var(--bg-tertiary)",
                      padding: "2px",
                    }}
                    role="switch"
                    aria-checked={preferences.analytics}
                    aria-label="Analytics cookies"
                  >
                    <div
                      className="w-5 h-5 rounded-full bg-white shadow-sm transition-transform"
                      style={{
                        transform: preferences.analytics
                          ? "translateX(20px)"
                          : "translateX(0)",
                      }}
                    />
                  </button>
                </div>

                {/* Marketing */}
                <div
                  className="flex items-center justify-between gap-4 rounded-xl"
                  style={{
                    background: "var(--bg-secondary)",
                    padding: "var(--sp-3)",
                  }}
                >
                  <div
                    className="flex min-w-0 flex-col"
                    style={{ gap: "var(--sp-1)" }}
                  >
                    <h4
                      className="font-semibold text-sm mb-0.5"
                      style={{ color: "var(--text)" }}
                    >
                      Marketing
                    </h4>
                    <p
                      className="text-xs"
                      style={{ color: "var(--text-muted)" }}
                    >
                      Used to deliver personalized advertisements
                    </p>
                  </div>
                  <button
                    onClick={() =>
                      setPreferences((p) => ({ ...p, marketing: !p.marketing }))
                    }
                    className="w-11 h-6 rounded-full p-0.5 transition-colors"
                    style={{
                      background: preferences.marketing
                        ? "var(--accent)"
                        : "var(--bg-tertiary)",
                      padding: "2px",
                    }}
                    role="switch"
                    aria-checked={preferences.marketing}
                    aria-label="Marketing cookies"
                  >
                    <div
                      className="w-5 h-5 rounded-full bg-white shadow-sm transition-transform"
                      style={{
                        transform: preferences.marketing
                          ? "translateX(20px)"
                          : "translateX(0)",
                      }}
                    />
                  </button>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <Link
                  href="/privacy-policy"
                  className="text-sm font-medium flex items-center gap-1 hover:gap-2 transition-all"
                  style={{ color: "var(--accent)" }}
                >
                  Privacy Policy <ChevronRight size={14} />
                </Link>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => setShowDetails(false)}
                    className="btn btn-sm btn-ghost"
                  >
                    Back
                  </button>
                  <button
                    onClick={acceptSelected}
                    className="btn btn-sm btn-grad text-white"
                  >
                    Save Preferences
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
