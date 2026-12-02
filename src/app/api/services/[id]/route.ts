import { ApiError, assertUuid, ok, readJson, route, fromDbError } from "@/lib/api";
import { getStaff, requireManager } from "@/lib/auth";
import { createPublicClient } from "@/lib/supabase/server";
import { serviceSchema } from "@/lib/validation";
import { revalidateSite } from "@/lib/revalidate";

type Ctx = { params: Promise<{ id: string }> };

export const GET = route<Ctx>(async (req, { params }) => {
  const { id } = await params;
  assertUuid(id);
  const staff = await getStaff(req);
  const db = staff ? staff.db : createPublicClient();
  const { data, error } = await db.from("services").select("*").eq("id", id).maybeSingle();
  if (error) throw fromDbError(error);
  if (!data) throw new ApiError(404, "NOT_FOUND", "Serviço não encontrado.");
  return ok(data);
});

export const PUT = route<Ctx>(async (req, { params }) => {
  const { id } = await params;
  assertUuid(id);
  const staff = await requireManager(req);
  const body = serviceSchema.partial().parse(await readJson(req));
  const { data, error } = await staff.db.from("services").update(body).eq("id", id).select("*").maybeSingle();
  if (error) throw fromDbError(error);
  if (!data) throw new ApiError(404, "NOT_FOUND", "Serviço não encontrado.");
  revalidateSite();
  return ok(data);
});

/** DELETE — se houver agendamentos com o serviço, retorna 409 (desative-o). */
export const DELETE = route<Ctx>(async (req, { params }) => {
  const { id } = await params;
  assertUuid(id);
  const staff = await requireManager(req);
  const { data, error } = await staff.db.from("services").delete().eq("id", id).select("id").maybeSingle();
  if (error) {
    if (error.code === "23503") {
      throw new ApiError(409, "HAS_APPOINTMENTS", "Este serviço possui agendamentos no histórico. Desative-o em vez de excluir.");
    }
    throw fromDbError(error);
  }
  if (!data) throw new ApiError(404, "NOT_FOUND", "Serviço não encontrado.");
  revalidateSite();
  return ok({ id });
});
