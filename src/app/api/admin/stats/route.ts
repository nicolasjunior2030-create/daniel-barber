import { ok, route, fromDbError } from "@/lib/api";
import { requireStaff } from "@/lib/auth";
import { APPOINTMENT_SELECT } from "@/lib/admin-ops";
import { addDays, toLocalDateString, zonedToUtc } from "@/lib/time";
import { dateStr } from "@/lib/validation";

type Row = {
  status: string;
  starts_at: string;
  price_cents: number | null;
  paid_amount_cents: number | null;
  service_id: string;
  professional_id: string;
  services: { name: string } | null;
  professionals: { name: string } | null;
};

/**
 * GET /api/admin/stats?from=AAAA-MM-DD&to=AAAA-MM-DD — indicadores do painel.
 * Padrão: últimos 30 dias. Barbeiros recebem apenas os próprios números (RLS).
 */
export const GET = route(async (req) => {
  const staff = await requireStaff(req);
  const { data: s } = await staff.db.from("business_settings").select("timezone").eq("id", 1).single();
  const tz = s?.timezone || "America/Fortaleza";
  const sp = new URL(req.url).searchParams;
  const today = toLocalDateString(new Date(), tz);
  const to = sp.get("to") ? dateStr.parse(sp.get("to")) : today;
  const from = sp.get("from") ? dateStr.parse(sp.get("from")) : addDays(to, -29);

  const rangeStart = zonedToUtc(from, 0, tz).toISOString();
  const rangeEnd = zonedToUtc(addDays(to, 1), 0, tz).toISOString();
  const dayStart = zonedToUtc(today, 0, tz).toISOString();
  const dayEnd = zonedToUtc(addDays(today, 1), 0, tz).toISOString();

  const [range, todayList, upcoming, customers] = await Promise.all([
    staff.db
      .from("appointments")
      .select("status, starts_at, price_cents, paid_amount_cents, service_id, professional_id, services(name), professionals(name)")
      .gte("starts_at", rangeStart)
      .lt("starts_at", rangeEnd)
      .limit(10000),
    staff.db.from("appointments").select(APPOINTMENT_SELECT).gte("starts_at", dayStart).lt("starts_at", dayEnd).order("starts_at"),
    staff.db
      .from("appointments")
      .select(APPOINTMENT_SELECT)
      .gte("starts_at", new Date().toISOString())
      .in("status", ["pending", "confirmed"])
      .order("starts_at")
      .limit(8),
    staff.db.from("customers").select("id", { count: "exact", head: true }),
  ]);
  for (const r of [range, todayList, upcoming, customers]) if (r.error) throw fromDbError(r.error);

  const rows = (range.data || []) as unknown as Row[];
  const statusCounts: Record<string, number> = { pending: 0, confirmed: 0, completed: 0, cancelled: 0, no_show: 0 };
  const services = new Map<string, { name: string; count: number }>();
  const pros = new Map<string, { name: string; total: number; completed: number; cancelled: number; revenue_cents: number }>();
  let revenue = 0;
  let paidCount = 0;

  for (const r of rows) {
    statusCounts[r.status] = (statusCounts[r.status] || 0) + 1;
    const p = pros.get(r.professional_id) || { name: r.professionals?.name || "—", total: 0, completed: 0, cancelled: 0, revenue_cents: 0 };
    p.total++;
    if (r.status === "completed") p.completed++;
    if (r.status === "cancelled") p.cancelled++;
    if (r.paid_amount_cents != null) {
      p.revenue_cents += r.paid_amount_cents;
      revenue += r.paid_amount_cents;
      paidCount++;
    }
    pros.set(r.professional_id, p);
    if (r.status !== "cancelled") {
      const sv = services.get(r.service_id) || { name: r.services?.name || "—", count: 0 };
      sv.count++;
      services.set(r.service_id, sv);
    }
  }

  return ok({
    period: { from, to },
    today: todayList.data,
    upcoming: upcoming.data,
    customers_total: customers.count ?? 0,
    appointments_total: rows.length,
    status_counts: statusCounts,
    revenue_cents: revenue,
    paid_appointments: paidCount,
    top_services: [...services.entries()].map(([id, v]) => ({ id, ...v })).sort((a, b) => b.count - a.count).slice(0, 8),
    by_professional: [...pros.entries()].map(([id, v]) => ({ id, ...v })).sort((a, b) => b.total - a.total),
  });
});
