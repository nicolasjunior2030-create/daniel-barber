"use client";
import { WEEKDAY_NAMES } from "@/lib/time";
import { cn } from "@/components/ui/cn";
import { inputCls, Toggle } from "./ui";

export type DayRow = {
  weekday: number;
  is_open: boolean;
  open_time: string | null;
  close_time: string | null;
  break_start: string | null;
  break_end: string | null;
  note: string | null;
};

const ORDER = [1, 2, 3, 4, 5, 6, 0];

export function defaultWeek(from?: Partial<DayRow>[]): DayRow[] {
  return ORDER.map((weekday) => {
    const f = from?.find((d) => d.weekday === weekday);
    return {
      weekday,
      is_open: f?.is_open ?? false,
      open_time: f?.open_time?.slice(0, 5) ?? null,
      close_time: f?.close_time?.slice(0, 5) ?? null,
      break_start: f?.break_start?.slice(0, 5) ?? null,
      break_end: f?.break_end?.slice(0, 5) ?? null,
      note: f?.note ?? null,
    };
  });
}

/** Editor de grade semanal: dias, expediente e intervalo (almoço). */
export function ScheduleEditor({ value, onChange, showNote }: { value: DayRow[]; onChange: (v: DayRow[]) => void; showNote?: boolean }) {
  const set = (weekday: number, patch: Partial<DayRow>) => onChange(value.map((d) => (d.weekday === weekday ? { ...d, ...patch } : d)));
  return (
    <div className="divide-y divide-white/5 rounded-2xl border border-white/[0.07]">
      {value.map((d) => (
        <div key={d.weekday} className="grid gap-3 p-3 sm:grid-cols-[130px_1fr] sm:items-center">
          <Toggle
            checked={d.is_open}
            onChange={(v) => set(d.weekday, v ? { is_open: true, open_time: d.open_time || "08:00", close_time: d.close_time || "19:00" } : { is_open: false })}
            label={WEEKDAY_NAMES[d.weekday]}
          />
          <div className={cn("grid grid-cols-2 gap-2 sm:grid-cols-4", !d.is_open && "hidden sm:grid sm:opacity-30")}>
            <input type="time" aria-label={`Abertura ${WEEKDAY_NAMES[d.weekday]}`} disabled={!d.is_open} value={d.open_time ?? ""} onChange={(e) => set(d.weekday, { open_time: e.target.value || null })} className={inputCls} />
            <input type="time" aria-label={`Fechamento ${WEEKDAY_NAMES[d.weekday]}`} disabled={!d.is_open} value={d.close_time ?? ""} onChange={(e) => set(d.weekday, { close_time: e.target.value || null })} className={inputCls} />
            <input type="time" aria-label={`Início do intervalo ${WEEKDAY_NAMES[d.weekday]}`} title="Início do intervalo/almoço" disabled={!d.is_open} value={d.break_start ?? ""} onChange={(e) => set(d.weekday, { break_start: e.target.value || null })} className={inputCls} />
            <input type="time" aria-label={`Fim do intervalo ${WEEKDAY_NAMES[d.weekday]}`} title="Fim do intervalo/almoço" disabled={!d.is_open} value={d.break_end ?? ""} onChange={(e) => set(d.weekday, { break_end: e.target.value || null })} className={inputCls} />
          </div>
          {showNote && !d.is_open && (
            <input
              placeholder="Observação exibida no site (ex.: Fechado, Não confirmado)"
              value={d.note ?? ""}
              maxLength={120}
              onChange={(e) => set(d.weekday, { note: e.target.value || null })}
              className={inputCls + " sm:col-start-2"}
            />
          )}
        </div>
      ))}
      <p className="px-3 py-2 text-xs text-mist">Colunas: abertura · fechamento · início do intervalo · fim do intervalo (opcional).</p>
    </div>
  );
}
