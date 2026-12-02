import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { z } from "zod";
import { fromDbError } from "@/lib/api";
import type { professionalSchema } from "@/lib/validation";

type ProfessionalInput = z.infer<typeof professionalSchema>;
type DayInput = NonNullable<ProfessionalInput["schedules"]>[number];

/** Substitui os serviços vinculados a um profissional (transação única no banco). */
export async function replaceProfessionalServices(db: SupabaseClient, professionalId: string, services: NonNullable<ProfessionalInput["services"]>) {
  const unique = new Map(services.map((s) => [s.service_id, s]));
  const { error } = await db.rpc("replace_professional_services", {
    p_professional_id: professionalId,
    p_services: [...unique.values()].map((s) => ({
      service_id: s.service_id,
      price_cents: s.price_cents ?? null,
      duration_minutes: s.duration_minutes ?? null,
    })),
  });
  if (error) throw fromDbError(error);
}

const normTime = (t: string | null | undefined) => (t ? t.slice(0, 5) : null);

/** Substitui a grade semanal (da barbearia se professionalId = null), em transação única. */
export async function replaceSchedules(db: SupabaseClient, professionalId: string | null, days: DayInput[]) {
  const { error } = await db.rpc("replace_schedules", {
    p_professional_id: professionalId,
    p_days: days.map((d) => ({
      weekday: d.weekday,
      is_open: d.is_open,
      open_time: d.is_open ? normTime(d.open_time) : null,
      close_time: d.is_open ? normTime(d.close_time) : null,
      break_start: d.is_open ? normTime(d.break_start) : null,
      break_end: d.is_open ? normTime(d.break_end) : null,
      note: d.note ?? null,
    })),
  });
  if (error) throw fromDbError(error);
}

export const PROFESSIONAL_SELECT = "*, professional_services(*), schedules(*)";

export const APPOINTMENT_SELECT =
  "*, customers(id, name, phone), professionals(id, name), services(id, name, duration_minutes)";
