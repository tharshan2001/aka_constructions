import { afterEach, describe, expect, it, vi } from "vitest";
import { app } from "../src/index";

const ENV = { STORE: "memory", ALLOWED_ORIGINS: "https://site.test" };
const KEYED = { ...ENV, GOOGLE_PLACES_API_KEY: "k", GOOGLE_PLACE_ID: "ChIJtest" };

afterEach(() => vi.unstubAllGlobals());

describe("GET /api/reviews", () => {
  it("returns an empty list when Google is not configured", async () => {
    const res = await app.request("/api/reviews", {}, ENV);
    expect(await res.json()).toMatchObject({ ok: true, reviews: [], rating: null });
  });

  it("maps Places API reviews and keeps only https links", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          rating: 4.8,
          userRatingCount: 25,
          googleMapsUri: "https://maps.google.com/?cid=1",
          reviews: [
            { rating: 5, text: { text: " Great work " }, relativePublishTimeDescription: "a month ago", authorAttribution: { displayName: "Asha", uri: "javascript:alert(1)", photoUri: "https://lh3.googleusercontent.com/a" } },
            { rating: 4, text: { text: "" }, authorAttribution: { displayName: "Empty" } },
          ],
        }),
      ),
    );
    vi.stubGlobal("fetch", fetchMock);
    const body = (await (await app.request("/api/reviews", {}, KEYED)).json()) as any;
    expect(body).toMatchObject({ rating: 4.8, count: 25, mapsUrl: "https://maps.google.com/?cid=1" });
    expect(body.reviews).toEqual([
      { author: "Asha", authorUrl: "", photo: "https://lh3.googleusercontent.com/a", rating: 5, text: "Great work", when: "a month ago" },
    ]);
    expect(fetchMock.mock.calls[0][1].headers["X-Goog-Api-Key"]).toBe("k");
  });

  it("answers 502 when Google fails", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("no", { status: 403 })));
    const res = await app.request("/api/reviews", {}, KEYED);
    expect(res.status).toBe(502);
  });
});
