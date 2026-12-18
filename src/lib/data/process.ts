export type ProcessStep = {
  title: string;
  description: string;
  icon: "chat" | "pencil" | "clipboard" | "building" | "key";
};

export const processSteps: ProcessStep[] = [
  {
    title: "Consultation",
    description: "Understanding your vision and requirements.",
    icon: "chat",
  },
  {
    title: "Planning & Design",
    description: "Creating detailed plans and smart solutions.",
    icon: "pencil",
  },
  {
    title: "Pre-Construction",
    description: "Resource planning, permitting, and site preparation.",
    icon: "clipboard",
  },
  {
    title: "Construction",
    description: "Expert execution with strict quality control.",
    icon: "building",
  },
  {
    title: "Handover",
    description: "Timely delivery with complete client satisfaction.",
    icon: "key",
  },
];
