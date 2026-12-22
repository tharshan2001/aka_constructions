import { withBase } from "@/lib/asset";
import raw from "../../../content/testimonials.json";

export type Testimonial = {
  quote: string;
  name: string;
  role: string;
  avatar: string;
};

// Content lives in /content/testimonials.json and is validated by scripts/validate-content.mjs.
export const buildTestimonials = (source: { items: unknown[] }): Testimonial[] =>
  (source.items as Testimonial[]).map((item) => ({ ...item, avatar: withBase(item.avatar) }));
export const testimonials: Testimonial[] = buildTestimonials(raw);
