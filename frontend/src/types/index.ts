// ─────────────────────────────────────────────────────────────
// HackTrack — Shared TypeScript Interfaces
// Single source of truth for all data types across the platform
// ─────────────────────────────────────────────────────────────

export interface User {
  id: string;
  name: string;
  email: string;
  avatar?: string;
  college?: string;
  skills: string[];
  talentPercentile?: number;
  resumeScore?: number;
  role: "user" | "admin";
  createdAt: string;
}

export interface Event {
  id: string;
  title: string;
  category: string;
  description: string;
  dates: string;
  startDate: string;
  endDate: string;
  prizePool: string;
  participantsCount: number;
  location?: string;
  isVirtual: boolean;
  registrationUrl?: string;
  sourceUrl?: string;
  status: "upcoming" | "open" | "closed" | "draft";
  timingBadge?: string;
  tags: string[];
  organizer?: string;
  createdAt: string;
}

export interface SavedEvent extends Event {
  savedStatus: "saved" | "interested" | "registered" | "attended";
  scratchpad?: string;
  calendarSynced?: boolean;
}

export interface Internship {
  id: string;
  title: string;
  company: string;
  companyLogo?: string;
  location: string;
  isRemote: boolean;
  stipend?: string;
  duration: string;
  skills: string[];
  description: string;
  postedDate: string;
  deadline: string;
  applyUrl: string;
  matchScore?: number;
  tags: string[];
}

export interface Recommendation {
  id: string;
  eventId: string;
  event: Event;
  score: number;
  reasons: string[];
  generatedAt: string;
}

export interface ChatMessage {
  id: string;
  sender: "user" | "ai";
  text: string;
  actions?: { label: string; href: string }[];
  roadmapNodes?: string[];
  timestamp: string;
}

export interface ActivityItem {
  id: string;
  user: string;
  avatar?: string;
  action: string;
  target: string;
  time: string;
  category: string;
  participantsCount: number;
  reactions: number;
}

export interface Notification {
  id: string;
  title: string;
  message: string;
  type: "info" | "success" | "warning" | "error";
  read: boolean;
  link?: string;
  createdAt: string;
}

export interface KanbanCard {
  id: string;
  title: string;
  description?: string;
  priority: "low" | "medium" | "high";
  assignee?: string;
  dueDate?: string;
  tags: string[];
}

export interface KanbanColumn {
  id: string;
  title: string;
  cards: KanbanCard[];
}

export interface Community {
  id: string;
  name: string;
  description: string;
  members: number;
  category: string;
  region: string;
  avatar?: string;
  isJoined: boolean;
}

export interface ApiResponse<T> {
  data: T;
  message?: string;
  error?: string;
  pagination?: {
    page: number;
    limit: number;
    total: number;
    hasNext: boolean;
  };
}

export interface ApiError {
  message: string;
  code?: string;
  status: number;
}

export type LoadingState = "idle" | "loading" | "success" | "error";

export interface ScraperJob {
  id: string;
  source: string;
  status: "active" | "idle" | "failed";
  collected: number;
  latency: number;
  reliability: number;
  lastScraped: string;
}

export interface PendingEvent {
  id: string;
  title: string;
  organizer: string;
  source: string;
  tags: string[];
  qualityScore: number;
  matchScore: number;
  isDuplicate: boolean;
  isSpam: boolean;
  toxicityScore: number;
}

export interface PartnerOrganizer {
  id: string;
  name: string;
}

export interface SystemUser {
  id: string;
  name: string;
}
