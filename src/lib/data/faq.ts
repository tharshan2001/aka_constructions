import raw from "../../../content/faq.json";

export type FaqItem = { question: string; answer: string };

// Content lives in /content/faq.json and is validated by scripts/validate-content.mjs.
export const buildFaq = (source: { items: unknown[] }): FaqItem[] => source.items as FaqItem[];
export const faq: FaqItem[] = buildFaq(raw);
