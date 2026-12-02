import { ok, readJson, route, fromDbError } from "@/lib/api";
import { getStaff, requireManager } from "@/lib/auth";
import { createPublicClient } from "@/lib/supabase/server";
import { serviceSchema } from "@/lib/validation";
import { revalidateSite } from "@/lib/revalidate";

/** GET /api/services — serviços ativos (?all=1 para equipe: inclui inativos). */
export const GET = route(async (req) => {
  const all = new URL(req.url).searchParams.get("all") === "1";
  const staff = all ? await getStaff(req) : null;
  const db = staff ? staff.db : createPublicClient();
  let q = db.from("services").select("*").order("display_order").order("name");
  if (!staff) q = q.eq("is_active", true);
  const { data, error } = await q;
  if (error) throw fromDbError(error);
  return ok(data);
});

/** POST /api/services — cadastra serviço (gerente/dono). */
export const POST = route(async (req) => {
  const staff = await requireManager(req);
  const body = serviceSchema.parse(await readJson(req));
  const { data, error } = await staff.db.from("services").insert(body).select("*").single();
  if (error) throw fromDbError(error);
  revalidateSite();
  return ok(data, 201);
});
