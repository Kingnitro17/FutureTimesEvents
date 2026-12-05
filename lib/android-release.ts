import { z } from "zod";

export const ANDROID_REPOSITORY = "Kingnitro17/Future-Times-Events-App";
export const ANDROID_DOWNLOAD_PATH = "/api/android/download";
export const ANDROID_DOWNLOAD_PAGE = "https://futuretimesevents.com/download";
export const ANDROID_RELEASE_PAGE = `https://github.com/${ANDROID_REPOSITORY}/releases/latest`;
export const EXPECTED_BUILD_2_SHA256 = "4538FBCADF299FAAC6E0CB7FEF32EFF7D838169324AAB70B985D63DF2D95BC96";

const assetSchema = z.object({
  id: z.number().int().positive(), name: z.string(), size: z.number().int().positive(),
  state: z.literal("uploaded"), browser_download_url: z.string().url(),
  digest: z.string().nullable().optional(), updated_at: z.string().datetime(),
});
const releaseSchema = z.object({
  tag_name: z.string().min(1).max(100), draft: z.literal(false), prerelease: z.literal(false),
  published_at: z.string().datetime(), assets: z.array(assetSchema),
});

export function parseAndroidRelease(value: unknown) {
  const release = releaseSchema.parse(value);
  const apks = release.assets.filter(a => a.name.toLowerCase().endsWith(".apk"));
  // Never guess between architecture-specific APKs.
  if (apks.length !== 1) throw new Error("A single universal APK is required");
  const asset = apks[0];
  const url = new URL(asset.browser_download_url);
  if (url.origin !== "https://github.com" || !url.pathname.startsWith(`/${ANDROID_REPOSITORY}/releases/download/`) || url.username || url.password)
    throw new Error("Unexpected APK destination");
  const sha256 = asset.digest?.match(/^sha256:([a-f0-9]{64})$/i)?.[1].toUpperCase() ?? null;
  url.searchParams.set("asset", `${asset.id}-${Date.parse(asset.updated_at)}`);
  return {
    version: sha256 === EXPECTED_BUILD_2_SHA256 ? "1.0.0" : release.tag_name.replace(/^v/i, ""),
    releaseTag: release.tag_name,
    build: sha256 === EXPECTED_BUILD_2_SHA256 ? 2 : null,
    compatibility: sha256 === EXPECTED_BUILD_2_SHA256 ? "Android 7.0+" : null,
    sizeBytes: asset.size, size: `${(asset.size / 1_000_000).toFixed(1)} MB`,
    apkUrl: url.toString(), sha256, publishedAt: release.published_at,
    updatedAt: asset.updated_at, assetId: asset.id,
  };
}
export type AndroidRelease = ReturnType<typeof parseAndroidRelease>;
