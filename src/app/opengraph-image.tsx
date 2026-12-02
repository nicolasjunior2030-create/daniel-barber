import { ImageResponse } from "next/og";

export const alt = "Daniel Barber — Barbearia em Natal - RN";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OgImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: 90,
          background: "radial-gradient(ellipse at 75% 30%, rgba(198,164,103,0.25), #09090a 60%)",
          color: "#f3efe6",
          fontFamily: "serif",
        }}
      >
        <div style={{ display: "flex", fontSize: 22, letterSpacing: 10, color: "#c6a467", textTransform: "uppercase" }}>
          Barbearia · Cidade Alta · Natal/RN
        </div>
        <div style={{ display: "flex", fontSize: 150, fontWeight: 700, marginTop: 30, lineHeight: 0.9 }}>DANIEL</div>
        <div style={{ display: "flex", fontSize: 150, fontStyle: "italic", color: "#e2cd9c", lineHeight: 0.95 }}>BARBER</div>
        <div style={{ display: "flex", width: 220, height: 2, background: "#c6a467", marginTop: 40 }} />
        <div style={{ display: "flex", fontSize: 40, fontStyle: "italic", color: "#c9c8cd", marginTop: 28 }}>Seu estilo. Nossa assinatura.</div>
      </div>
    ),
    size,
  );
}
