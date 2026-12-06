import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Serveur autonome (.next/standalone) embarqué dans l'app Electron
  output: "standalone",
  outputFileTracingRoot: __dirname,
  // Pas d'optimisation d'images côté serveur : on n'embarque pas sharp (~45 Mo)
  images: { unoptimized: true },
  outputFileTracingExcludes: {
    "*": ["node_modules/sharp/**", "node_modules/@img/**"],
    "next-server": ["node_modules/sharp/**", "node_modules/@img/**"],
  },
  // Pas de fichier AGENTS.md généré par next dev
  agentRules: false,
  experimental: { agentUpgrade: false },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
