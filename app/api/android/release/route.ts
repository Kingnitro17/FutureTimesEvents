import { getAndroidRelease } from "@/lib/android-release-server";
export const maxDuration = 60;

export async function GET() {
  const release = await getAndroidRelease();
  return Response.json({ release }, {
    status: release ? 200 : 503,
    headers: { "Cache-Control": "no-store, max-age=0", "CDN-Cache-Control": "no-store", "Vercel-CDN-Cache-Control": "no-store" },
  });
}
