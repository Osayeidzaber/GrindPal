import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "GrindPal — Your Smart Study Space",
    short_name: "GrindPal",
    description: "Snap your school diary. Get tonight's plan, a calm focus timer, and practice tests on your weak spots.",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#131218",
    theme_color: "#0b0b0f",
    icons: [
      { src: "/pal/png/icon-256.png", sizes: "256x256", type: "image/png" },
      { src: "/pal/png/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
