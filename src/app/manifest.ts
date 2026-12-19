import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "CampusOne — DBATU SY IT",
    short_name: "CampusOne",
    description:
      "Academic portal for Second-Year Information Technology students at DBATU.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f7f6ff",
    theme_color: "#4f46e5",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
