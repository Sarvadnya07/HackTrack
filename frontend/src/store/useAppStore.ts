// ─────────────────────────────────────────────────────────────
// HackTrack — Global Zustand Store
// Client-only UI and notification state. Bookmarks live in PostgreSQL
// and are never stored in localStorage or Zustand.
// ─────────────────────────────────────────────────────────────

import { create } from "zustand";
import type { User, Notification } from "@/types";

// ─── Auth Slice ───────────────────────────────────────────────

interface AuthSlice {
  user: User | null;
  isLoggedIn: boolean;
  isAuthLoading: boolean;
  setUser: (user: User | null) => void;
  setAuthLoading: (loading: boolean) => void;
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

type AppStore = AuthSlice & UISlice & NotificationsSlice;

// ─── Store Implementation ──────────────────────────────────────

export const useAppStore = create<AppStore>()((set) => ({
  // ── Auth ──────────────────────────────────────────
  user: null,
  isLoggedIn: false,
  isAuthLoading: true,

  setUser: (user) =>
    set({ user, isLoggedIn: user !== null }),

  setAuthLoading: (isAuthLoading) => set({ isAuthLoading }),

  logout: () =>
    set({ user: null, isLoggedIn: false, isAuthLoading: false }),

  // ── UI ────────────────────────────────────────────
  sidebarOpen: true,
  activeModal: null,
  isCommandPaletteOpen: false,

  setSidebarOpen: (open) => set({ sidebarOpen: open }),
  setActiveModal: (modalId) => set({ activeModal: modalId }),
  toggleCommandPalette: () =>
    set((state) => ({ isCommandPaletteOpen: !state.isCommandPaletteOpen })),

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
}));

// ─── Selector Hooks (convenience exports) ─────────────────────

export const useAuth = () =>
  useAppStore((s) => ({
    user: s.user,
    isLoggedIn: s.isLoggedIn,
    isAuthLoading: s.isAuthLoading,
    setUser: s.setUser,
    setAuthLoading: s.setAuthLoading,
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
