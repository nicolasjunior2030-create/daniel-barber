"use client";
import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CalendarClock, Loader2, XCircle } from "lucide-react";
import { btn } from "@/components/ui/buttons";
import { cn } from "@/components/ui/cn";
import { WhatsAppIcon } from "@/components/ui/icons";
import { formatPrice, STATUS_LABELS } from "@/lib/format";
import { formatDateTime } from "@/lib/time";
import { waLink } from "@/lib/whatsapp";
import type { Schedule, Slot } from "@/lib/types";
import { SlotPicker } from "./SlotPicker";

export type ManageData = {
  id: string;
  code: string;
  status: string;
  starts_at: string;
  ends_at: string;
  price_cents: number | null;
  customer_name: string;
  service: { id: string; name: string; duration_minutes: number };
  professional: { id: string; name: string };
  can_cancel: boolean;
  can_reschedule: boolean;
  cancel_min_hours: number;
};

const STATUS_STYLE: Record<string, string> = {
  confirmed: "border-success/40 text-success",
  pending: "border-gold/40 text-gold",
  cancelled: "border-danger/40 text-danger",
  completed: "border-white/20 text-silver",
  no_show: "border-white/20 text-mist",
};

export function ManageBooking({
  token,
  initial,
  businessHours,
  professionalSchedules,
  timezone,
  maxAdvanceDays,
  whatsapp,
  businessName,
}: {
  token: string;
  initial: ManageData;
  businessHours: Schedule[];
  professionalSchedules: Schedule[];
  timezone: string;
  maxAdvanceDays: number;
  whatsapp: string;
  businessName: string;
}) {
  const [data, setData] = useState(initial);
  const [mode, setMode] = useState<"view" | "reschedule" | "cancel">("view");
  const [date, setDate] = useState<string | null>(null);
  const [slot, setSlot] = useState<Slot | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const call = async (method: "PUT" | "DELETE", body?: unknown) => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/bookings/${encodeURIComponent(token)}`, {
        method,
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      });
      const j = await res.json();
      if (!j.ok) throw new Error(j.error?.message || "Não foi possível concluir.");
      setData(j.data);
      setMode("view");
      setSlot(null);
      setNotice(method === "DELETE" ? "Agendamento cancelado. O horário foi liberado." : "Horário alterado com sucesso.");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const message = `Olá, ${businessName}! Sobre meu agendamento ${data.code} (${data.service.name} com ${data.professional.name}, ${formatDateTime(data.starts_at, timezone)}):`;

  return (
    <div className="mx-auto max-w-2xl">
      <div className="rounded-3xl border border-white/10 bg-graphite/50 p-6 sm:p-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="eyebrow">Agendamento · {data.code}</p>
          <span className={cn("rounded-full border px-3 py-1 text-[0.65rem] uppercase tracking-[0.18em]", STATUS_STYLE[data.status])}>
            {STATUS_LABELS[data.status]}
          </span>
        </div>
        <h1 className="mt-4 font-display text-4xl sm:text-5xl">Olá, {data.customer_name.split(" ")[0]}.</h1>
        <dl className="mt-8 divide-y divide-white/10 rounded-2xl border border-white/10 text-sm">
          {[
            ["Serviço", data.service.name],
            ["Profissional", data.professional.name],
            ["Data e hora", formatDateTime(data.starts_at, timezone)],
            ["Valor", formatPrice(data.price_cents)],
          ].map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4 px-5 py-3.5">
              <dt className="text-mist">{k}</dt>
              <dd className="text-right">{v}</dd>
            </div>
          ))}
        </dl>

        <AnimatePresence>
          {notice && (
            <motion.p initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-5 rounded-xl border border-success/30 bg-success/5 p-4 text-sm text-success" role="status">
              {notice}
            </motion.p>
          )}
        </AnimatePresence>
        {error && (
          <p className="mt-5 rounded-xl border border-danger/30 bg-danger/5 p-4 text-sm text-danger" role="alert">
            {error}
          </p>
        )}

        {mode === "view" && (
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            {data.can_reschedule && (
              <button type="button" onClick={() => { setMode("reschedule"); setNotice(null); }} className={cn(btn.base, btn.gold)}>
                <CalendarClock className="size-4" /> Reagendar
              </button>
            )}
            {data.can_cancel && (
              <button type="button" onClick={() => { setMode("cancel"); setNotice(null); }} className={cn(btn.base, btn.ghost)}>
                <XCircle className="size-4" /> Cancelar
              </button>
            )}
            <a href={waLink(whatsapp, message)} target="_blank" rel="noopener noreferrer" className={cn(btn.base, btn.dark)}>
              <WhatsAppIcon className="size-4" /> Falar com a barbearia
            </a>
          </div>
        )}
        {mode === "view" && !data.can_cancel && ["pending", "confirmed"].includes(data.status) && (
          <p className="mt-4 text-xs text-mist">
            Alterações online são permitidas até {data.cancel_min_hours}h antes do horário. Para mudanças, fale com a barbearia pelo WhatsApp.
          </p>
        )}

        {mode === "cancel" && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} className="mt-8 overflow-hidden rounded-2xl border border-danger/30 bg-danger/5 p-5">
            <p className="text-sm">Tem certeza de que deseja cancelar? O horário será liberado para outros clientes.</p>
            <div className="mt-4 flex gap-3">
              <button type="button" disabled={busy} onClick={() => call("DELETE")} className={cn(btn.base, btn.sm, "bg-danger text-ink hover:bg-danger/90")}>
                {busy && <Loader2 className="size-4 animate-spin" />} Sim, cancelar
              </button>
              <button type="button" onClick={() => setMode("view")} className={cn(btn.base, btn.sm, btn.ghost)}>
                Voltar
              </button>
            </div>
          </motion.div>
        )}

        {mode === "reschedule" && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mt-8">
            <h2 className="font-display text-3xl">Escolha o novo horário</h2>
            <div className="mt-6">
              <SlotPicker
                serviceId={data.service.id}
                professionalId={data.professional.id}
                businessHours={businessHours}
                professionalSchedules={professionalSchedules}
                timezone={timezone}
                maxAdvanceDays={maxAdvanceDays}
                date={date}
                onDateChange={setDate}
                value={slot}
                onChange={setSlot}
              />
            </div>
            <div className="mt-6 flex gap-3">
              <button type="button" disabled={!slot || busy} onClick={() => call("PUT", { starts_at: slot!.starts_at })} className={cn(btn.base, btn.gold)}>
                {busy && <Loader2 className="size-4 animate-spin" />} Confirmar novo horário
              </button>
              <button type="button" onClick={() => setMode("view")} className={cn(btn.base, btn.ghost)}>
                Voltar
              </button>
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}
