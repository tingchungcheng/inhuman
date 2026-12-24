import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  base: "./",
  // sounds are fetched, and fetching an inlined data: URL is blocked on the hosted playable
  build: { assetsInlineLimit: (file) => (file.endsWith(".mp3") ? false : undefined) },
  test: {
    include: ["tests/**/*.test.ts"],
  },
});
