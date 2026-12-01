"use client";
import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import Link from "next/link";
export default function DownloadDeviceHelp() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [device, setDevice] = useState("desktop");
  useEffect(() => {
    const ua = navigator.userAgent;
    const frame = requestAnimationFrame(() =>
      setDevice(
        /Android/i.test(ua)
          ? "android"
          : /iPhone|iPad|iPod/i.test(ua) ||
              (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)
            ? "ios"
            : "desktop",
      ),
    );
    if (canvas.current)
      void QRCode.toCanvas(
        canvas.current,
        "https://futuretimesevents.com/download",
        { width: 192, margin: 2, errorCorrectionLevel: "M" },
      ).catch(() => {});
    return () => cancelAnimationFrame(frame);
  }, []);
  return (
    <aside
      style={{ marginTop: 32, display: "grid", gap: 16 }}
      aria-label="Download help"
    >
      <h2>
        {device === "android"
          ? "Ready for your Android phone"
          : device === "ios"
            ? "Use Future Times on your iPhone"
            : "Scan to open on your phone"}
      </h2>
      <p>
        {device === "android"
          ? "Your browser manages download progress and any available resume option. Open Downloads to check progress."
          : device === "ios"
            ? "The APK is for Android. You can discover events and use your account on this website."
            : "Scan this QR code with your Android camera, then tap Download on your phone."}
      </p>
      <canvas
        ref={canvas}
        aria-label="QR code for futuretimesevents.com/download"
        role="img"
        style={{ width: 192, height: 192, maxWidth: "100%" }}
      />
      <Link href="/events">Continue on the website</Link>
    </aside>
  );
}
