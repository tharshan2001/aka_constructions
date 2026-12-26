import { api, ApiError, type Uploaded } from "@/lib/admin-api";
import { localPreviews, prepareImage } from "@/lib/image-prepare";

/** Shrinks a photo for the website and stores it. */
export async function uploadPhoto(file: File): Promise<Uploaded> {
  const prepared = await prepareImage(file);
  const result = await api.uploadMedia(prepared.blob, prepared.name);
  localPreviews.set(result.url, URL.createObjectURL(prepared.blob));
  return result;
}

export function uploadProblem(error: unknown) {
  if (error instanceof ApiError && error.code === "unsupported_type") return "That file is not a JPG, PNG or WebP image.";
  if (error instanceof ApiError && error.code === "too_large") return "That photo is too big (the limit is 1.5 MB after shrinking). Try a smaller one.";
  return error instanceof Error ? error.message : "Upload failed.";
}
