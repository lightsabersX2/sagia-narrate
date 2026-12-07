import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// The Gemini key stays in server.ts. Never pass it to the client through `define`.
export default defineConfig({
  plugins: [react(), tailwindcss()],
});
