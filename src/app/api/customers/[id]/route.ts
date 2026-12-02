import { ApiError, assertUuid, ok, readJson, route, fromDbError } from "@/lib/api";
import { requireManager, requireStaff } from "@/lib/auth";
import { customerUpdateSchema } from "@/lib/validation";

type Ctx = { params: Promise<{ id: string }> };

/** GET /api/customers/:id — cliente com histórico de agendamentos. */
export const GET = route<Ctx>(async (req, { params }) => {
  const { id } = await params;
  assertUuid(id);
  const staff = await requireStaff(req);
  const { data, error } = await staff.db
    .from("customers")
    .select("*, appointments(id, starts_at, status, price_cents, paid_amount_cents, services(name), professionals(name))")
    .eq("id", id)
    .order("starts_at", { referencedTable: "appointments", ascending: false })
    .maybeSingle();
  if (error) throw fromDbError(error);
  if (!data) throw new ApiError(404, "NOT_FOUND", "Cliente não encontrado.");
  return ok(data);
});

/** PUT /api/customers/:id (gerente/dono) */
export const PUT = route<Ctx>(async (req, { params }) => {
  const { id } = await params;
  assertUuid(id);
  const staff = await requireManager(req);
  const body = customerUpdateSchema.parse(await readJson(req));
  const { data, error } = await staff.db.from("customers").update(body).eq("id", id).select("*").maybeSingle();
  if (error) throw fromDbError(error);
  if (!data) throw new ApiError(404, "NOT_FOUND", "Cliente não encontrado.");
  return ok(data);
});

/** DELETE /api/customers/:id — exclui o cliente e seu histórico (direito de exclusão LGPD). */
export const DELETE = route<Ctx>(async (req, { params }) => {
  const { id } = await params;
  assertUuid(id);
  const staff = await requireManager(req);
  const { data, error } = await staff.db.from("customers").delete().eq("id", id).select("id").maybeSingle();
  if (error) throw fromDbError(error);
  if (!data) throw new ApiError(404, "NOT_FOUND", "Cliente não encontrado.");
  return ok({ id });
});
