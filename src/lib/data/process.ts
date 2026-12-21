import raw from "../../../content/process.json";

export type ProcessStep = {
  title: string;
  description: string;
  icon: "chat" | "pencil" | "clipboard" | "building" | "key";
};

// Content lives in /content/process.json and is validated by scripts/validate-content.mjs.
export const processSteps: ProcessStep[] = raw.items as ProcessStep[];
