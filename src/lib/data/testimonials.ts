import { withBase } from "@/lib/asset";
import raw from "../../../content/testimonials.json";

export type Testimonial = {
  quote: string;
  name: string;
  role: string;
  avatar: string;
};

// Content lives in /content/testimonials.json and is validated by scripts/validate-content.mjs.
export const testimonials: Testimonial[] = (raw.items as Testimonial[]).map((item) => ({
  ...item,
  avatar: withBase(item.avatar),
}));
