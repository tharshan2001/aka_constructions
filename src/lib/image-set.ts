/**
 * `src` + `srcSet` for a photo, so phones download a phone-sized file. Unsplash resizes on request; any other address
 * (an uploaded picture, a file in /public) has one size only and is returned unchanged.
 */
export function imageSet(src: string, widths: number[] = [480, 800, 1200]): { src: string; srcSet?: string } {
  if (!src.startsWith("https://images.unsplash.com/")) return { src };
  const at = (width: number) => {
    const url = new URL(src);
    url.searchParams.set("w", String(width));
    url.searchParams.set("q", "65");
    return url.toString();
  };
  return { src: at(widths[widths.length - 1]), srcSet: widths.map((width) => `${at(width)} ${width}w`).join(", ") };
}
