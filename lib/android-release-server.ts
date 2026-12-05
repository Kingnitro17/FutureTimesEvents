import "server-only";
import { unstable_cache } from "next/cache";
import { ANDROID_REPOSITORY, parseAndroidRelease } from "./android-release";
import { verifyApkResponse } from "./android-apk-verification";
import verifiedSnapshot from "./android-release-verified.json";

const baseline = parseAndroidRelease(verifiedSnapshot);
// Cache successful full-file verification by all asset metadata, including ID,
// update timestamp and digest. Replacement assets must pass verification again.
const verifyRelease = unstable_cache(async (release: ReturnType<typeof parseAndroidRelease>) => {
  if (!release.sha256) throw new Error("GitHub has not published an APK digest");
  if (release.assetId !== baseline.assetId || release.updatedAt !== baseline.updatedAt || release.sha256 !== baseline.sha256 || release.sizeBytes !== baseline.sizeBytes || release.apkUrl !== baseline.apkUrl) {
    const apk = await fetch(release.apkUrl, { cache: "no-store", signal: AbortSignal.timeout(45000) });
    await verifyApkResponse(apk, release.sizeBytes, release.sha256);
  }
  return release;
}, ["android-apk-verified-v1"], { revalidate: false });

// A failed refresh throws, retaining Next's last successful verified result.
// Keep the established Data Cache rather than enabling Cache Components globally.
const latestVerifiedRelease = unstable_cache(async () => {
    const response = await fetch(`https://api.github.com/repos/${ANDROID_REPOSITORY}/releases/latest`, {
      headers: { Accept: "application/vnd.github+json", "User-Agent": "FutureTimesEvents-Website", "X-GitHub-Api-Version": "2022-11-28",
        ...(process.env.GITHUB_RELEASE_TOKEN ? { Authorization: `Bearer ${process.env.GITHUB_RELEASE_TOKEN}` } : {}),
      },
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error("GitHub release metadata unavailable");
    const release = await verifyRelease(parseAndroidRelease(await response.json()));
    return { ...release, checkedAt: new Date().toISOString() };
}, ["android-latest-verified-v1"], { revalidate: 300, tags: ["android-release"] });

export async function getAndroidRelease() {
  try {
    const release = await latestVerifiedRelease();
    return { ...release, fallback: Date.now() - Date.parse(release.checkedAt) > 360_000 };
  } catch {
    // Cold start/cache eviction fallback is a committed, independently hashed APK.
    return { ...baseline, checkedAt: verifiedSnapshot.verified_at, fallback: true };
  }
}
