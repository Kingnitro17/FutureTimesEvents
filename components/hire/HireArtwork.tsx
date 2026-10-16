"use client";
import { useState } from "react";
import Image from "next/image";
import { Speaker, Tent, Armchair, Camera, Video, Monitor, Lightbulb, Zap, Layers, Utensils, Sparkles } from "lucide-react";
const icons = { audio: Speaker, tents: Tent, furniture: Armchair, photography: Camera, videography: Video, screens: Monitor, lighting: Lightbulb, power: Zap, stages: Layers, catering: Utensils, decor: Sparkles, mascots: Sparkles };
export default function HireArtwork({src, category, priority=false}: {src:string|null; category:string; priority?:boolean}) {
  const [failed,setFailed]=useState(false);
  const Icon=icons[category as keyof typeof icons] || Speaker;
  return src && !failed ? <Image src={src} alt="" fill unoptimized sizes="(max-width:640px) 100vw, 40vw" loading={priority?'eager':'lazy'} onError={()=>setFailed(true)}/> : <div className="hire-artwork"><Icon size={56} strokeWidth={1.2}/><span>{category}</span></div>;
}
