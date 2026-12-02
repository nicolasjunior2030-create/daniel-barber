"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { cn } from "@/components/ui/cn";
import { resolveDayWindow } from "@/lib/availability";
import { addDays, MONTH_NAMES, toLocalDateString, WEEKDAY_SHORT, weekdayOf } from "@/lib/time";
import type { Schedule, Slot } from "@/lib/types";

type Props = {
  serviceId: string;
  professionalId: string;
  businessHours: Schedule[];
  professionalSchedules: Schedule[];
  timezone: string;
  maxAdvanceDays: number;
  date: string | null;
  onDateChange: (d: string) => void;
  value: Slot | null;
  onChange: (s: Slot | null) => void;
};

type AvailabilityData = { open: boolean; reason?: string; slots: Slot[] };

const REASONS: Record<string, string> = {
  closed: "A barbearia não abre neste dia.",
  professional_off: "Este profissional não atende neste dia.",
  past: "Data no passado.",
  too_far: "Data além do período liberado para agendamento.",
};

export function SlotPicker(p: Props) {
  const today = useMemo(() => toLocalDateString(new Date(), p.timezone), [p.timezone]);
  const days = useMemo(
    () =>
      Array.from({ length: p.maxAdvanceDays + 1 }, (_, i) => {
        const d = addDays(today, i);
        const { window } = resolveDayWindow(weekdayOf(d), p.businessHours, p.professionalSchedules);
        return { date: d, enabled: Boolean(window) };
      }),
    [today, p.maxAdvanceDays, p.businessHours, p.professionalSchedules],
  );

  const [reload, setReload] = useState(0);
  // resultado associado à consulta que o gerou: enquanto a chave não bate, está carregando
  const [result, setResult] = useState<{ key: string; data: AvailabilityData | null; error: string | null } | null>(null);
  const strip = useRef<HTMLDivElement>(null);
  const { date, onDateChange, onChange } = p;

  // escolhe automaticamente o primeiro dia disponível
  useEffect(() => {
    if (!date || !days.some((d) => d.date === date && d.enabled)) {
      const first = days.find((d) => d.enabled);
      if (first) onDateChange(first.date);
    }
  }, [days, date, onDateChange]);

  const key = date ? `${date}|${p.professionalId}|${p.serviceId}|${reload}` : "";
  useEffect(() => {
    if (!date) return;
    const ctrl = new AbortController();
    const qs = new URLSearchParams({ date, professional_id: p.professionalId, service_id: p.serviceId });
    fetch(`/api/availability?${qs}`, { signal: ctrl.signal, cache: "no-store" })
      .then((r) => r.json())
      .then((j) => {
        if (!j.ok) throw new Error(j.error?.message || "Erro ao buscar horários");
        setResult({ key, data: j.data, error: null });
      })
      .catch((e) => {
        if (e.name !== "AbortError") setResult({ key, data: null, error: e.message || "Erro ao buscar horários" });
      });
    return () => ctrl.abort();
  }, [key, date, p.professionalId, p.serviceId]);
  const loading = Boolean(date) && result?.key !== key;
  const data = !loading ? (result?.data ?? null) : null;
  const error = !loading ? (result?.error ?? null) : null;

  const groups = useMemo(() => {
    const slots = data?.slots ?? [];
    const g = [
      { label: "Manhã", items: slots.filter((s) => s.time < "12:00") },
      { label: "Tarde", items: slots.filter((s) => s.time >= "12:00" && s.time < "18:00") },
      { label: "Noite", items: slots.filter((s) => s.time >= "18:00") },
    ];
    return g.filter((x) => x.items.length);
  }, [data]);
  const anyAvailable = data?.slots.some((s) => s.available);

  const scroll = (dir: number) => strip.current?.scrollBy({ left: dir * 320, behavior: "smooth" });
  const monthLabel = date ? `${MONTH_NAMES[Number(date.slice(5, 7)) - 1]} ${date.slice(0, 4)}` : "";

  return (
    <div>
      <div className="flex items-center justify-between">
        <p className="text-sm capitalize text-silver">{monthLabel}</p>
        <div className="flex gap-2">
          <button type="button" onClick={() => scroll(-1)} className="grid size-9 place-items-center rounded-full border border-white/10 hover:border-gold" aria-label="Dias anteriores">
            <ChevronLeft className="size-4" />
          </button>
          <button type="button" onClick={() => scroll(1)} className="grid size-9 place-items-center rounded-full border border-white/10 hover:border-gold" aria-label="Próximos dias">
            <ChevronRight className="size-4" />
          </button>
        </div>
      </div>

      <div ref={strip} className="no-scrollbar -mx-1 mt-4 flex snap-x gap-2 overflow-x-auto px-1 pb-2" role="listbox" aria-label="Escolha a data">
        {days.map((d) => {
          const active = d.date === date;
          return (
            <button
              key={d.date}
              type="button"
              role="option"
              aria-selected={active}
              disabled={!d.enabled}
              onClick={() => {
                onDateChange(d.date);
                onChange(null);
              }}
              className={cn(
                "relative flex w-[4.4rem] shrink-0 snap-start flex-col items-center rounded-2xl border py-3 transition-colors duration-300",
                active ? "border-gold text-ink" : "border-white/10 text-bone hover:border-gold/50",
                !d.enabled && "cursor-not-allowed opacity-30 hover:border-white/10",
              )}
            >
              {active && <motion.span layoutId="day-pill" className="absolute inset-0 rounded-2xl bg-gold" transition={{ type: "spring", stiffness: 400, damping: 34 }} />}
              <span className="relative text-[0.62rem] uppercase tracking-[0.2em]">{d.date === today ? "Hoje" : WEEKDAY_SHORT[weekdayOf(d.date)]}</span>
              <span className="relative mt-1 font-display text-2xl leading-none">{Number(d.date.slice(8))}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-6 min-h-[180px]" aria-live="polite">
        {loading ? (
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
            {Array.from({ length: 12 }).map((_, i) => (
              <div key={i} className="h-11 animate-pulse rounded-xl bg-white/5" />
            ))}
            <span className="sr-only">
              <Loader2 /> Carregando horários
            </span>
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-danger/30 bg-danger/5 p-5 text-sm text-danger">
            {error}{" "}
            <button type="button" className="underline" onClick={() => setReload((x) => x + 1)}>
              Tentar novamente
            </button>
          </div>
        ) : data && !data.open ? (
          <p className="rounded-2xl border border-white/10 p-5 text-sm text-mist">{REASONS[data.reason || ""] || "Sem atendimento nesta data."}</p>
        ) : data && !anyAvailable ? (
          <p className="rounded-2xl border border-white/10 p-5 text-sm text-mist">Todos os horários deste dia já foram preenchidos. Escolha outra data.</p>
        ) : (
          <AnimatePresence mode="wait">
            <motion.div key={date} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }} className="space-y-5">
              {groups.map((g) => (
                <div key={g.label}>
                  <p className="mb-2 text-[0.65rem] uppercase tracking-[0.25em] text-mist">{g.label}</p>
                  <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
                    {g.items.map((s) => {
                      const active = p.value?.starts_at === s.starts_at;
                      return (
                        <motion.button
                          key={s.starts_at}
                          type="button"
                          whileTap={s.available ? { scale: 0.94 } : undefined}
                          disabled={!s.available}
                          onClick={() => onChange(s)}
                          aria-pressed={active}
                          aria-label={`${s.time}${s.available ? "" : " — indisponível"}`}
                          className={cn(
                            "h-11 rounded-xl border text-sm tabular-nums transition-colors duration-200",
                            active
                              ? "border-gold bg-gold font-semibold text-ink"
                              : s.available
                                ? "border-white/10 bg-white/[0.02] text-bone hover:border-gold/60"
                                : "cursor-not-allowed border-transparent text-mist/40 line-through",
                          )}
                        >
                          {s.time}
                        </motion.button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </motion.div>
          </AnimatePresence>
        )}
      </div>
    </div>
  );
}
