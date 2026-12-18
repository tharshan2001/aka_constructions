export type Service = {
  title: string;
  description: string;
  icon: "building" | "home" | "factory" | "renovation" | "design" | "shield";
};

export const services: Service[] = [
  {
    title: "Commercial Construction",
    description: "Modern, functional spaces for businesses of all sizes.",
    icon: "building",
  },
  {
    title: "Residential Construction",
    description: "Quality homes crafted with precision and care.",
    icon: "home",
  },
  {
    title: "Industrial Construction",
    description: "Durable structures for industries and heavy operations.",
    icon: "factory",
  },
  {
    title: "Renovation & Remodeling",
    description: "Transforming spaces to match your evolving needs.",
    icon: "renovation",
  },
  {
    title: "Design & Build",
    description: "Integrated design and construction under one roof.",
    icon: "design",
  },
  {
    title: "Project Management",
    description: "Expert oversight for smooth, on-time project delivery.",
    icon: "shield",
  },
];

export const serviceOptions = services.map((service) => service.title);
