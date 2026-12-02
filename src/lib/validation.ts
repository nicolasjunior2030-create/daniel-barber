import { z } from "zod";
import { isValidDateString } from "@/lib/time";
import { normalizeBrPhone } from "@/lib/format";

/** Remove caracteres de controle e espaços extras (sanitização de texto livre). */
const clean = (s: string) =>
  s
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/[<>]/g, "")
    .trim();

export const text = (max: number) => z.string().max(max * 2).transform(clean).pipe(z.string().max(max));
export const requiredText = (min: number, max: number) =>
  z.string().max(max * 2).transform(clean).pipe(z.string().min(min, `Mínimo de ${min} caracteres`).max(max));
export const optionalText = (max: number) =>
  z
    .union([z.string(), z.null()])
    .optional()
    .transform((v) => (v == null ? null : clean(v) || null))
    .pipe(z.string().max(max).nullable());

export const uuid = z.uuid("Identificador inválido");
export const dateStr = z.string().refine(isValidDateString, "Data inválida (use AAAA-MM-DD)");
export const timeStr = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d(:00)?$/, "Horário inválido (use HH:MM)");
export const priceCents = z.number().int().min(0).max(10_000_000).nullable();
export const url = z
  .union([z.url().max(500).refine((u) => /^https?:\/\//.test(u), "URL inválida"), z.null(), z.literal("")])
  .optional()
  .transform((v) => (v ? v : null));
export const instagram = z
  .union([z.string(), z.null()])
  .optional()
  .transform((v) => (v ? v.replace(/^@/, "").trim() || null : null))
  .pipe(z.string().regex(/^[A-Za-z0-9._]{1,30}$/, "Usuário do Instagram inválido").nullable());

export const phoneBr = z
  .string()
  .max(30)
  .transform((v, ctx) => {
    const n = normalizeBrPhone(v);
    if (!n) {
      ctx.addIssue({ code: "custom", message: "Informe um telefone válido com DDD" });
      return z.NEVER;
    }
    return n;
  });

// ---------------------------------------------------------------- agendamento
export const bookingSchema = z.object({
  service_id: uuid,
  professional_id: uuid,
  starts_at: z.iso.datetime({ offset: true }),
  customer_name: requiredText(2, 80),
  customer_phone: phoneBr,
  customer_notes: optionalText(500),
  // honeypot anti-bot: precisa vir vazio
  website: z.string().max(200).optional(),
});

export const adminBookingSchema = bookingSchema.extend({
  status: z.enum(["pending", "confirmed"]).default("confirmed"),
  source: z.enum(["admin", "whatsapp"]).default("admin"),
});

export const rescheduleSchema = z.object({
  starts_at: z.iso.datetime({ offset: true }),
});

export const appointmentUpdateSchema = z
  .object({
    status: z.enum(["pending", "confirmed", "completed", "cancelled", "no_show"]),
    starts_at: z.iso.datetime({ offset: true }),
    professional_id: uuid,
    service_id: uuid,
    price_cents: priceCents,
    paid_amount_cents: priceCents,
    payment_method: z.enum(["dinheiro", "pix", "credito", "debito", "outro"]).nullable(),
    internal_notes: optionalText(1000),
    cancel_reason: optionalText(300),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, "Nada para atualizar");

export const availabilityQuery = z.object({
  date: dateStr,
  professional_id: uuid,
  service_id: uuid,
});

// ---------------------------------------------------------------- cadastros
const scheduleDay = z
  .object({
    weekday: z.number().int().min(0).max(6),
    is_open: z.boolean(),
    open_time: timeStr.nullable().optional(),
    close_time: timeStr.nullable().optional(),
    break_start: timeStr.nullable().optional(),
    break_end: timeStr.nullable().optional(),
    note: optionalText(120),
  })
  .superRefine((d, ctx) => {
    if (d.is_open) {
      if (!d.open_time || !d.close_time) ctx.addIssue({ code: "custom", message: "Informe abertura e fechamento", path: ["open_time"] });
      else if (d.open_time >= d.close_time) ctx.addIssue({ code: "custom", message: "Fechamento deve ser após a abertura", path: ["close_time"] });
    }
    if (Boolean(d.break_start) !== Boolean(d.break_end)) {
      ctx.addIssue({ code: "custom", message: "Informe início e fim do intervalo", path: ["break_start"] });
    } else if (d.break_start && d.break_end) {
      if (d.break_start >= d.break_end) ctx.addIssue({ code: "custom", message: "Intervalo inválido", path: ["break_end"] });
      if (d.is_open && d.open_time && d.close_time && (d.break_start < d.open_time || d.break_end > d.close_time)) {
        ctx.addIssue({ code: "custom", message: "O intervalo deve estar dentro do expediente", path: ["break_start"] });
      }
    }
  });

export const schedulesSchema = z.object({
  professional_id: uuid.nullable(),
  // lista vazia para profissional = seguir horário da barbearia
  days: z.array(scheduleDay).max(7).refine((d) => new Set(d.map((x) => x.weekday)).size === d.length, "Dias repetidos"),
});

export const professionalServiceSchema = z.object({
  service_id: uuid,
  price_cents: priceCents.optional().default(null),
  duration_minutes: z.number().int().min(5).max(480).nullable().optional().default(null),
});

export const professionalSchema = z.object({
  name: requiredText(2, 80),
  slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Slug inválido").max(80).optional(),
  role_title: optionalText(80),
  bio: optionalText(1200),
  specialties: z.array(requiredText(1, 40)).max(12).default([]),
  photo_url: url,
  instagram,
  is_active: z.boolean().default(true),
  display_order: z.number().int().min(0).max(9999).default(0),
  services: z.array(professionalServiceSchema).max(100).optional(),
  schedules: z.array(scheduleDay).max(7).optional(),
});

export const serviceSchema = z.object({
  name: requiredText(2, 80),
  description: optionalText(600),
  category: optionalText(40),
  duration_minutes: z.number().int().min(5).max(480),
  price_cents: priceCents,
  is_active: z.boolean().default(true),
  display_order: z.number().int().min(0).max(9999).default(0),
});

export const galleryCategory = z.enum(["degrade", "social", "tesoura", "barba", "infantil", "outros"]);

export const galleryUpdateSchema = z
  .object({
    title: optionalText(120),
    description: optionalText(500),
    category: galleryCategory,
    professional_id: uuid.nullable(),
    is_published: z.boolean(),
    display_order: z.number().int().min(0).max(9999),
  })
  .partial();

export const blockedTimeSchema = z
  .object({
    professional_id: uuid.nullable(),
    starts_at: z.iso.datetime({ offset: true }),
    ends_at: z.iso.datetime({ offset: true }),
    reason: optionalText(200),
  })
  .refine((b) => new Date(b.ends_at) > new Date(b.starts_at), { message: "O fim deve ser após o início", path: ["ends_at"] });

export const customerUpdateSchema = z
  .object({
    name: requiredText(2, 80),
    phone: phoneBr,
    email: z.union([z.email().max(120), z.literal(""), z.null()]).transform((v) => v || null),
    notes: optionalText(1000),
  })
  .partial();

export const settingsSchema = z
  .object({
    business_name: requiredText(2, 80),
    tagline: text(120),
    about_text: optionalText(2000),
    address_street: text(160),
    address_reference: optionalText(160),
    address_district: optionalText(80),
    address_city: text(80),
    address_state: z.string().regex(/^[A-Z]{2}$/, "UF inválida"),
    address_postal_code: z
      .union([z.string().regex(/^\d{5}-?\d{3}$/, "CEP inválido"), z.literal(""), z.null()])
      .transform((v) => v || null),
    latitude: z.number().min(-90).max(90).nullable(),
    longitude: z.number().min(-180).max(180).nullable(),
    whatsapp: z.string().transform((v) => v.replace(/\D/g, "")).pipe(z.string().regex(/^\d{12,13}$/, "Use DDI + DDD + número, ex.: 5584988050331")),
    phone: z
      .union([z.string(), z.null()])
      .transform((v) => (v ? v.replace(/\D/g, "") || null : null))
      .pipe(z.string().regex(/^\d{10,15}$/, "Telefone inválido").nullable()),
    email: z.union([z.email().max(120), z.literal(""), z.null()]).transform((v) => v || null),
    instagram,
    hero_image_url: url,
    about_image_url: url,
    slot_interval_minutes: z.union([z.literal(5), z.literal(10), z.literal(15), z.literal(20), z.literal(30), z.literal(60)]),
    min_advance_minutes: z.number().int().min(0).max(10080),
    max_advance_days: z.number().int().min(1).max(365),
    cancel_min_hours: z.number().int().min(0).max(168),
    allow_customer_cancel: z.boolean(),
    allow_customer_reschedule: z.boolean(),
    auto_confirm: z.boolean(),
    booking_enabled: z.boolean(),
  })
  .partial();

export const loginSchema = z.object({
  email: z.email("E-mail inválido").max(200),
  password: z.string().min(6, "Senha inválida").max(200),
});
