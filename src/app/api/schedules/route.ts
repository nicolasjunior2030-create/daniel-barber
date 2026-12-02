import { ok, readJson, route, fromDbError, assertUuid } from "@/lib/api";
import { requireManager } from "@/lib/auth";
import { createPublicClient } from "@/lib/supabase/server";
import { schedulesSchema } from "@/lib/validation";
import { replaceSchedules } from "@/lib/admin-ops";
import { revalidateSite } from "@/lib/revalidate";

/** GET /api/schedules[?professional_id=] — grade semanal da barbearia ou de um profissional. */
export const GET = route(async (req) => {
  const pid = new URL(req.url).searchParams.get("professional_id");
  const db = createPublicClient();
  let q = db.from("schedules").select("*").order("weekday");
  if (pid) {
    assertUuid(pid);
    q = q.eq("professional_id", pid);
  } else q = q.is("professional_id", null);
  const { data, error } = await q;
  if (error) throw fromDbError(error);
  return ok(data);
});

/** PUT /api/schedules — substitui a grade semanal (gerente/dono). */
export const PUT = route(async (req) => {
  const staff = await requireManager(req);
  const body = schedulesSchema.parse(await readJson(req));
  await replaceSchedules(staff.db, body.professional_id, body.days);
  let q = staff.db.from("schedules").select("*").order("weekday");
  q = body.professional_id ? q.eq("professional_id", body.professional_id) : q.is("professional_id", null);
  const { data, error } = await q;
  if (error) throw fromDbError(error);
  revalidateSite();
  return ok(data);
});
