import { ImageResponse } from "next/og";
import { SITE_NAME } from "@/lib/site";

/**
 * Site-wide Open Graph card, generated at build time in the app's "Deep Greenhouse" palette
 * (see globals.css @theme). Twitter cards fall back to this image too.
 */

export const alt = `${SITE_NAME} — find what to plant in your zone`;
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
          alignItems: "center",
          justifyContent: "center",
          background:
            "radial-gradient(ellipse at 50% 38%, #24502c 0%, #11211a 42%, #070d09 80%)",
          borderBottom: "6px solid #a3e86a",
        }}
      >
        <div style={{ display: "flex", fontSize: 120 }}>🌱</div>
        <div
          style={{
            display: "flex",
            marginTop: 24,
            fontSize: 88,
            fontWeight: 700,
            color: "#d2f5a8",
          }}
        >
          {SITE_NAME}
        </div>
        <div
          style={{
            display: "flex",
            marginTop: 16,
            fontSize: 36,
            color: "#a9c0a6",
          }}
        >
          ZIP code → USDA zone → what you can grow
        </div>
      </div>
    ),
    { ...size, emoji: "openmoji" },
  );
}
