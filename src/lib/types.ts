export type AppointmentStatus = "pending" | "confirmed" | "completed" | "cancelled" | "no_show";
export type AdminRole = "owner" | "manager" | "barber";
export type GalleryCategory = "degrade" | "social" | "tesoura" | "barba" | "infantil" | "outros";

export type BusinessSettings = {
  id: number;
  business_name: string;
  tagline: string;
  about_text: string | null;
  address_street: string;
  address_reference: string | null;
  address_district: string | null;
  address_city: string;
  address_state: string;
  address_postal_code: string | null;
  latitude: number | null;
  longitude: number | null;
  whatsapp: string;
  phone: string | null;
  email: string | null;
  instagram: string | null;
  hero_image_url: string | null;
  about_image_url: string | null;
  timezone: string;
  slot_interval_minutes: number;
  min_advance_minutes: number;
  max_advance_days: number;
  cancel_min_hours: number;
  allow_customer_cancel: boolean;
  allow_customer_reschedule: boolean;
  auto_confirm: boolean;
  booking_enabled: boolean;
  updated_at?: string;
};

export type Schedule = {
  id?: string;
  professional_id: string | null;
  weekday: number;
  is_open: boolean;
  open_time: string | null;
  close_time: string | null;
  break_start: string | null;
  break_end: string | null;
  note: string | null;
};

export type Service = {
  id: string;
  name: string;
  description: string | null;
  category: string | null;
  duration_minutes: number;
  price_cents: number | null;
  is_active: boolean;
  display_order: number;
};

export type ProfessionalService = {
  professional_id: string;
  service_id: string;
  price_cents: number | null;
  duration_minutes: number | null;
};

export type Professional = {
  id: string;
  slug: string;
  name: string;
  role_title: string | null;
  bio: string | null;
  specialties: string[];
  photo_url: string | null;
  instagram: string | null;
  is_active: boolean;
  display_order: number;
};

export type ProfessionalWithDetails = Professional & {
  professional_services: ProfessionalService[];
  schedules: Schedule[];
};

export type GalleryItem = {
  id: string;
  image_url: string;
  storage_path: string | null;
  title: string | null;
  description: string | null;
  category: GalleryCategory;
  professional_id: string | null;
  width: number | null;
  height: number | null;
  is_published: boolean;
  display_order: number;
  created_at: string;
};

export type Customer = {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  notes: string | null;
  created_at: string;
};

export type Appointment = {
  id: string;
  customer_id: string;
  professional_id: string;
  service_id: string;
  starts_at: string;
  ends_at: string;
  status: AppointmentStatus;
  price_cents: number | null;
  paid_amount_cents: number | null;
  payment_method: string | null;
  customer_notes: string | null;
  internal_notes: string | null;
  source: "site" | "admin" | "whatsapp";
  cancel_reason: string | null;
  cancelled_at: string | null;
  confirmed_at: string | null;
  created_at: string;
};

export type BlockedTime = {
  id: string;
  professional_id: string | null;
  starts_at: string;
  ends_at: string;
  reason: string | null;
  created_at: string;
};

export type Slot = {
  time: string; // HH:MM no fuso da barbearia
  starts_at: string; // ISO UTC
  available: boolean;
};

export type ApiSuccess<T> = { ok: true; data: T };
export type ApiFailure = { ok: false; error: { code: string; message: string; details?: unknown } };
export type ApiResponse<T> = ApiSuccess<T> | ApiFailure;
