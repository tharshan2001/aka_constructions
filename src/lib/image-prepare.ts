// Shrinks a photo in the browser before upload, so a 6 MB phone picture becomes a ~200 KB web image.
// The Worker re-checks type and size, so this is for speed and convenience, not security.
export const MAX_EDGE = 1600;
export const MAX_BYTES = 1.5 * 1024 * 1024;
const TARGET_BYTES = MAX_BYTES * 0.9;

export type Prepared = { blob: Blob; width: number; height: number; name: string };

const encode = (canvas: HTMLCanvasElement, type: string, quality: number) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));

export async function prepareImage(file: File): Promise<Prepared> {
  if (!/^image\/(jpeg|png|webp|heic|heif|avif|bmp)$/.test(file.type)) {
    throw new Error("Please choose a JPG, PNG or WebP photo. SVG and animated GIF files are not supported.");
  }
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error("That file could not be read as an image. Try saving it as a JPG or PNG first.");
  }

  let edge = Math.min(MAX_EDGE, Math.max(bitmap.width, bitmap.height));
  for (let attempt = 0; attempt < 4; attempt++) {
    const scale = Math.min(1, edge / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Your browser cannot resize images. Try a different browser.");
    context.drawImage(bitmap, 0, 0, width, height);

    for (const quality of [0.85, 0.75, 0.62, 0.5]) {
      // Browsers that cannot write WebP quietly return PNG, which is too big: use JPEG there.
      let blob = await encode(canvas, "image/webp", quality);
      if (!blob || blob.type !== "image/webp") blob = await encode(canvas, "image/jpeg", quality);
      if (blob && blob.size <= TARGET_BYTES) {
        bitmap.close();
        return { blob, width, height, name: file.name };
      }
    }
    edge = Math.round(edge * 0.75);
  }
  bitmap.close();
  throw new Error("This image is too detailed to shrink below 1.5 MB. Try a smaller or simpler picture.");
}

/** Local preview of freshly uploaded images: they are not on the live site until the next Publish. */
export const localPreviews = new Map<string, string>();
