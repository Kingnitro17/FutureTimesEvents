import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { queueEventReviewNotifications } from "@/lib/events/review";
import { publicationIssue } from "@/lib/event-review-validation";
const schema = z.object({
  eventId: z.string().uuid(),
  organizerNotes: z.string().trim().max(2000).optional(),
});
export async function POST(request: Request) {
  try {
    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success)
      return NextResponse.json(
        { error: "Invalid submission." },
        { status: 400 },
      );
    const server = await createSupabaseServerClient();
    const {
      data: { user },
    } = await server.auth.getUser();
    if (!user)
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 },
      );
    if (!process.env.SUPABASE_SERVICE_ROLE_KEY)
      return NextResponse.json(
        {
          error:
            "Event review is temporarily unavailable. Your draft is safe; please contact the Future Times team.",
        },
        { status: 503 },
      );
    const admin = getSupabaseAdminClient();
    const { data: profile, error: profileError } = await admin
      .from("profiles")
      .select("role,account_status")
      .eq("id", user.id)
      .maybeSingle();
    if (profileError) throw profileError;
    if (
      !profile ||
      profile.account_status !== "active" ||
      !["event_manager", "admin", "super_admin"].includes(profile.role)
    )
      return NextResponse.json(
        { error: "Organiser access required." },
        { status: 403 },
      );
    const { data: existing, error: loadError } = await admin
      .from("events")
      .select(
        "id,organizer_id,status,title,organizer_name,date,time,venue,venue_name,city,capacity,updated_at,price,starts_at,published_at",
      )
      .eq("id", parsed.data.eventId)
      .maybeSingle();
    if (loadError) throw loadError;
    if (
      !existing ||
      (existing.organizer_id !== user.id &&
        !["admin", "super_admin"].includes(profile.role))
    )
      return NextResponse.json({ error: "Event not found." }, { status: 404 });
    if (!["draft", "changes_requested"].includes(existing.status))
      return NextResponse.json(
        { error: "This event cannot be submitted from its current status." },
        { status: 409 },
      );
    if (
      !existing.capacity ||
      existing.capacity < 1 ||
      !Number.isInteger(existing.capacity) ||
      !Number.isFinite(Number(existing.price)) ||
      Number(existing.price) < 0
    )
      return NextResponse.json(
        {
          error:
            "Save a valid ticket price and guest capacity before submitting.",
        },
        { status: 422 },
      );
    const { data: types, error: typeError } = await admin
      .from("ticket_types")
      .select("id,price,quantity_total,quantity_available,is_active")
      .eq("event_id", existing.id);
    if (typeError) throw typeError;
    let inventory = types ?? [];
    // Insert once with a stable identifier. Retrying must never reset sold or reserved stock.
    if (!inventory.length && !existing.published_at) {
      const { error: saveError } = await admin.from("ticket_types").upsert(
        {
          id: existing.id,
          event_id: existing.id,
          name: "General admission",
          price: Number(existing.price),
          quantity_total: existing.capacity,
          quantity_available: existing.capacity,
          claim_limit_per_contact: 1,
          is_active: true,
          is_visible: true,
        },
        { onConflict: "id", ignoreDuplicates: true },
      );
      if (saveError) throw saveError;
      const { data: configured, error: reloadError } = await admin
        .from("ticket_types")
        .select("id,price,quantity_total,quantity_available,is_active")
        .eq("event_id", existing.id);
      if (reloadError) throw reloadError;
      inventory = configured ?? [];
    }
    if (
      inventory.length === 1 &&
      inventory[0].id === existing.id &&
      (Number(inventory[0].price) !== Number(existing.price) ||
        inventory[0].quantity_total !== existing.capacity)
    )
      return NextResponse.json(
        {
          error:
            "Your ticket inventory is already configured. Ask the Future Times team to update its price or capacity before resubmitting.",
        },
        { status: 422 },
      );
    const issue = publicationIssue(existing, inventory);
    if (issue) return NextResponse.json({ error: issue }, { status: 422 });
    const now = new Date().toISOString();
    const { data: event, error } = await admin
      .from("events")
      .update({
        status: "pending_review",
        submitted_at: now,
        organizer_notes: parsed.data.organizerNotes ?? null,
        review_notes: null,
      })
      .eq("id", existing.id)
      .eq("status", existing.status)
      .eq("updated_at", existing.updated_at)
      .select(
        "id,title,organizer_name,date,time,venue,venue_name,city,capacity,updated_at,submitted_at",
      )
      .maybeSingle();
    if (error) throw error;
    if (!event)
      return NextResponse.json(
        {
          error:
            "This event changed while you were submitting. Refresh and try again.",
        },
        { status: 409 },
      );
    let notificationError: string | null = null;
    try {
      notificationError = await queueEventReviewNotifications({
        eventId: event.id,
        action:
          existing.status === "changes_requested" ? "resubmitted" : "submitted",
        event,
      });
    } catch {
      notificationError = "Notification queue unavailable";
    }
    await admin.from("audit_logs").insert({
      actor_id: user.id,
      action: "event_submitted",
      entity_type: "event",
      entity_id: event.id,
      before_state: { status: existing.status },
      after_state: {
        status: "pending_review",
        notification_error: notificationError,
      },
    });
    return NextResponse.json({ event, notificationQueued: !notificationError });
  } catch {
    return NextResponse.json(
      {
        error:
          "We couldn’t submit this event. Your draft is safe; please retry.",
      },
      { status: 500 },
    );
  }
}
