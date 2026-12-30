import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Selaras — Jurnal Tenang Terpadu",
    short_name: "Selaras",
    description:
      "Aplikasi jurnal all-in-one yang tenang dan minimalis untuk refleksi harian, kebiasaan, energi sosial, catatan koding, dan perkembangan karakter.",
    start_url: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f7f8f6",
    theme_color: "#2f6f5e",
    lang: "id",
    icons: [
      {
        src: "/icon",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/apple-icon",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  };
}
