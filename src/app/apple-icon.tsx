import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#09090a" }}>
        <div
          style={{
            width: 150,
            height: 150,
            borderRadius: 999,
            border: "3px solid #c6a467",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "#e2cd9c",
            fontSize: 72,
            fontStyle: "italic",
            fontFamily: "serif",
          }}
        >
          DB
        </div>
      </div>
    ),
    size,
  );
}
