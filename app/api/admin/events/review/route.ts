import { NextResponse } from "next/server";
import { z } from "zod";
import { publicationIssue } from "@/lib/event-review-validation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";

const schema = z
  .object({
    eventId: z.string().uuid(),
    action: z.enum(["approve_publish", "request_changes", "reject"]),
    reason: z.string().trim().max(2000).optional(),
  })
  .superRefine((value, context) => {
    if (value.action !== "approve_publish" && !value.reason)
      context.addIssue({
        code: "custom",
        path: ["reason"],
        message: "A reason is required.",
      });
  });

export async function POST(request: Request) {
  try {
    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success)
      return NextResponse.json(
        { error: "Invalid review action." },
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
            "Review actions are temporarily unavailable. Please contact the Future Times team.",
        },
        { status: 503 },
      );
    const admin = getSupabaseAdminClient();
    const { data: profile } = await admin
      .from("profiles")
      .select("role,account_status")
      .eq("id", user.id)
      .maybeSingle();
    if (
      !profile ||
      profile.account_status !== "active" ||
      profile.role !== "super_admin"
    ) {
      return NextResponse.json(
        { error: "Super-admin access required." },
        { status: 403 },
      );
    }
    const { data: existing } = await admin
      .from("events")
      .select("id,status,capacity,starts_at,updated_at")
      .eq("id", parsed.data.eventId)
      .maybeSingle();
    if (!existing || existing.status !== "pending_review")
      return NextResponse.json(
        { error: "Pending event not found." },
        { status: 409 },
      );
    if (parsed.data.action === "approve_publish") {
      const { data: inventory, error: inventoryError } = await admin
        .from("ticket_types")
        .select("price,quantity_total,quantity_available,is_active")
        .eq("event_id", existing.id);
      if (inventoryError)
        return NextResponse.json(
          { error: "Ticket inventory could not be verified." },
          { status: 503 },
        );
      const issue = publicationIssue(existing, inventory ?? []);
      if (issue) return NextResponse.json({ error: issue }, { status: 422 });
    }
    const status =
      parsed.data.action === "approve_publish"
        ? "published"
        : parsed.data.action === "request_changes"
          ? "changes_requested"
          : "rejected";
    const now = new Date().toISOString();
    const { data: event, error } = await admin
      .from("events")
      .update({
        status,
        reviewed_by: user.id,
        reviewed_at: now,
        review_notes: parsed.data.reason ?? null,
        published_at: status === "published" ? now : null,
      })
      .eq("id", existing.id)
      .eq("status", "pending_review")
      .eq("updated_at", existing.updated_at)
      .select("id,status")
      .single();
    if (error || !event)
      return NextResponse.json(
        {
          error:
            "The event changed or the decision could not be saved. Refresh and try again.",
        },
        { status: 409 },
      );
    await admin.from("audit_logs").insert({
      actor_id: user.id,
      action: `event_${parsed.data.action}`,
      entity_type: "event",
      entity_id: event.id,
      before_state: { status: existing.status },
      after_state: { status, reason: parsed.data.reason ?? null },
    });
    return NextResponse.json({ event });
  } catch {
    return NextResponse.json(
      { error: "We couldn’t save this review decision. Please retry." },
      { status: 500 },
    );
  }
}
