import raw from "../../../content/stats.json";

export type Stat = {
  target: number;
  suffix: string;
  label: string;
  icon: "building" | "office" | "smile" | "team" | "check";
};

// Content lives in /content/stats.json and is validated by scripts/validate-content.mjs.
export const buildStats = (source: { items: unknown[] }): Stat[] => source.items as Stat[];
export const stats: Stat[] = buildStats(raw);
