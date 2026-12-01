export function canOptimizeImage(src: string) {
  if (src.startsWith("/") && !src.startsWith("//")) return true;
  try {
    const url = new URL(src);
    return (
      url.protocol === "https:" &&
      (url.hostname.endsWith(".supabase.co") ||
        url.hostname.endsWith(".cloudinary.com") ||
        url.hostname === "images.unsplash.com")
    );
  } catch {
    return false;
  }
}
