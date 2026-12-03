"use client";
import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { ANDROID_DOWNLOAD_PATH } from "@/lib/android-release";

export default function AndroidDownloadLink({
  className = "ft-button ft-button-primary",
  compact = false,
  onClick,
}: {
  className?: string;
  compact?: boolean;
  onClick?: () => void;
}) {
  const [ios, setIos] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setIos(/iPhone|iPad|iPod/i.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)));
    return () => cancelAnimationFrame(frame);
  }, []);
  return (
    <a
      href={ios ? "/events" : ANDROID_DOWNLOAD_PATH}
      className={`${className} ft-android-download`}
      aria-label={ios ? "Open Future Times Events web app" : "Download Android app: latest published Future Times Events APK"}
      onClick={onClick}
    >
      <Download size={18} aria-hidden="true" />
      <span>{ios ? "Open web app" : compact ? "Download" : "Download Android App"}</span>
    </a>
  );
}
