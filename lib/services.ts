import { webServiceForPackage } from "@/lib/web-services";
import { z } from "zod";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import { serviceSchema } from "./hire-validation";
export * from "./hire-validation";

export async function listServices() {
  const { data, error } = await getSupabaseBrowserClient()
    .from("ft_services")
    .select(
      "id,name,description,category,image_url,base_price,currency,unit,deposit_percent,total_quantity",
    )
    .eq("is_active", true)
    .order("sort_order")
    .order("name");
  if (error)
    throw new Error(
      "The hire catalogue is unavailable right now. Please try again.",
    );
  return z
    .array(serviceSchema)
    .parse(data)
    .map((service) => ({
      ...service,
      image_url: service.image_url || webServiceForPackage(service)?.image || null,
    }));
}
export function formatMoney(amount: number, currency: string) {
  try {
    return new Intl.NumberFormat("en-ZW", {
      style: "currency",
      currency,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}
export function labelCategory(category: string) {
  const names: Record<string, string> = {
    mascots: "Mascots",
    tents: "Tents & cabanas",
    stages: "Stage hire",
    photography: "Photography",
    videography: "Videography",
    media: "Photography & videography",
    audio: "Sound systems",
    screens: "LED screens",
    lighting: "Lighting",
    power: "Generators",
    furniture: "Event furniture",
    catering: "Catering",
    paintball: "Target shooting",
    target_shooting: "Target shooting",
  };
  return names[category] || category.replaceAll("_", " ");
}
export function hireTime(value: string) {
  return new Date(value).toLocaleString("en-GB", {
    timeZone: "Africa/Harare",
    dateStyle: "medium",
    timeStyle: "short",
  });
}
