import { ok, readJson, route, fromDbError } from "@/lib/api";
import { requireManager } from "@/lib/auth";
import { createPublicClient } from "@/lib/supabase/server";
import { settingsSchema } from "@/lib/validation";
import { revalidateSite } from "@/lib/revalidate";

/** GET /api/settings — dados públicos da empresa, horários e regras de agendamento. */
export const GET = route(async () => {
  const db = createPublicClient();
  const [settings, hours] = await Promise.all([
    db.from("business_settings").select("*").eq("id", 1).single(),
    db.from("schedules").select("weekday, is_open, open_time, close_time, break_start, break_end, note").is("professional_id", null).order("weekday"),
  ]);
  if (settings.error) throw fromDbError(settings.error);
  if (hours.error) throw fromDbError(hours.error);
  return ok({ ...settings.data, business_hours: hours.data });
});

/** PUT /api/settings — atualiza dados da empresa (gerente/dono). */
export const PUT = route(async (req) => {
  const staff = await requireManager(req);
  const body = settingsSchema.parse(await readJson(req));
  const { data, error } = await staff.db.from("business_settings").update(body).eq("id", 1).select("*").single();
  if (error) throw fromDbError(error);
  revalidateSite();
  return ok(data);
});
