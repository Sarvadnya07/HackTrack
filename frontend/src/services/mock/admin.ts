import { ScraperJob, PendingEvent, PartnerOrganizer, SystemUser } from "@/types";

// Centralized mock data storage
const mockScrapers: ScraperJob[] = [
  { id: "scr-1", source: "Meetup.com Pune", status: "active", collected: 142, latency: 120, reliability: 98, lastScraped: "Just now" },
  { id: "scr-2", source: "Devpost Global", status: "idle", collected: 84, latency: 240, reliability: 95, lastScraped: "4 mins ago" },
  { id: "scr-3", source: "Eventbrite Pune", status: "failed", collected: 0, latency: 0, reliability: 45, lastScraped: "2 hours ago" },
];

let mockPendingEvents: PendingEvent[] = [
  { id: "mod-1", title: "Quantum FinTech Nexus 2024", organizer: "GlobalTech Innovations", source: "Eventbrite", tags: ["Solidity", "Rust"], qualityScore: 94, matchScore: 98, isDuplicate: false, isSpam: false, toxicityScore: 2 },
  { id: "mod-2", title: "Solana Hyperdrive Pune Track", organizer: "Solana Foundation Pune", source: "Devpost", tags: ["Web3", "Anchor"], qualityScore: 88, matchScore: 92, isDuplicate: true, isSpam: false, toxicityScore: 1 },
];

export const mockAdminApi = {
  getScrapers: async (): Promise<ScraperJob[]> => {
    return new Promise((resolve) => setTimeout(() => resolve([...mockScrapers]), 400));
  },
  
  getPendingEvents: async (): Promise<PendingEvent[]> => {
    return new Promise((resolve) => setTimeout(() => resolve([...mockPendingEvents]), 400));
  },

  approveEvent: async (id: string): Promise<void> => {
    return new Promise((resolve) => {
      setTimeout(() => {
        mockPendingEvents = mockPendingEvents.filter(e => e.id !== id);
        resolve();
      }, 400);
    });
  },

  rejectEvent: async (id: string): Promise<void> => {
    return new Promise((resolve) => {
      setTimeout(() => {
        mockPendingEvents = mockPendingEvents.filter(e => e.id !== id);
        resolve();
      }, 400);
    });
  }
};
