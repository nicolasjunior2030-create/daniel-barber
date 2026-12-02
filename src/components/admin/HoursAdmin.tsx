"use client";
import { useCallback, useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { formatDateTime, timeToMinutes, toLocalDateString, zonedToUtc, addDays } from "@/lib/time";
import type { BlockedTime, Professional } from "@/lib/types";
import { api } from "./api";
import { isManager, useMe } from "./AdminShell";
import { defaultWeek, ScheduleEditor, type DayRow } from "./ScheduleEditor";
import { Button, Card, Empty, Field, inputCls, PageTitle, Skeleton, Toggle, useToast } from "./ui";

type BlockRow = BlockedTime & { professionals: { name: string } | null };

export function HoursAdmin() {
  const { me, timezone } = useMe();
  const manager = isManager(me.role);
  const toast = useToast();
  const [week, setWeek] = useState<DayRow[] | null>(null);
  const [savingWeek, setSavingWeek] = useState(false);
  const [blocks, setBlocks] = useState<BlockRow[] | null>(null);
  const [pros, setPros] = useState<Professional[]>([]);

  const today = toLocalDateString(new Date(), timezone);
  const [bPro, setBPro] = useState<string>(me.role === "barber" ? me.professionalId ?? "" : "");
  const [bDate, setBDate] = useState(today);
  const [bEndDate, setBEndDate] = useState(today);
  const [allDay, setAllDay] = useState(true);
  const [bStart, setBStart] = useState("12:00");
  const [bEnd, setBEnd] = useState("13:00");
  const [bReason, setBReason] = useState("");
  const [savingBlock, setSavingBlock] = useState(false);

  const load = useCallback(() => {
    api<DayRow[]>("/api/schedules").then((d) => setWeek(defaultWeek(d))).catch((e) => toast("error", e.message));
    api<BlockRow[]>("/api/blocked-times").then(setBlocks).catch((e) => toast("error", e.message));
    api<Professional[]>("/api/professionals?all=1").then(setPros).catch(() => {});
  }, [toast]);
  useEffect(load, [load]);

  const saveWeek = async () => {
    if (!week) return;
    setSavingWeek(true);
    try {
      const d = await api<DayRow[]>("/api/schedules", { method: "PUT", body: { professional_id: null, days: week } });
      setWeek(defaultWeek(d));
      toast("ok", "Horário de funcionamento atualizado.");
    } catch (e) {
      toast("error", (e as Error).message);
    } finally {
      setSavingWeek(false);
    }
  };

  const addBlock = async () => {
    const starts = allDay ? zonedToUtc(bDate, 0, timezone) : zonedToUtc(bDate, timeToMinutes(bStart), timezone);
    const ends = allDay ? zonedToUtc(addDays(bEndDate, 1), 0, timezone) : zonedToUtc(bDate, timeToMinutes(bEnd), timezone);
    setSavingBlock(true);
    try {
      await api("/api/blocked-times", {
        method: "POST",
        body: { professional_id: bPro || null, starts_at: starts.toISOString(), ends_at: ends.toISOString(), reason: bReason || null },
      });
      toast("ok", "Período bloqueado.");
      setBReason("");
      load();
    } catch (e) {
      toast("error", (e as Error).message);
    } finally {
      setSavingBlock(false);
    }
  };

  const removeBlock = async (b: BlockRow) => {
    try {
      await api(`/api/blocked-times/${b.id}`, { method: "DELETE" });
      setBlocks((x) => x?.filter((y) => y.id !== b.id) ?? null);
      toast("ok", "Bloqueio removido.");
    } catch (e) {
      toast("error", (e as Error).message);
    }
  };

  return (
    <div>
      <PageTitle title="Horários e bloqueios" subtitle="Funcionamento da barbearia, folgas, feriados e compromissos." />

      <div className="grid gap-6 xl:grid-cols-[1.1fr_1fr]">
        {manager && (
          <Card>
            <h2 className="font-display text-2xl">Funcionamento da barbearia</h2>
            <p className="mb-4 mt-1 text-sm text-mist">Exibido no site e usado como limite para todos os profissionais.</p>
            {week ? <ScheduleEditor value={week} onChange={setWeek} showNote /> : <Skeleton className="h-80" />}
            <div className="mt-4 flex justify-end">
              <Button loading={savingWeek} onClick={saveWeek}>
                Salvar horários
              </Button>
            </div>
          </Card>
        )}

        <Card>
          <h2 className="font-display text-2xl">Bloquear horário</h2>
          <p className="mb-4 mt-1 text-sm text-mist">Agendamentos online não serão oferecidos no período bloqueado.</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Aplicar a" className="sm:col-span-2">
              <select value={bPro} onChange={(e) => setBPro(e.target.value)} className={inputCls} disabled={!manager}>
                {manager && <option value="">Barbearia inteira</option>}
                {pros
                  .filter((p) => manager || p.id === me.professionalId)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
              </select>
            </Field>
            <div className="sm:col-span-2">
              <Toggle checked={allDay} onChange={setAllDay} label="Dia(s) inteiro(s)" />
            </div>
            <Field label={allDay ? "De" : "Data"}>
              <input type="date" value={bDate} onChange={(e) => { setBDate(e.target.value); if (e.target.value > bEndDate) setBEndDate(e.target.value); }} className={inputCls} />
            </Field>
            {allDay ? (
              <Field label="Até">
                <input type="date" value={bEndDate} min={bDate} onChange={(e) => setBEndDate(e.target.value)} className={inputCls} />
              </Field>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Field label="Início">
                  <input type="time" value={bStart} onChange={(e) => setBStart(e.target.value)} className={inputCls} />
                </Field>
                <Field label="Fim">
                  <input type="time" value={bEnd} onChange={(e) => setBEnd(e.target.value)} className={inputCls} />
                </Field>
              </div>
            )}
            <Field label="Motivo (opcional)" className="sm:col-span-2">
              <input value={bReason} onChange={(e) => setBReason(e.target.value)} maxLength={200} placeholder="Feriado, folga, curso..." className={inputCls} />
            </Field>
          </div>
          <div className="mt-4 flex justify-end">
            <Button loading={savingBlock} disabled={!manager && !bPro} onClick={addBlock}>
              <Plus className="size-3.5" /> Bloquear
            </Button>
          </div>

          <h3 className="mb-3 mt-8 text-[0.66rem] uppercase tracking-[0.18em] text-silver">Bloqueios ativos e futuros</h3>
          {blocks === null ? (
            <Skeleton className="h-24" />
          ) : blocks.length === 0 ? (
            <Empty>Nenhum bloqueio.</Empty>
          ) : (
            <ul className="divide-y divide-white/5 rounded-2xl border border-white/[0.07]">
              {blocks.map((b) => (
                <li key={b.id} className="flex items-center gap-3 p-3 text-sm">
                  <div className="min-w-0 flex-1">
                    <p className="first-letter:uppercase">
                      {formatDateTime(b.starts_at, timezone)} → {formatDateTime(b.ends_at, timezone)}
                    </p>
                    <p className="text-xs text-mist">
                      {b.professionals?.name ?? "Barbearia inteira"}
                      {b.reason ? ` · ${b.reason}` : ""}
                    </p>
                  </div>
                  {(manager || b.professional_id === me.professionalId) && (
                    <Button variant="subtle" onClick={() => removeBlock(b)} aria-label="Remover bloqueio">
                      <Trash2 className="size-3.5" />
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
