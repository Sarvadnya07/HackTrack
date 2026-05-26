import type { Meta, StoryObj } from "@storybook/react";
import AIChatPanel from "./AIChatPanel";

const meta: Meta<typeof AIChatPanel> = {
  title: "Shared/AIChatPanel",
  component: AIChatPanel,
  tags: ["autodocs"],
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          "AI Career Coach chat panel. Uses real API when `NEXT_PUBLIC_USE_REAL_AI=true`, otherwise falls back to smart mock responses.",
      },
    },
  },
};

export default meta;
type Story = StoryObj<typeof AIChatPanel>;

export const Default: Story = {
  name: "Default (Mock AI Mode)",
};

export const MobileLayout: Story = {
  name: "Mobile Layout",
  parameters: {
    viewport: {
      defaultViewport: "mobile1",
    },
  },
};
