import { ImageResponse } from "next/og";

/** iOS home-screen icon (iOS applies its own corner mask). */

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background:
            "radial-gradient(circle at 50% 60%, #2a5a2c 0%, #11211a 55%, #070d09 100%)",
          fontSize: 120,
        }}
      >
        🌱
      </div>
    ),
    { ...size, emoji: "openmoji" },
  );
}
