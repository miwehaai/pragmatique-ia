import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
  },
  plugins: [react(), mode === "development" && componentTagger()].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  build: {
    rollupOptions: {
      output: {
        // Function form so transitive deps (e.g. three pulled in by @react-three/drei)
        // land in the right vendor bundle regardless of which package required them.
        manualChunks(id) {
          if (!id.includes("node_modules")) return undefined;
          // Three.js + react-three ecosystem (HeroScene, etc.)
          if (
            id.includes("/node_modules/three/") ||
            id.includes("/node_modules/@react-three/") ||
            id.includes("/node_modules/three-stdlib/") ||
            id.includes("/node_modules/@use-gesture/")
          ) {
            return "three-vendor";
          }
          // React core + router
          if (
            id.includes("/node_modules/react/") ||
            id.includes("/node_modules/react-dom/") ||
            id.includes("/node_modules/react-router-dom/") ||
            id.includes("/node_modules/react-router/") ||
            id.includes("/node_modules/@remix-run/router/") ||
            id.includes("/node_modules/scheduler/")
          ) {
            return "react-vendor";
          }
          // Radix UI primitives + icons
          if (
            id.includes("/node_modules/@radix-ui/") ||
            id.includes("/node_modules/lucide-react/")
          ) {
            return "ui-vendor";
          }
          // Charts
          if (
            id.includes("/node_modules/recharts/") ||
            id.includes("/node_modules/d3-")
          ) {
            return "chart-vendor";
          }
          // Animation
          if (id.includes("/node_modules/framer-motion/")) {
            return "motion-vendor";
          }
          // Query
          if (id.includes("/node_modules/@tanstack/")) {
            return "query-vendor";
          }
          return undefined;
        },
      },
    },
    chunkSizeWarningLimit: 1000,
    minify: "terser",
    terserOptions: {
      compress: {
        drop_console: mode === "production",
        drop_debugger: mode === "production",
      },
    },
    sourcemap: mode !== "production",
  },
}));
