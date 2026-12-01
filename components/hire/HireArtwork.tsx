"use client";
import { useState } from "react";
import Image from "next/image";
import { canOptimizeImage } from "@/lib/image-delivery";
import {
  Speaker,
  Tent,
  Camera,
  Video,
  Layers,
  Sparkles,
  Crosshair,
} from "lucide-react";
const icons = {
  audio: Speaker,
  tents: Tent,
  photography: Camera,
  videography: Video,
  media: Camera,
  stages: Layers,
  mascots: Sparkles,
  paintball: Crosshair,
  target_shooting: Crosshair,
};
export default function HireArtwork({
  src,
  category,
  priority = false,
}: {
  src: string | null;
  category: string;
  priority?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const Icon = icons[category as keyof typeof icons] || Speaker;
  const local = !!src?.startsWith("/assets/");
  return src && !failed ? (
    <Image
      src={src}
      alt=""
      fill
      unoptimized={!canOptimizeImage(src)}
      sizes="(max-width:640px) 100vw, 55vw"
      priority={priority}
      style={
        local
          ? { objectFit: "contain", padding: "24px", background: "#efedf6" }
          : undefined
      }
      onError={() => setFailed(true)}
    />
  ) : (
    <div className="hire-artwork">
      <Icon size={56} strokeWidth={1.2} />
      <span>{category.replaceAll("_", " ")}</span>
    </div>
  );
}
