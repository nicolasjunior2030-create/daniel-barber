"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { ArrowUpRight, CalendarCheck2, Coins, Users, CalendarClock } from "lucide-react";
import { formatPhone, formatPrice } from "@/lib/format";
import { addDays, formatDateTime, toLocalDateString, toLocalMinutes, minutesToTime } from "@/lib/time";
import { api } from "./api";
import { useMe } from "./AdminShell";
import { StatusBadge } from "./StatusBadge";
import type { Stats } from "./types";
import { Card, Empty, inputCls, PageTitle, Skeleton } from "./ui";

export function Dashboard() {
  const { me, timezone } = useMe();
  const today = toLocalDateString(new Date(), timezone);
  const [from, setFrom] = useState(addDays(today, -29));
  const [to, setTo] = useState(today);
  const key = `${from}|${to}`;
  const [res, setRes] = useState<{ key: string; stats: Stats | null; error: string | null } | null>(null);

  useEffect(() => {
    api<Stats>(`/api/admin/stats?from=${from}&to=${to}`)
      .then((s) => setRes({ key, stats: s, error: null }))
      .catch((e) => setRes({ key, stats: null, error: e.message }));
  }, [key, from, to]);
  const stats = res?.key === key ? res.stats : null;
  const error = res?.key === key ? res.error : null;

  const time = (iso: string) => minutesToTime(toLocalMinutes(new Date(iso), timezone));
  const maxService = Math.max(1, ...(stats?.top_services.map((s) => s.count) ?? [1]));

  const kpis = stats
    ? [
        { label: "Agendamentos hoje", value: stats.today.filter((a) => a.status !== "cancelled").length, icon: CalendarCheck2 },
        { label: "No período", value: stats.appointments_total, icon: CalendarClock },
        { label: "Clientes cadastrados", value: stats.customers_total, icon: Users },
        { label: "Faturamento registrado", value: formatPrice(stats.revenue_cents), icon: Coins, hint: `${stats.paid_appointments} pagamento(s) registrado(s)` },
      ]
    : [];

  return (
    <div>
      <PageTitle
        title={`Olá, ${me.name.split(" ")[0]}.`}
        subtitle={me.role === "barber" ? "Seus números e sua agenda." : "Resumo da barbearia."}
        actions={
          <div className="flex items-center gap-2 text-xs text-mist">
            <input type="date" value={from} max={to} onChange={(e) => e.target.value && setFrom(e.target.value)} className={inputCls + " w-auto"} aria-label="Início do período" />
            até
            <input type="date" value={to} min={from} onChange={(e) => e.target.value && setTo(e.target.value)} className={inputCls + " w-auto"} aria-label="Fim do período" />
          </div>
        }
      />
      {error && <p className="mb-6 rounded-xl border border-danger/30 p-4 text-sm text-danger">{error}</p>}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {!stats
          ? Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28" />)
          : kpis.map((k, i) => (
              <motion.div key={k.label} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }}>
                <Card className="h-full">
                  <k.icon className="size-4 text-gold" />
                  <p className="mt-3 font-display text-3xl sm:text-4xl">{k.value}</p>
                  <p className="mt-1 text-[0.68rem] uppercase tracking-[0.15em] text-mist">{k.label}</p>
                  {k.hint && <p className="mt-1 text-[0.68rem] text-mist/70">{k.hint}</p>}
                </Card>
              </motion.div>
            ))}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.3fr_1fr]">
        <Card>
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl">Agenda de hoje</h2>
            <Link href="/admin/agendamentos" className="inline-flex items-center gap-1 text-xs text-gold hover:underline">
              Ver tudo <ArrowUpRight className="size-3.5" />
            </Link>
          </div>
          <div className="mt-4">
            {!stats ? (
              <Skeleton className="h-40" />
            ) : stats.today.length === 0 ? (
              <Empty>Nenhum agendamento para hoje.</Empty>
            ) : (
              <ul className="divide-y divide-white/5">
                {stats.today.map((a) => (
                  <li key={a.id} className="flex items-center gap-4 py-3">
                    <span className="w-14 font-display text-2xl tabular-nums text-gold-soft">{time(a.starts_at)}</span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm">{a.customers?.name}</p>
                      <p className="truncate text-xs text-mist">
                        {a.services?.name} · {a.professionals?.name}
                      </p>
                    </div>
                    <StatusBadge status={a.status} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Card>

        <Card>
          <h2 className="font-display text-2xl">Próximos atendimentos</h2>
          <div className="mt-4">
            {!stats ? (
              <Skeleton className="h-40" />
            ) : stats.upcoming.length === 0 ? (
              <Empty>Sem próximos atendimentos.</Empty>
            ) : (
              <ul className="space-y-3">
                {stats.upcoming.map((a) => (
                  <li key={a.id} className="rounded-xl border border-white/5 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm first-letter:uppercase">{formatDateTime(a.starts_at, timezone)}</p>
                      <StatusBadge status={a.status} />
                    </div>
                    <p className="mt-1 text-xs text-mist">
                      {a.customers?.name} · {formatPhone(a.customers?.phone)} · {a.services?.name} · {a.professionals?.name}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Card>
          <h2 className="font-display text-2xl">Serviços mais agendados</h2>
          <div className="mt-5 space-y-4">
            {!stats ? (
              <Skeleton className="h-32" />
            ) : stats.top_services.length === 0 ? (
              <Empty>Sem dados no período.</Empty>
            ) : (
              stats.top_services.map((s) => (
                <div key={s.id}>
                  <div className="flex justify-between text-sm">
                    <span>{s.name}</span>
                    <span className="tabular-nums text-mist">{s.count}</span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/5">
                    <motion.div className="h-full rounded-full bg-gradient-to-r from-gold-deep to-gold-soft" initial={{ width: 0 }} animate={{ width: `${(s.count / maxService) * 100}%` }} transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }} />
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>

        <Card>
          <h2 className="font-display text-2xl">Por profissional</h2>
          {!stats ? (
            <Skeleton className="mt-4 h-32" />
          ) : stats.by_professional.length === 0 ? (
            <div className="mt-4">
              <Empty>Sem dados no período.</Empty>
            </div>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-[0.65rem] uppercase tracking-[0.15em] text-mist">
                    <th className="py-2 font-medium">Profissional</th>
                    <th className="py-2 text-right font-medium">Agend.</th>
                    <th className="py-2 text-right font-medium">Concl.</th>
                    <th className="py-2 text-right font-medium">Canc.</th>
                    <th className="py-2 text-right font-medium">Faturado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {stats.by_professional.map((p) => (
                    <tr key={p.id}>
                      <td className="py-2.5">{p.name}</td>
                      <td className="py-2.5 text-right tabular-nums">{p.total}</td>
                      <td className="py-2.5 text-right tabular-nums">{p.completed}</td>
                      <td className="py-2.5 text-right tabular-nums">{p.cancelled}</td>
                      <td className="py-2.5 text-right tabular-nums text-gold-soft">{formatPrice(p.revenue_cents)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
