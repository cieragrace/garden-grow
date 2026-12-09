import { ImageResponse } from "next/og";

/** Browser-tab favicon: seedling glowing on night soil, generated at build. */

export const size = { width: 64, height: 64 };
export const contentType = "image/png";

export default function Icon() {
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
          border: "2px solid #3d6b3a",
          borderRadius: 14,
          fontSize: 44,
        }}
      >
        🌱
      </div>
    ),
    { ...size, emoji: "openmoji" },
  );
}
