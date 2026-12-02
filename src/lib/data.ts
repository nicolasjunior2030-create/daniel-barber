import "server-only";
import { isSupabaseConfigured } from "@/lib/env";
import { createPublicClient } from "@/lib/supabase/server";
import type { BusinessSettings, GalleryItem, ProfessionalWithDetails, Schedule, Service } from "@/lib/types";

/**
 * Dados reais fornecidos pela empresa — usados apenas se o banco estiver
 * temporariamente indisponível, para que o site nunca fique sem contato/endereço.
 */
export const FALLBACK_SETTINGS: BusinessSettings = {
  id: 1,
  business_name: "Daniel Barber",
  tagline: "Seu estilo. Nossa assinatura.",
  about_text: null,
  address_street: "Rua Trairi, 433",
  address_reference: "Em frente ao Nordestão",
  address_district: "Cidade Alta",
  address_city: "Natal",
  address_state: "RN",
  address_postal_code: null,
  latitude: null,
  longitude: null,
  whatsapp: "5584988050331",
  phone: null,
  email: null,
  instagram: null,
  hero_image_url: null,
  about_image_url: null,
  timezone: "America/Fortaleza",
  slot_interval_minutes: 15,
  min_advance_minutes: 60,
  max_advance_days: 30,
  cancel_min_hours: 2,
  allow_customer_cancel: true,
  allow_customer_reschedule: true,
  auto_confirm: true,
  booking_enabled: true,
};

export const FALLBACK_HOURS: Schedule[] = [
  { professional_id: null, weekday: 0, is_open: false, open_time: null, close_time: null, break_start: null, break_end: null, note: "Não confirmado" },
  ...[1, 2, 3, 4].map((weekday) => ({
    professional_id: null, weekday, is_open: true, open_time: "08:00", close_time: "19:00", break_start: null, break_end: null, note: null,
  })),
  ...[5, 6].map((weekday) => ({
    professional_id: null, weekday, is_open: true, open_time: "08:00", close_time: "20:30", break_start: null, break_end: null, note: null,
  })),
];

export type SiteData = {
  settings: BusinessSettings;
  hours: Schedule[];
  services: Service[];
  professionals: ProfessionalWithDetails[];
  gallery: GalleryItem[];
  dbAvailable: boolean;
};

export async function getSiteData(): Promise<SiteData> {
  if (!isSupabaseConfigured) {
    return { settings: FALLBACK_SETTINGS, hours: FALLBACK_HOURS, services: [], professionals: [], gallery: [], dbAvailable: false };
  }
  try {
    const db = createPublicClient();
    const [settings, hours, services, professionals, gallery] = await Promise.all([
      db.from("business_settings").select("*").eq("id", 1).single(),
      db.from("schedules").select("*").is("professional_id", null).order("weekday"),
      db.from("services").select("*").eq("is_active", true).order("display_order").order("name"),
      db
        .from("professionals")
        .select("*, professional_services(*), schedules(*)")
        .eq("is_active", true)
        .order("display_order")
        .order("name"),
      db
        .from("gallery")
        .select("*")
        .eq("is_published", true)
        .order("display_order")
        .order("created_at", { ascending: false })
        .limit(60),
    ]);
    const firstError = [settings, hours, services, professionals, gallery].find((r) => r.error)?.error;
    if (firstError) throw firstError;
    return {
      settings: settings.data as BusinessSettings,
      hours: (hours.data as Schedule[]).length ? (hours.data as Schedule[]) : FALLBACK_HOURS,
      services: services.data as Service[],
      professionals: professionals.data as ProfessionalWithDetails[],
      gallery: gallery.data as GalleryItem[],
      dbAvailable: true,
    };
  } catch (err) {
    console.error("[site-data]", err);
    return { settings: FALLBACK_SETTINGS, hours: FALLBACK_HOURS, services: [], professionals: [], gallery: [], dbAvailable: false };
  }
}

export function fullAddress(s: BusinessSettings) {
  return [s.address_street, s.address_district, `${s.address_city} - ${s.address_state}`].filter(Boolean).join(", ");
}

export function mapsQuery(s: BusinessSettings) {
  if (s.latitude != null && s.longitude != null) return `${s.latitude},${s.longitude}`;
  return `${s.business_name}, ${fullAddress(s)}`;
}
