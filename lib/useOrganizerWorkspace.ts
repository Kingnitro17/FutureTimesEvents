"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { z } from "zod";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import type {
  WorkspaceEvent,
  WorkspaceTicket,
} from "@/lib/organizer-workspace";
const eventSchema = z.object({
  category_label: z.string(),
  price: z.union([z.number(), z.string()]).nullable(),
  review_notes: z.string().nullable(),
  id: z.string().uuid(),
  title: z.string(),
  slug: z.string().nullable(),
  status: z.string(),
  date: z.string().nullable(),
  time: z.string().nullable(),
  venue_name: z.string().nullable(),
  venue: z.string().nullable(),
  city: z.string().nullable(),
  image_url: z.string().nullable(),
  capacity: z.number().nullable(),
  description: z.string().nullable(),
  organizer_notes: z.string().nullable(),
});
const ticketSchema = z.object({
  id: z.string().uuid(),
  event_id: z.string().uuid(),
  status: z.string(),
  issued_at: z.string(),
});
interface State {
  userId: string;
  events: WorkspaceEvent[];
  tickets: WorkspaceTicket[];
  loading: boolean;
  error: string;
  ticketError: string;
}
const empty: State = {
  userId: "",
  events: [],
  tickets: [],
  loading: false,
  error: "",
  ticketError: "",
};
export function useOrganizerWorkspace(userId?: string) {
  const [state, setState] = useState<State>(empty);
  const controller = useRef<AbortController | null>(null);
  const refetch = useCallback(async () => {
    controller.current?.abort();
    const request = new AbortController();
    controller.current = request;
    if (!userId) {
      setState(empty);
      return;
    }
    setState((previous) => ({
      ...previous,
      userId,
      events: previous.userId === userId ? previous.events : [],
      tickets: [],
      loading: true,
      error: "",
      ticketError: "",
    }));
    const client = getSupabaseBrowserClient();
    try {
      const rows: WorkspaceEvent[] = [];
      for (let from = 0; ; from += 500) {
        const result = await client
          .from("events")
          .select(
            "id,title,slug,status,date,time,venue_name,venue,city,image_url,capacity,description,organizer_notes,category_label,price,review_notes",
          )
          .eq("organizer_id", userId)
          .order("created_at", { ascending: false })
          .order("id")
          .range(from, from + 499)
          .abortSignal(request.signal);
        if (result.error) throw result.error;
        const page = z.array(eventSchema).parse(result.data);
        rows.push(...page);
        if (page.length < 500) break;
      }
      const events = [...new Map(rows.map((row) => [row.id, row])).values()];
      const tickets: WorkspaceTicket[] = [];
      let ticketError = "";
      try {
        // Batch identifiers and paginate: counts must not silently stop at 1,000 rows.
        for (let offset = 0; offset < events.length; offset += 50) {
          const ids = events
            .slice(offset, offset + 50)
            .map((event) => event.id);
          for (let from = 0; ; from += 500) {
            const result = await client
              .from("tickets")
              .select("id,event_id,status,issued_at")
              .in("event_id", ids)
              .order("id")
              .range(from, from + 499)
              .abortSignal(request.signal);
            if (result.error) throw result.error;
            const page = z.array(ticketSchema).parse(result.data);
            tickets.push(...page);
            if (page.length < 500) break;
          }
        }
      } catch {
        ticketError =
          "Ticket activity could not be loaded. Refresh to try again.";
      }
      if (!request.signal.aborted)
        setState({
          userId,
          events,
          tickets: ticketError ? [] : tickets,
          loading: false,
          error: "",
          ticketError,
        });
    } catch {
      if (!request.signal.aborted)
        setState({
          ...empty,
          userId,
          error:
            "Your events could not be loaded. Please refresh and try again.",
        });
    }
  }, [userId]);
  useEffect(() => {
    const timer = window.setTimeout(() => void refetch(), 0);
    return () => {
      window.clearTimeout(timer);
      controller.current?.abort();
    };
  }, [refetch]);
  const visible =
    state.userId === (userId ?? "") ? state : { ...empty, loading: !!userId };
  return { ...visible, refetch };
}
