import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "ScopeCheck",
    short_name: "ScopeCheck",
    description: "Track project scope, changes and delivery.",
    id: "/",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    theme_color: "#141416",
    background_color: "#141416",
    icons: [
      { src: "/app-192.png", sizes: "192x192", type: "image/png" },
      { src: "/app-512.png", sizes: "512x512", type: "image/png" },
      { src: "/app-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
