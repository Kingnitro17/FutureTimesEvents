import { getAndroidRelease } from "@/lib/android-release-server";
import { ANDROID_RELEASE_PAGE } from "@/lib/android-release";
export const maxDuration = 60;

export async function GET() {
  const release = await getAndroidRelease();
  return new Response(null, {
    status: 302,
    headers: {
      Location: release?.apkUrl ?? ANDROID_RELEASE_PAGE,
      "Cache-Control": "no-store, max-age=0",
      "CDN-Cache-Control": "no-store",
      "Vercel-CDN-Cache-Control": "no-store",
    },
  });
}
