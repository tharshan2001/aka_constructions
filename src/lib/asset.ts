// Uploaded media is stored as "/uploads/..." in the content files. When the site is
// served from a sub-path (GitHub Pages), root-relative paths need the base path prefix.
export function withBase(src: string): string {
  if (!src.startsWith("/") || src.startsWith("//")) return src;
  const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
  return src.startsWith(`${base}/`) ? src : `${base}${src}`;
}
