import { z } from "zod";
export const EVENT_CATEGORIES = [
  "Music",
  "Sports",
  "Community",
  "Festival",
  "Expo",
  "Arts",
  "Nightlife",
  "Business",
] as const;
const numeric = (minimum: number, maximum: number, integer = false) =>
  z
    .union([z.number(), z.string().trim().min(1, "Enter a value.")])
    .transform(Number)
    .pipe(
      integer
        ? z.number().int().min(minimum).max(maximum)
        : z.number().min(minimum).max(maximum),
    );
export const eventDraftSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(3, "Give your event a name of at least 3 characters.")
      .max(200),
    category: z.enum(EVENT_CATEGORIES),
    date: z.iso.date(),
    time: z
      .string()
      .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Choose a valid start time."),
    venue: z.string().trim().min(2, "Add the event venue.").max(200),
    city: z.string().trim().min(2, "Add the event city.").max(100),
    price: numeric(0, 100000).refine(
      (value) => Math.abs(value * 100 - Math.round(value * 100)) < 0.000001,
      "Use up to two decimal places for the ticket price.",
    ),
    capacity: numeric(1, 1000000, true),
    description: z
      .string()
      .trim()
      .min(10, "Add a description of at least 10 characters.")
      .max(10000),
  })
  .superRefine((value, ctx) => {
    if (Date.parse(`${value.date}T${value.time}:00+02:00`) <= Date.now())
      ctx.addIssue({
        code: "custom",
        path: ["date"],
        message: "Choose a start date and time in the future (CAT).",
      });
  });
export function eventDraftError(error: unknown) {
  const code =
    typeof error === "object" && error !== null && "code" in error
      ? String(error.code)
      : "";
  if (code === "42501")
    return "Your account doesn’t have permission to save this event. Refresh your session or contact an administrator.";
  if (code === "23505")
    return "This draft was already saved or its event link is in use. Check My events before trying again.";
  if (code === "23503")
    return "Your organiser profile could not be linked. Refresh your session and try again.";
  return "We couldn’t save your event. Your details are still here—please try again.";
}
