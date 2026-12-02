import { publicEnv } from "@/lib/env";
import type { BusinessSettings, Schedule } from "@/lib/types";

const DAY = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** Dados estruturados schema.org (BarberShop / LocalBusiness). */
export function localBusinessJsonLd(s: BusinessSettings, hours: Schedule[]) {
  const data: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "BarberShop",
    "@id": `${publicEnv.siteUrl}/#barbearia`,
    name: s.business_name,
    slogan: s.tagline,
    url: publicEnv.siteUrl,
    telephone: `+${s.whatsapp}`,
    image: s.hero_image_url || `${publicEnv.siteUrl}/opengraph-image`,
    address: {
      "@type": "PostalAddress",
      streetAddress: s.address_street,
      addressLocality: s.address_city,
      addressRegion: s.address_state,
      addressCountry: "BR",
      ...(s.address_postal_code ? { postalCode: s.address_postal_code } : {}),
    },
    areaServed: { "@type": "City", name: s.address_city },
    openingHoursSpecification: hours
      .filter((h) => h.is_open && h.open_time && h.close_time)
      .map((h) => ({
        "@type": "OpeningHoursSpecification",
        dayOfWeek: `https://schema.org/${DAY[h.weekday]}`,
        opens: h.open_time!.slice(0, 5),
        closes: h.close_time!.slice(0, 5),
      })),
    potentialAction: {
      "@type": "ReserveAction",
      target: { "@type": "EntryPoint", urlTemplate: `${publicEnv.siteUrl}/agendar`, actionPlatform: ["https://schema.org/DesktopWebPlatform", "https://schema.org/MobileWebPlatform"] },
      result: { "@type": "Reservation", name: "Agendamento" },
    },
  };
  if (s.address_reference || s.address_district) {
    (data.address as Record<string, string>).streetAddress = [s.address_street, s.address_district].filter(Boolean).join(", ");
  }
  if (s.latitude != null && s.longitude != null) data.geo = { "@type": "GeoCoordinates", latitude: s.latitude, longitude: s.longitude };
  if (s.instagram) data.sameAs = [`https://instagram.com/${s.instagram}`];
  if (s.email) data.email = s.email;
  return data;
}

/** Serializa JSON-LD de forma segura para <script>. */
export function jsonLdScript(data: unknown) {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
