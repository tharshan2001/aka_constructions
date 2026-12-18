export type Stat = {
  target: number;
  suffix: string;
  label: string;
  icon: "building" | "office" | "smile" | "team" | "check";
};

export const stats: Stat[] = [
  { target: 15, suffix: "+", label: "Years of Experience", icon: "building" },
  { target: 250, suffix: "+", label: "Projects Completed", icon: "office" },
  { target: 120, suffix: "+", label: "Happy Clients", icon: "smile" },
  { target: 300, suffix: "+", label: "Skilled Professionals", icon: "team" },
  { target: 98, suffix: "%", label: "On-Time Project Delivery", icon: "check" },
];
