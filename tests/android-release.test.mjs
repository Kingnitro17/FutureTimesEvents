import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { verifyApkResponse } from '../lib/android-apk-verification.ts';
import { parseAndroidRelease, EXPECTED_BUILD_2_SHA256, ANDROID_DOWNLOAD_PATH, ANDROID_DOWNLOAD_PAGE } from '../lib/android-release.ts';

const asset = { id: 123, name: 'future-times-events.apk', size: 96595191, state: 'uploaded', browser_download_url: 'https://github.com/Kingnitro17/Future-Times-Events-App/releases/download/v1.0.0/future-times-events.apk', digest: 'sha256:80b1781ffdc3b6d29859d4398823003b67ad6879bebec8bd4d6dacb52d1f7892', updated_at: '2026-11-29T12:09:51Z' };
const release = { tag_name: 'v1.0.0', draft: false, prerelease: false, published_at: '2026-11-29T11:57:26Z', assets: [asset] };
test('cold-start fallback is the independently verified current APK', () => {
  const snapshot = JSON.parse(readFileSync(new URL('../lib/android-release-verified.json', import.meta.url), 'utf8'));
  const current = parseAndroidRelease(snapshot);
  assert.equal(current.sha256, EXPECTED_BUILD_2_SHA256);
  assert.equal(current.version, '1.0.0');
  assert.equal(current.releaseTag, 'v1.0');
  assert.equal(current.sizeBytes, 109069984);
  assert.ok(Number.isFinite(Date.parse(snapshot.verified_at)));
});
test('full download verification rejects partial, corrupted and failed downloads', async () => {
  const bytes = Buffer.from('APK verification fixture');
  const digest = createHash('sha256').update(bytes).digest('hex');
  await verifyApkResponse(new Response(bytes), bytes.length, digest);
  await assert.rejects(verifyApkResponse(new Response(bytes), bytes.length + 1, digest));
  await assert.rejects(verifyApkResponse(new Response(bytes), bytes.length - 1, digest));
  await assert.rejects(verifyApkResponse(new Response(bytes), bytes.length, '0'.repeat(64)));
  await assert.rejects(verifyApkResponse(new Response('unavailable', { status: 503 }), bytes.length, digest));
});
test('published old APK never advertises build 2 or its size', () => {
  const result = parseAndroidRelease(release);
  assert.equal(result.build, null);
  assert.equal(result.size, '96.6 MB');
  assert.equal(result.compatibility, null);
  assert.match(result.apkUrl, /asset=123-/);
});
test('build 2 identification requires matching digest and uses published size', () => {
  const result = parseAndroidRelease({ ...release, assets: [{ ...asset, size: 104000000, digest: `sha256:${EXPECTED_BUILD_2_SHA256}` }] });
  assert.equal(result.build, 2);
  assert.equal(result.size, '104.0 MB');
  assert.equal(result.compatibility, 'Android 7.0+');
});
test('future tags and replacement assets update without changing the website', () => {
  const result = parseAndroidRelease({ ...release, tag_name: 'v2.1.0', assets: [{ ...asset, id: 456, size: 110000000, updated_at: '2026-12-04T00:00:00Z', browser_download_url: asset.browser_download_url.replace('v1.0.0', 'v2.1.0') }] });
  assert.equal(result.version, '2.1.0');
  assert.match(result.apkUrl, /v2.1.0/);
  assert.match(result.apkUrl, /asset=456-/);
  assert.equal(result.size, '110.0 MB');
});
test('ambiguous, unpublished and off-repository assets are rejected', () => {
  for (const bad of [{ ...release, draft: true }, { ...release, prerelease: true }, { ...release, assets: [] }, { ...release, assets: [asset, { ...asset, id: 2 }] }, { ...release, assets: [{ ...asset, browser_download_url: 'https://evil.test/app.apk' }] }]) assert.throws(() => parseAndroidRelease(bad));
  assert.equal(parseAndroidRelease({ ...release, assets: [{ ...asset, digest: null }] }).sha256, null);
});
test('all shared buttons resolve at click time and QR leads to stable download page', () => {
  assert.equal(ANDROID_DOWNLOAD_PATH, '/api/android/download');
  assert.equal(ANDROID_DOWNLOAD_PAGE, 'https://futuretimesevents.com/download');
  const button = readFileSync(new URL('../components/layout/AndroidDownloadLink.tsx', import.meta.url), 'utf8');
  assert.match(button, /href=\{ios \? "\/events" : ANDROID_DOWNLOAD_PATH\}/);
  const navbar = readFileSync(new URL('../components/layout/Navbar.tsx', import.meta.url), 'utf8');
  assert.equal((navbar.match(/<AndroidDownloadLink/g) || []).length, 3);
  assert.doesNotMatch(navbar, /96\.6|104 MB|ANDROID_RELEASE/);
});
