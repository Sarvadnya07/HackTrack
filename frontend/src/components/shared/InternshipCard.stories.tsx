import type { Meta, StoryObj } from "@storybook/react";
import InternshipCard from "./InternshipCard";

const meta: Meta<typeof InternshipCard> = {
  title: "Shared/InternshipCard",
  component: InternshipCard,
  tags: ["autodocs"],
  parameters: {
    layout: "padded",
  },
};

export default meta;
type Story = StoryObj<typeof InternshipCard>;

export const Default: Story = {
  args: {
    title: "Software Engineering Intern",
    company: "Google",
    location: "Pune, India (Hybrid)",
    type: "Summer 2026",
    stipend: "₹1,00,000/mo",
    matchScore: 94,
    skills: ["React", "Go", "Kubernetes"],
    deadline: "2026-06-01",
  },
};

export const HighMatch: Story = {
  args: {
    title: "AI Researcher",
    company: "OpenAI",
    location: "Remote",
    type: "Full-Time",
    matchScore: 99,
    skills: ["PyTorch", "Python", "Transformers"],
    deadline: "2026-05-15",
  },
};
