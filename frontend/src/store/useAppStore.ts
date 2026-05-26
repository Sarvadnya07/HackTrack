// ─────────────────────────────────────────────────────────────
// HackTrack — Global Zustand Store
// Single source of truth for all cross-cutting application state.
// Split into slices: auth, ui, events, notifications.
// ─────────────────────────────────────────────────────────────

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import type { User, Notification, SavedEvent } from "@/types";

// ─── Auth Slice ───────────────────────────────────────────────

interface AuthSlice {
  user: User | null;
  token: string | null;
  isLoggedIn: boolean;
  setUser: (user: User | null) => void;
  setToken: (token: string | null) => void;
  logout: () => void;
}

// ─── UI Slice ─────────────────────────────────────────────────

interface UISlice {
  sidebarOpen: boolean;
  activeModal: string | null;
  isCommandPaletteOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  setActiveModal: (modalId: string | null) => void;
  toggleCommandPalette: () => void;
}

// ─── Events Slice ─────────────────────────────────────────────

interface EventsSlice {
  savedEvents: SavedEvent[];
  activeFilter: string;
  searchQuery: string;
  setSavedEvents: (events: SavedEvent[]) => void;
  addSavedEvent: (event: SavedEvent) => void;
  removeSavedEvent: (id: string) => void;
  updateEventStatus: (id: string, status: SavedEvent["savedStatus"]) => void;
  updateEventScratchpad: (id: string, scratchpad: string) => void;
  setActiveFilter: (filter: string) => void;
  setSearchQuery: (query: string) => void;
}

// ─── Notifications Slice ──────────────────────────────────────

interface NotificationsSlice {
  notifications: Notification[];
  unreadCount: number;
  addNotification: (notification: Notification) => void;
  markAsRead: (id: string) => void;
  markAllAsRead: () => void;
  clearNotification: (id: string) => void;
  clearAll: () => void;
}

// ─── Combined Store Type ──────────────────────────────────────

type AppStore = AuthSlice & UISlice & EventsSlice & NotificationsSlice;

// ─── Store Implementation ──────────────────────────────────────

export const useAppStore = create<AppStore>()(
  persist(
    (set) => ({
      // ── Auth ──────────────────────────────────────────
      user: null,
      token: null,
      isLoggedIn: false,

      setUser: (user) =>
        set({ user, isLoggedIn: user !== null }),

      setToken: (token) =>
        set({ token }),

      logout: () =>
        set({ user: null, token: null, isLoggedIn: false }),

      // ── UI ────────────────────────────────────────────
      sidebarOpen: true,
      activeModal: null,
      isCommandPaletteOpen: false,

      setSidebarOpen: (open) => set({ sidebarOpen: open }),
      setActiveModal: (modalId) => set({ activeModal: modalId }),
      toggleCommandPalette: () =>
        set((state) => ({ isCommandPaletteOpen: !state.isCommandPaletteOpen })),

      // ── Events ────────────────────────────────────────
      savedEvents: [],
      activeFilter: "saved",
      searchQuery: "",

      setSavedEvents: (events) => set({ savedEvents: events }),

      addSavedEvent: (event) =>
        set((state) => ({
          savedEvents: [...state.savedEvents, event],
        })),

      removeSavedEvent: (id) =>
        set((state) => ({
          savedEvents: state.savedEvents.filter((e) => e.id !== id),
        })),

      updateEventStatus: (id, status) =>
        set((state) => ({
          savedEvents: state.savedEvents.map((e) =>
            e.id === id ? { ...e, savedStatus: status } : e
          ),
        })),

      updateEventScratchpad: (id, scratchpad) =>
        set((state) => ({
          savedEvents: state.savedEvents.map((e) =>
            e.id === id ? { ...e, scratchpad } : e
          ),
        })),

      setActiveFilter: (filter) => set({ activeFilter: filter }),
      setSearchQuery: (query) => set({ searchQuery: query }),

      // ── Notifications ─────────────────────────────────
      notifications: [],
      unreadCount: 0,

      addNotification: (notification) =>
        set((state) => ({
          notifications: [notification, ...state.notifications],
          unreadCount: state.unreadCount + 1,
        })),

      markAsRead: (id) =>
        set((state) => ({
          notifications: state.notifications.map((n) =>
            n.id === id ? { ...n, read: true } : n
          ),
          unreadCount: Math.max(0, state.unreadCount - 1),
        })),

      markAllAsRead: () =>
        set((state) => ({
          notifications: state.notifications.map((n) => ({ ...n, read: true })),
          unreadCount: 0,
        })),

      clearNotification: (id) =>
        set((state) => ({
          notifications: state.notifications.filter((n) => n.id !== id),
        })),

      clearAll: () => set({ notifications: [], unreadCount: 0 }),
    }),
    {
      name: "hacktrack-store",
      storage: createJSONStorage(() => localStorage),
      // Only persist auth + events data, not transient UI state
      partialize: (state) => ({
        user: state.user,
        token: state.token,
        isLoggedIn: state.isLoggedIn,
        savedEvents: state.savedEvents,
        activeFilter: state.activeFilter,
      }),
    }
  )
);

// ─── Selector Hooks (convenience exports) ─────────────────────

export const useAuth = () =>
  useAppStore((s) => ({
    user: s.user,
    token: s.token,
    isLoggedIn: s.isLoggedIn,
    setUser: s.setUser,
    setToken: s.setToken,
    logout: s.logout,
  }));

export const useUI = () =>
  useAppStore((s) => ({
    sidebarOpen: s.sidebarOpen,
    activeModal: s.activeModal,
    isCommandPaletteOpen: s.isCommandPaletteOpen,
    setSidebarOpen: s.setSidebarOpen,
    setActiveModal: s.setActiveModal,
    toggleCommandPalette: s.toggleCommandPalette,
  }));

export const useEvents = () =>
  useAppStore((s) => ({
    savedEvents: s.savedEvents,
    activeFilter: s.activeFilter,
    searchQuery: s.searchQuery,
    setSavedEvents: s.setSavedEvents,
    addSavedEvent: s.addSavedEvent,
    removeSavedEvent: s.removeSavedEvent,
    updateEventStatus: s.updateEventStatus,
    updateEventScratchpad: s.updateEventScratchpad,
    setActiveFilter: s.setActiveFilter,
    setSearchQuery: s.setSearchQuery,
  }));

export const useNotifications = () =>
  useAppStore((s) => ({
    notifications: s.notifications,
    unreadCount: s.unreadCount,
    addNotification: s.addNotification,
    markAsRead: s.markAsRead,
    markAllAsRead: s.markAllAsRead,
    clearNotification: s.clearNotification,
    clearAll: s.clearAll,
  }));
