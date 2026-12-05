import type { Metadata } from "next";
import { connection } from "next/server";
import Image from "next/image";
import Link from "next/link";
import { Smartphone } from "lucide-react";
import AndroidDownloadLink from "@/components/layout/AndroidDownloadLink";
import { ANDROID_RELEASE_PAGE } from "@/lib/android-release";
import { getAndroidRelease } from "@/lib/android-release-server";
import styles from "./download.module.css";
import DownloadDeviceHelp from "@/components/layout/DownloadDeviceHelp";

export const metadata: Metadata = {
  title: "Download the Android app",
  description:
    "Download Future Times Events for Android. Get the APK, view release details and follow the installation steps.",
  alternates: { canonical: "/download" },
};
export const maxDuration = 60;

export default async function DownloadPage() {
  await connection();
  const release = await getAndroidRelease();
  return (
    <div className={`container ${styles.page}`}>
      <section className={styles.hero} aria-labelledby="download-title">
        <div className={styles.copy}>
          <span className={styles.eyebrow}>
            <Smartphone size={18} aria-hidden="true" /> MADE FOR ANDROID
          </span>
          <h1 id="download-title">
            Your next plan.
            <br />
            <span>In your pocket.</span>
          </h1>
          <p>
            Take Future Times Events with you. Download the Android app and keep
            your next Zimbabwe experience close.
          </p>
          <div className={styles.actions}>
            <AndroidDownloadLink />
            <span>
              {release ? `Android APK · v${release.version} · ${release.size}${release.build ? ` · Build ${release.build}` : ""}` : "Release details are temporarily unavailable. Download opens the latest GitHub release."}
            </span>
          </div>
          <p className={styles.webLink}>
            On iPhone or a computer?{" "}
            <Link href="/events">Explore events on the website</Link>.
          </p>
        </div>
        <div className={styles.appCard}>
          <Image
            src="/assets/app-logo.webp"
            alt="Future Times Events app icon"
            width={96}
            height={96}
          />
          <div>
            <h2>Future Times Events</h2>
            <p>Discover. Connect. Experience.</p>
          </div>
          <dl className={styles.details}>
            <div>
              <dt>Platform</dt>
              <dd>Android</dd>
            </div>
            <div>
              <dt>Version</dt>
              <dd>{release?.version ?? "Check GitHub release"}{release?.build ? ` (build ${release.build})` : ""}</dd>
            </div>
            <div>
              <dt>Download size</dt>
              <dd>{release?.size ?? "See release"}</dd>
            </div>
            <div>
              <dt>File type</dt>
              <dd>APK</dd>
            </div>
          </dl>
          <p>Released {new Date(release.publishedAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Harare" })}</p>
          {release.fallback && <p role="status">Showing the last verified download while we check for release updates.</p>}
          {release?.compatibility && <p>{release.compatibility}</p>}
        </div>
      </section>

      <section className={styles.install} aria-labelledby="install-title">
        <div>
          <h2 id="install-title">Ready in a few taps.</h2>
          <p>Install directly on your Android phone.</p>
        </div>
        <ol className={styles.steps}>
          <li>
            <h3>Download the APK</h3>
            <p>
              Tap “Download Android app” and wait for the {release?.size ?? "APK"}{" "}
              file to finish downloading.
            </p>
          </li>
          <li>
            <h3>Open the downloaded file</h3>
            <p>
              Find it in your browser’s downloads or your phone’s Downloads
              folder.
            </p>
          </li>
          <li>
            <h3>Install & open</h3>
            <p>
              If Android asks, allow your browser or file manager to install
              this app, then tap Install. You can turn that permission off again
              afterwards.
            </p>
          </li>
        </ol>
      </section>

      <DownloadDeviceHelp />
      <details className={styles.checksum}>
        <summary>Release file & checksum</summary>
        <div>
          <p>
            The download is hosted on the Future Times Events GitHub release.
          </p>
          <a href={ANDROID_RELEASE_PAGE}>View the published GitHub release</a>
          <span>SHA-256 reported by GitHub for this APK</span>
          <code>{release?.sha256 ?? "Checksum currently unavailable — check the release before installing."}</code>
        </div>
      </details>
    </div>
  );
}
