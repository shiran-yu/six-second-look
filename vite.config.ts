import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => {
  // The deployment that the site is built for. Upload sets it, so it wins over .env.local.
  const site = (loadEnv(mode, process.cwd()).VITE_CONVEX_URL ?? "").replace(".convex.cloud", ".convex.site");
  return {
    plugins: [react(), { name: "share-image", transformIndexHtml: (html) => html.replaceAll("%SITE%", site) }],
  };
});
