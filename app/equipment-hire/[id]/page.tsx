import type { Metadata } from "next";
import { notFound } from "next/navigation";
import HireDetail from "@/components/hire/HireDetail";
import WebServiceDetail from "@/components/hire/WebServiceDetail";
import { findWebService } from "@/lib/web-services";
type Props = { params: Promise<{ id: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const service = findWebService(id);
  return {
    title: service?.name || "Equipment & Service Details",
    description: service?.description,
  };
}
export default async function Page({ params }: Props) {
  const { id } = await params;
  if (findWebService(id)) return <WebServiceDetail slug={id} />;
  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
  )
    notFound();
  return <HireDetail id={id} />;
}
