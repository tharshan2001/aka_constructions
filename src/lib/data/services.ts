import raw from "../../../content/services.json";

export type Service = {
  title: string;
  description: string;
  icon: "building" | "home" | "factory" | "renovation" | "design" | "shield";
};

// Content lives in /content/services.json and is validated by scripts/validate-content.mjs.
export const buildServices = (source: { items: unknown[] }): Service[] => source.items as Service[];
export const services: Service[] = buildServices(raw);
