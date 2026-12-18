export type Project = {
  id: number;
  title: string;
  category: string;
  location: string;
  area: string;
  timeline: string;
  year: string;
  image: string;
  description: string;
};

export const projects: Project[] = [
  {
    id: 1,
    title: "Summit Corporate Hub",
    category: "COMMERCIAL",
    location: "DUBAI, UAE",
    area: "185,000 Sq Ft",
    timeline: "18 Months",
    year: "2024",
    image: "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=900&q=80",
    description:
      "A flagship Grade-A commercial tower featuring high-performance double-glazed curtain walls, smart building automation, and sustainable energy management systems engineered for modern enterprises.",
  },
  {
    id: 2,
    title: "Horizon Heights Villas",
    category: "RESIDENTIAL",
    location: "BENGALURU, INDIA",
    area: "42,000 Sq Ft",
    timeline: "14 Months",
    year: "2024",
    image: "https://images.unsplash.com/photo-1613490493576-7fde63acd811?auto=format&fit=crop&w=900&q=80",
    description:
      "An exclusive gated community of contemporary luxury villas blending architectural concrete, natural stone, landscaped courtyards, and passive cooling design.",
  },
  {
    id: 3,
    title: "Alpha Logistics Park",
    category: "INDUSTRIAL",
    location: "PUNE, INDIA",
    area: "320,000 Sq Ft",
    timeline: "11 Months",
    year: "2023",
    image: "https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?auto=format&fit=crop&w=900&q=80",
    description:
      "Large-scale automated warehousing and logistics hub built with pre-engineered steel structures, heavy-duty industrial flooring, solar-ready roofs, and 36 loading bays.",
  },
  {
    id: 4,
    title: "The Grand Boulevard",
    category: "MIXED-USE",
    location: "HYDERABAD, INDIA",
    area: "260,000 Sq Ft",
    timeline: "22 Months",
    year: "2024",
    image: "https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=900&q=80",
    description:
      "A landmark mixed-use urban development combining retail promenades, executive office suites, and sky residences with striking illuminated architectural facades.",
  },
];
