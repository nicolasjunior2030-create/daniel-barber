import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Manrope } from "next/font/google";
import { publicEnv } from "@/lib/env";
import "./globals.css";

const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-cormorant",
  display: "swap",
});

const manrope = Manrope({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-manrope",
  display: "swap",
});

const title = "Daniel Barber | Barbearia em Natal - RN · Cidade Alta";
const description =
  "Daniel Barber: barbearia na Rua Trairi, 433, Cidade Alta, Natal - RN, em frente ao Nordestão. Agende seu horário online com o profissional de sua preferência.";

export const metadata: Metadata = {
  metadataBase: new URL(publicEnv.siteUrl),
  title: { default: title, template: "%s | Daniel Barber" },
  description,
  applicationName: "Daniel Barber",
  keywords: [
    "barbearia Natal",
    "barbearia Cidade Alta",
    "barbeiro Natal RN",
    "corte masculino Natal",
    "degradê Natal",
    "barba Natal",
    "Daniel Barber",
    "agendar corte Natal",
  ],
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    locale: "pt_BR",
    url: "/",
    siteName: "Daniel Barber",
    title,
    description,
  },
  twitter: { card: "summary_large_image", title, description },
  robots: { index: true, follow: true },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#09090a",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR" className={`${cormorant.variable} ${manrope.variable}`}>
      <body className="min-h-dvh bg-ink text-bone antialiased">{children}</body>
    </html>
  );
}
