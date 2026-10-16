import type { Metadata } from "next";
import HireDetail from "@/components/hire/HireDetail";
export const metadata: Metadata = { title: "Equipment & Service Details" };
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <HireDetail id={id} />;
}
