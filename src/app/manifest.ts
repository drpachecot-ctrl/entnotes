import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "ENTNotes — Notas Clínicas ORL",
    short_name: "ENTNotes",
    description:
      "Notas clínicas de Otorrinolaringología, informes NFL/FEES, escalas ORL y análisis con Amazon Comprehend Medical.",
    start_url: "/",
    display: "standalone",
    background_color: "#f8fafc",
    theme_color: "#0f766e",
    orientation: "portrait-primary",
    icons: [
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}
