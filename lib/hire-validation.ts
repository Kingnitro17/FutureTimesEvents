import { z } from "zod";

export const serviceSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  description: z.string().nullable(),
  category: z.string(),
  image_url: z.string().nullable(),
  base_price: z.coerce.number().nonnegative(),
  currency: z.string(),
  unit: z.string(),
  deposit_percent: z.coerce.number().min(0).max(100),
  total_quantity: z.coerce.number().int().nonnegative(),
});
export type HireService = z.infer<typeof serviceSchema>;
export const availabilitySchema = z.object({
  total: z.number().int(),
  booked: z.number().int(),
  available: z.number().int(),
});
export const hireDatesSchema = z
  .object({
    start: z.string().datetime({ offset: true }),
    end: z.string().datetime({ offset: true }),
  })
  .refine(
    (value) => Date.parse(value.end) > Date.parse(value.start),
    "End time must be after start time.",
  )
  .refine(
    (value) => Date.parse(value.start) > Date.now(),
    "Choose a start time in the future.",
  );
export const bookingRequestSchema = z
  .object({
    serviceId: z.string().uuid(),
    eventId: z.string().uuid("Choose one of your events."),
    quantity: z.number().int().min(1).max(10000),
    notes: z.string().trim().max(2000),
    start: z.string(),
    end: z.string(),
  })
  .superRefine((value, ctx) => {
    const dates = hireDatesSchema.safeParse(value);
    if (!dates.success)
      dates.error.issues.forEach((issue) =>
        ctx.addIssue({
          code: "custom",
          message: issue.message,
          path: issue.path,
        }),
      );
  });
export const bookingSchema = z.object({
  id: z.string().uuid(),
  service_id: z.string().uuid(),
  quantity: z.number(),
  start_time: z.string(),
  end_time: z.string(),
  total_price: z.coerce.number(),
  deposit_amount: z.coerce.number(),
  currency: z.string(),
  status: z.string(),
  rejection_reason: z.string().nullable(),
  service: z.object({ name: z.string() }).nullable(),
  event: z.object({ title: z.string() }).nullable(),
});
export type HireBooking = z.infer<typeof bookingSchema>;
