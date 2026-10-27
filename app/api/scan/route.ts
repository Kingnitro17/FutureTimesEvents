import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { cleanQrPayload } from "@/lib/companion";
const input = z.object({
  qrToken: z.string().trim().min(8).max(4096),
  eventId: z.string().uuid(),
  gate: z.string().trim().max(50).optional().nullable(),
});
const output = z.object({
  result: z.enum([
    "valid_checked_in",
    "already_checked_in",
    "not_found",
    "wrong_event",
    "cancelled",
    "revoked",
    "event_not_open",
    "invalid_token",
    "invalid_status",
    "unauthorized",
    "error",
  ]),
  ticket_number: z.string().optional().nullable(),
  attendee_name: z.string().optional().nullable(),
  checked_in_at: z.string().optional().nullable(),
  gate: z.string().optional().nullable(),
  scan_id: z.string().optional().nullable(),
});
const rates = new Map<string, { count: number; until: number }>();
export async function POST(request: Request) {
  try {
    const server = await createSupabaseServerClient();
    const {
      data: { user },
      error: authError,
    } = await server.auth.getUser();
    if (authError || !user)
      return NextResponse.json(
        { error: "Sign in to use check-in." },
        { status: 401 },
      );
    const now = Date.now();
    if (rates.size > 1000)
      for (const [id, rate] of rates) if (rate.until < now) rates.delete(id);
    let rate = rates.get(user.id);
    if (!rate || rate.until < now) {
      rate = { count: 0, until: now + 60000 };
      rates.set(user.id, rate);
    }
    if (++rate.count > 120)
      return NextResponse.json(
        { error: "Too many scan attempts. Pause briefly and retry." },
        { status: 429 },
      );
    const parsed = input.safeParse(await request.json().catch(() => null));
    if (!parsed.success)
      return NextResponse.json(
        { error: "Scan a complete ticket QR and select an event." },
        { status: 422 },
      );
    let payload: string;
    try {
      payload = cleanQrPayload(parsed.data.qrToken);
    } catch {
      return NextResponse.json(
        { error: "Use the ticket QR code, rather than its reference number." },
        { status: 422 },
      );
    }
    const { data, error } = await server.rpc("scan_web_ticket", {
      p_qr_payload: payload,
      p_event_id: parsed.data.eventId,
      p_gate: parsed.data.gate ?? null,
    });
    if (error)
      return NextResponse.json(
        {
          error:
            "Ticket verification is unavailable. Please retry; a ticket can only be admitted once.",
        },
        { status: 503 },
      );
    const result = output.safeParse(data);
    if (!result.success)
      return NextResponse.json(
        { error: "The check-in response was incomplete. Please retry." },
        { status: 503 },
      );
    const value = result.data;
    if (value.result === "unauthorized")
      return NextResponse.json(
        { error: "Your active staff account is not assigned to this event." },
        { status: 403 },
      );
    if (value.result === "error")
      return NextResponse.json(
        { error: "Verification failed. Please retry." },
        { status: 503 },
      );
    return NextResponse.json({
      result: value.result,
      ticketNumber: value.ticket_number ?? undefined,
      attendeeName: value.attendee_name ?? undefined,
      checkedInAt: value.checked_in_at ?? undefined,
      gate: value.gate ?? undefined,
      scanId: value.scan_id ?? undefined,
    });
  } catch {
    return NextResponse.json(
      { error: "We couldn’t reach ticket verification. Please retry." },
      { status: 503 },
    );
  }
}
export function GET() {
  return NextResponse.json({ error: "Method not allowed." }, { status: 405 });
}
