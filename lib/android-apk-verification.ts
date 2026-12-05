import { createHash } from "node:crypto";

/** Stream the complete APK: HTTP success alone must never promote a release. */
export async function verifyApkResponse(response: Response, size: number, sha256: string) {
  if (!response.ok || !response.body || size > 250_000_000) throw new Error("APK download unavailable");
  const reader = response.body.getReader();
  const hash = createHash("sha256");
  let bytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.length;
      if (bytes > size) throw new Error("APK exceeds published size");
      hash.update(value);
    }
    if (bytes !== size || hash.digest("hex").toUpperCase() !== sha256.toUpperCase())
      throw new Error("APK checksum or size mismatch");
  } finally { await reader.cancel().catch(() => {}); }
}
