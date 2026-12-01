import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Smartphone } from "lucide-react";
import AndroidDownloadLink from "@/components/layout/AndroidDownloadLink";
import { ANDROID_RELEASE } from "@/lib/android-release";
import styles from "./download.module.css";
import DownloadDeviceHelp from "@/components/layout/DownloadDeviceHelp";

export const metadata: Metadata = {
  title: "Download the Android app",
  description:
    "Download Future Times Events for Android. Get the APK, view release details and follow the installation steps.",
  alternates: { canonical: "/download" },
};

export default function DownloadPage() {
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
              Android APK · v{ANDROID_RELEASE.version} · {ANDROID_RELEASE.size}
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
              <dd>{ANDROID_RELEASE.version}</dd>
            </div>
            <div>
              <dt>Download size</dt>
              <dd>{ANDROID_RELEASE.size}</dd>
            </div>
            <div>
              <dt>File type</dt>
              <dd>APK</dd>
            </div>
          </dl>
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
              Tap “Download Android app” and wait for the {ANDROID_RELEASE.size}{" "}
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
          <a href={ANDROID_RELEASE.checksumUrl}>Download SHA-256 checksum</a>
          <span>SHA-256</span>
          <code>{ANDROID_RELEASE.sha256}</code>
        </div>
      </details>
    </div>
  );
}
