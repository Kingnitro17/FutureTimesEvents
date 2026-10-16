"use client";
import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import type { DbNotification, Notification } from "@/types";

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);
  if (mins < 60) return mins < 1 ? "Just now" : `${mins}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days < 7) return `${days}d ago`;
  return new Date(dateStr).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

function mapDbNotif(row: DbNotification): Notification {
  return {
    id: row.id,
    type: row.type,
    title: row.title,
    message: row.message,
    time: timeAgo(row.created_at),
    read: row.read,
    eventId: row.event_id,
  };
}

export function useNotifications(userId: string | undefined) {
  const [notifs, setNotifs] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchNotifs = useCallback(async () => {
    if (!userId) {
      setNotifs([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);

    const { data, error: err } = await supabase
      .from("notifications")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });

    if (err) {
      setError(err.message);
      setNotifs([]);
    } else {
      setNotifs((data as DbNotification[]).map(mapDbNotif));
    }
    setLoading(false);
  }, [userId]);

  // Initial fetch
  useEffect(() => {
    const timer = window.setTimeout(() => void fetchNotifs(), 0);
    return () => window.clearTimeout(timer);
  }, [fetchNotifs]);

  // ── Realtime subscription — new notifications arrive instantly ──
  useEffect(() => {
    if (!userId) return;

    const channel = supabase
      .channel(`notifications:${userId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${userId}`,
        },
        () => {
          void fetchNotifs();
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, fetchNotifs]);

  const markRead = async (id: string) => {
    if (!userId) return;
    try {
      const { error } = await supabase
        .from("notifications")
        .update({ read: true })
        .eq("id", id)
        .eq("user_id", userId);
      if (error) throw error;
      setError(null);
      setNotifs((prev) =>
        prev.map((n) => (n.id === id ? { ...n, read: true } : n)),
      );
    } catch {
      setError("Could not mark this notification as read. Please try again.");
    }
  };
  const markAllRead = async () => {
    if (!userId) return;
    try {
      const { error } = await supabase
        .from("notifications")
        .update({ read: true })
        .eq("user_id", userId);
      if (error) throw error;
      setError(null);
      setNotifs((prev) => prev.map((n) => ({ ...n, read: true })));
    } catch {
      setError("Could not mark notifications as read. Please try again.");
    }
  };
  return {
    notifs,
    loading,
    error,
    markRead,
    markAllRead,
    refetch: fetchNotifs,
  };
}
