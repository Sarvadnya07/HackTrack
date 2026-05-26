import type { Meta, StoryObj } from "@storybook/react";
import LiveActivityCard from "./LiveActivityCard";
import type { ActivityItem } from "@/types";

const meta: Meta<typeof LiveActivityCard> = {
  title: "Shared/LiveActivityCard",
  component: LiveActivityCard,
  tags: ["autodocs"],
  parameters: {
    layout: "padded",
  },
};

export default meta;
type Story = StoryObj<typeof LiveActivityCard>;

const baseActivity: ActivityItem = {
  id: "1",
  user: "Pratik Patwardhan",
  avatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=100&q=80",
  action: "registered for",
  target: "Pune AI Buildathon 2026",
  time: "Just now",
  category: "AI / ML",
  participantsCount: 384,
  reactions: 12,
};

export const AIEvent: Story = {
  args: {
    activity: baseActivity,
  },
};

export const Web3Event: Story = {
  args: {
    activity: {
      ...baseActivity,
      id: "2",
      user: "Samiksha Deshmukh",
      avatar: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=100&q=80",
      action: "submitted milestone on",
      target: "Solana Hyperdrive Hackathon",
      time: "2 mins ago",
      category: "Web3",
      participantsCount: 1102,
      reactions: 45,
    },
  },
};

export const SystemsEvent: Story = {
  args: {
    activity: {
      ...baseActivity,
      id: "3",
      user: "Amit Ranade",
      action: "joined the interest guild",
      target: "Pune Systems & Rust",
      time: "15 mins ago",
      category: "Systems",
      participantsCount: 204,
      reactions: 8,
    },
  },
};

export const NoAvatar: Story = {
  args: {
    activity: {
      ...baseActivity,
      id: "4",
      avatar: undefined,
      user: "Anonymous Developer",
      target: "ETHGlobal London",
      category: "FullStack",
    },
  },
};
