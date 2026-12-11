import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "NextMatch",
    short_name: "Calendrier",
    description: "Le calendrier des matchs de tes équipes de foot, de LoL, de Rocket League et de F1",
    start_url: "/",
    display: "standalone",
    background_color: "#080d19",
    theme_color: "#15213b",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
