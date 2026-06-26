import { Event } from "@/types";

const mockEvents = [
  {
    id: "quantum-fintech-nexus",
    title: "Pune Global AI Hackathon 2024",
    organizer: "TechHub Pune • Main Event",
    tags: ["AI/ML", "FinTech"],
    matchPercentage: 98,
    location: "Hinjewadi IT Park",
    area: "Hinjewadi",
    date: "Oct 15 - 17, 2024",
    prizePool: "$15,000 USD",
    difficulty: "Advanced",
    featured: true,
  },
  {
    id: "decentralize-pune",
    title: "Decentralize Pune",
    organizer: "Block Chain Co.",
    tags: ["Web3"],
    location: "Baner Tech Center",
    area: "Baner",
    date: "Oct 22, 2024",
    prizePool: "$2,500",
    difficulty: "Intermediate",
  },
  {
    id: "uiux-jam-2024",
    title: "UI/UX Jam 2024",
    organizer: "Creative Pune",
    tags: ["Design", "Frontend"],
    location: "Kothrud Creative Space",
    area: "Kothrud",
    date: "Nov 05, 2024",
    prizePool: "$1,000",
    difficulty: "Beginner Friendly",
  },
  {
    id: "pune-cloud-summit",
    title: "Pune Cloud Summit 2024",
    organizer: "Cloud Builders Pune",
    tags: ["DevOps", "AWS"],
    matchPercentage: 92,
    location: "Viman Nagar Tech Hub",
    area: "Viman Nagar",
    date: "Nov 12, 2024",
    prizePool: "$5,000",
    difficulty: "Intermediate",
  }
];

export const mockDiscoverApi = {
  getEvents: async (): Promise<any[]> => {
    return new Promise((resolve) => setTimeout(() => resolve([...mockEvents]), 400));
  }
};
