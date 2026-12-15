import { ImageResponse } from "next/og";

export const alt = "GrindPal — Messy diary, Calm night.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 72,
          background: "radial-gradient(circle at 85% 15%, #3d2148 0%, #1a1822 48%, #131218 100%)",
          color: "#f7f6fb",
          fontFamily: "system-ui, sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 36, fontWeight: 900, letterSpacing: "-0.03em" }}>
          <span>Grind</span>
          <span style={{ color: "#ff2d95", marginLeft: -12 }}>Pal</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 20, maxWidth: 880 }}>
          <div style={{ fontSize: 76, fontWeight: 700, lineHeight: 1.04, letterSpacing: "-0.04em" }}>
            Messy diary, Calm night.
          </div>
          <div style={{ fontSize: 30, color: "#b6b4c4", lineHeight: 1.4 }}>
            Snap your school diary. Get tonight&apos;s plan, a calm focus timer, and practice tests on your weak spots.
          </div>
        </div>
        <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
          <div style={{ padding: "14px 28px", borderRadius: 999, background: "#98e8de", color: "#1c1826", fontSize: 22, fontWeight: 700 }}>
            Your Smart Study Space
          </div>
          <div style={{ fontSize: 22, color: "#b6b4c4" }}>
            Rules first · AI when it helps
          </div>
        </div>
      </div>
    ),
    { ...size },
  );
}
