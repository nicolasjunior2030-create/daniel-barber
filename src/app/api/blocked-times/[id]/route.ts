import { ApiError, assertUuid, ok, route, fromDbError } from "@/lib/api";
import { requireStaff } from "@/lib/auth";

type Ctx = { params: Promise<{ id: string }> };

/** DELETE /api/blocked-times/:id */
export const DELETE = route<Ctx>(async (req, { params }) => {
  const { id } = await params;
  assertUuid(id);
  const staff = await requireStaff(req);
  const { data, error } = await staff.db.from("blocked_times").delete().eq("id", id).select("id").maybeSingle();
  if (error) throw fromDbError(error);
  if (!data) throw new ApiError(404, "NOT_FOUND", "Bloqueio não encontrado ou sem permissão.");
  return ok({ id });
});
