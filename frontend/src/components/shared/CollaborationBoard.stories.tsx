import type { Meta, StoryObj } from "@storybook/react";
import CollaborationBoard from "./CollaborationBoard";

const meta: Meta<typeof CollaborationBoard> = {
  title: "Shared/CollaborationBoard",
  component: CollaborationBoard,
  tags: ["autodocs"],
  parameters: {
    layout: "fullscreen",
  },
};

export default meta;
type Story = StoryObj<typeof CollaborationBoard>;

export const Default: Story = {};

export const WithAnimations: Story = {
  name: "With Framer Motion Animations",
};
