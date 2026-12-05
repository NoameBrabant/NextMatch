import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Calendrier Sport",
    short_name: "Calendrier",
    description: "Le calendrier des matchs de tes équipes de foot et de LoL esports",
    start_url: "/",
    display: "standalone",
    background_color: "#0d0e12",
    theme_color: "#15161c",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
