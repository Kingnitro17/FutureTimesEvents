import { Download } from "lucide-react";
import { ANDROID_RELEASE } from "@/lib/android-release";

export default function AndroidDownloadLink({
  className = "ft-button ft-button-primary",
  compact = false,
  onClick,
}: {
  className?: string;
  compact?: boolean;
  onClick?: () => void;
}) {
  return (
    <a
      href={ANDROID_RELEASE.apkUrl}
      className={`${className} ft-android-download`}
      aria-label={`Download Android app: Future Times Events (APK, ${ANDROID_RELEASE.size})`}
      onClick={onClick}
    >
      <Download size={18} aria-hidden="true" />
      <span>{compact ? "Download" : "Download Android app"}</span>
    </a>
  );
}
