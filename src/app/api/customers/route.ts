import { ok, route, fromDbError } from "@/lib/api";
import { requireStaff } from "@/lib/auth";

/**
 * GET /api/customers?q=&page=&page_size= — clientes com total de agendamentos (equipe).
 */
export const GET = route(async (req) => {
  const staff = await requireStaff(req);
  const sp = new URL(req.url).searchParams;
  const page = Math.max(1, Number(sp.get("page")) || 1);
  const size = Math.min(100, Math.max(1, Number(sp.get("page_size")) || 30));
  const q = sp.get("q")?.replace(/[%_,().*\\]/g, " ").trim().slice(0, 60);

  let query = staff.db
    .from("customers")
    .select("id, name, phone, email, notes, created_at, appointments(count)", { count: "exact" })
    .order("name")
    .range((page - 1) * size, page * size - 1);
  if (q) {
    const digits = q.replace(/\D/g, "");
    query = query.or([`name.ilike.%${q}%`, ...(digits.length >= 3 ? [`phone.ilike.%${digits}%`] : [])].join(","));
  }
  const { data, error, count } = await query;
  if (error) throw fromDbError(error);
  const items = (data || []).map(({ appointments, ...c }) => ({
    ...c,
    appointments_count: (appointments as unknown as { count: number }[])?.[0]?.count ?? 0,
  }));
  return ok({ items, total: count ?? 0, page, page_size: size });
});
