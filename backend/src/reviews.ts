import type { Env } from "./env";

export type PublicReview = {
  author: string;
  authorUrl: string;
  photo: string;
  rating: number;
  text: string;
  when: string;
};

export type ReviewsPayload = {
  ok: true;
  rating: number | null;
  count: number;
  mapsUrl: string;
  reviews: PublicReview[];
};

const FIELDS = [
  "rating",
  "userRatingCount",
  "googleMapsUri",
  "reviews.rating",
  "reviews.text",
  "reviews.relativePublishTimeDescription",
  "reviews.authorAttribution",
].join(",");

const httpsOrEmpty = (value: unknown) => (typeof value === "string" && /^https:\/\//.test(value) ? value : "");

/**
 * Reads the Google Business Profile's public rating and reviews through the Places API (New).
 * Returns null when the API key or place id is not configured, and throws when Google answers with an error.
 * Google returns at most five reviews per place.
 */
export async function fetchGoogleReviews(env: Env): Promise<ReviewsPayload | null> {
  if (!env.GOOGLE_PLACES_API_KEY || !env.GOOGLE_PLACE_ID) return null;
  const response = await fetch(`https://places.googleapis.com/v1/places/${encodeURIComponent(env.GOOGLE_PLACE_ID)}`, {
    headers: { "X-Goog-Api-Key": env.GOOGLE_PLACES_API_KEY, "X-Goog-FieldMask": FIELDS },
  });
  if (!response.ok) throw new Error(`Places API ${response.status}`);
  const data = (await response.json()) as {
    rating?: number;
    userRatingCount?: number;
    googleMapsUri?: string;
    reviews?: {
      rating?: number;
      text?: { text?: string };
      relativePublishTimeDescription?: string;
      authorAttribution?: { displayName?: string; uri?: string; photoUri?: string };
    }[];
  };
  return {
    ok: true,
    rating: typeof data.rating === "number" ? data.rating : null,
    count: data.userRatingCount ?? 0,
    mapsUrl: httpsOrEmpty(data.googleMapsUri),
    reviews: (data.reviews ?? [])
      .filter((review) => review.text?.text?.trim())
      .map((review) => ({
        author: review.authorAttribution?.displayName ?? "Google user",
        authorUrl: httpsOrEmpty(review.authorAttribution?.uri),
        photo: httpsOrEmpty(review.authorAttribution?.photoUri),
        rating: review.rating ?? 0,
        text: review.text!.text!.trim(),
        when: review.relativePublishTimeDescription ?? "",
      })),
  };
}
