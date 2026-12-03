import "server-only";
import { ANDROID_REPOSITORY, parseAndroidRelease } from "./android-release";

// Shared Next Data Cache: refresh every five minutes, never cache an APK binary.
export async function getAndroidRelease() {
  try {
    const response = await fetch(`https://api.github.com/repos/${ANDROID_REPOSITORY}/releases/latest`, {
      headers: { Accept: "application/vnd.github+json", "User-Agent": "FutureTimesEvents-Website", "X-GitHub-Api-Version": "2022-11-28",
        ...(process.env.GITHUB_RELEASE_TOKEN ? { Authorization: `Bearer ${process.env.GITHUB_RELEASE_TOKEN}` } : {}),
      },
      next: { revalidate: 300, tags: ["android-release"] },
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return null;
    const fetchedAt = Date.parse(response.headers.get("date") || "");
    if (!Number.isFinite(fetchedAt) || Date.now() - fetchedAt > 15 * 60_000) return null;
    return parseAndroidRelease(await response.json());
  } catch { return null; }
}
