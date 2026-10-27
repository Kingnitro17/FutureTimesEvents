"use client";
import CityOptions from "@/components/onboarding/CityOptions";
import { useState } from "react";
import { UserRound, LockKeyhole, Bell, Moon } from "lucide-react";
import Link from "next/link";
import toast from "react-hot-toast";
import { useAuth } from "@/lib/auth-context";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
export default function SettingsPage() {
  const { user, isLoading, retryProfile } = useAuth();
  const [draft, setDraft] = useState<{
    userId: string;
    name?: string;
    bio?: string;
    location?: string;
  }>({ userId: "" });
  const [saving, setSaving] = useState(false);
  const [dark, setDark] = useState(
    () =>
      typeof document !== "undefined" &&
      document.documentElement.classList.contains("dark"),
  );
  const current = draft.userId === user?.id ? draft : undefined;
  const name = current?.name ?? user?.name ?? "",
    bio = current?.bio ?? user?.bio ?? "",
    location = current?.location ?? user?.location ?? "";
  function update(field: "name" | "bio" | "location", value: string) {
    setDraft((previous) => ({
      ...previous,
      userId: user?.id ?? "",
      [field]: value,
    }));
  }
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!user || saving) return;
    if (!name.trim()) {
      toast.error("Please enter a display name.");
      return;
    }
    setSaving(true);
    try {
      const { error } = await getSupabaseBrowserClient()
        .from("profiles")
        .update({
          display_name: name.trim(),
          initials: name.trim().slice(0, 2).toUpperCase(),
          bio: bio.trim(),
          location: location.trim(),
          updated_at: new Date().toISOString(),
        })
        .eq("id", user.id);
      if (error) throw error;
      await retryProfile();
      toast.success("Profile updated.");
    } catch {
      toast.error("Could not save your profile. Please try again.");
    } finally {
      setSaving(false);
    }
  }
  if (isLoading)
    return (
      <div className="page-offset container py-8" role="status">
        Loading settings…
      </div>
    );
  if (!user)
    return (
      <div className="page-offset container py-8">
        <h1>Make yourself at home.</h1>
        <Link href="/login?next=/settings" className="btn btn-primary mt-6">
          Sign in
        </Link>
      </div>
    );
  return (
    <div className="page-offset min-h-screen pb-nav">
      <div className="container max-w-5xl py-8">
        <span className="ft-eyebrow">YOUR ACCOUNT, YOUR WAY</span>
        <h1 className="mt-2">Settings</h1>
        <Link href="/welcome?next=/settings" className="btn btn-outline mt-4">
          Discovery interests & preferred city
        </Link>
        <p className="text-[var(--text-muted)] mt-3 mb-8">
          Manage the profile you use across Future Times.
        </p>
        <div className="grid lg:grid-cols-[1.4fr_1fr] gap-6 items-start">
          <form className="card p-6 sm:p-8 ft-form" onSubmit={save}>
            <h2 className="type-h3 flex gap-2 items-center">
              <UserRound size={20} />
              Profile details
            </h2>
            <Link href="/profile" className="ft-text-link">
              Change profile photo
            </Link>
            <label>
              Display name
              <input
                className="input"
                required
                maxLength={100}
                value={name}
                onChange={(e) => update("name", e.target.value)}
                autoComplete="name"
              />
            </label>
            <label>
              Email address
              <input
                className="input"
                type="email"
                value={user.email}
                readOnly
              />
              <small className="text-[var(--text-muted)] font-normal">
                Your sign-in email for the website and app.
              </small>
            </label>
            <label>
              Location
              <CityOptions id="profile-city-options" />
              <input
                className="input"
                maxLength={150}
                list="profile-city-options"
                value={location}
                onChange={(e) => update("location", e.target.value)}
                placeholder="Harare, Zimbabwe"
              />
            </label>
            <label>
              About you
              <textarea
                className="input"
                rows={3}
                maxLength={500}
                value={bio}
                onChange={(e) => update("bio", e.target.value)}
                placeholder="A little about you"
              />
            </label>
            <button className="btn btn-primary" disabled={saving}>
              {saving ? "Saving…" : "Save changes"}
            </button>
          </form>
          <div className="space-y-6">
            <section className="card p-6 space-y-4">
              <h2 className="type-h3 flex gap-2 items-center">
                <LockKeyhole size={20} />
                Password & security
              </h2>
              <p className="text-sm text-[var(--text-muted)] leading-relaxed">
                Reset your password securely by email. Your new password works
                on both the app and website.
              </p>
              <Link href="/forgot-password" className="btn btn-outline">
                Reset password
              </Link>
            </section>
            <section className="card p-6 space-y-4">
              <h2 className="type-h3 flex gap-2 items-center">
                <Bell size={20} />
                Stay in the loop
              </h2>
              <p className="text-sm text-[var(--text-muted)]">
                Tickets and event updates, all in one place.
              </p>
              <Link href="/notifications" className="btn btn-outline">
                Open notifications
              </Link>
            </section>
            <section className="card p-6 space-y-4">
              <h2 className="type-h3 flex gap-2 items-center">
                <Moon size={20} />
                Appearance
              </h2>
              <button
                className="btn btn-outline"
                role="switch"
                aria-checked={dark}
                onClick={() => {
                  const next = !dark;
                  setDark(next);
                  document.documentElement.classList.toggle("dark", next);
                  localStorage.setItem("ed-theme", next ? "dark" : "light");
                }}
              >
                Dark mode {dark ? "on" : "off"}
              </button>
              <p className="text-xs text-[var(--text-muted)]">
                Applies to this browser.
              </p>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
