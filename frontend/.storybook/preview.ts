import type { Preview } from "@storybook/react";
import "../src/app/globals.css";

const preview: Preview = {
  parameters: {
    backgrounds: {
      default: "hacktrack-dark",
      values: [
        {
          name: "hacktrack-dark",
          value: "#0B1020",
        },
        {
          name: "hacktrack-card",
          value: "#161F33",
        },
      ],
    },
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
    layout: "centered",
  },
};

export default preview;
