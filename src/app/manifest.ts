import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "NextMatch",
    short_name: "Calendrier",
    description: "Le calendrier des matchs de tes équipes de foot et de LoL esports",
    start_url: "/",
    display: "standalone",
    background_color: "#2f243a",
    theme_color: "#2f243a",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
