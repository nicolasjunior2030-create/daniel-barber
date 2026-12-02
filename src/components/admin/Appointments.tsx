"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Ban, Check, CheckCheck, Plus, RefreshCw, Search, Trash2, UserX, CalendarClock } from "lucide-react";
import { WhatsAppIcon } from "@/components/ui/icons";
import { cn } from "@/components/ui/cn";
import { formatPhone, formatPrice, PAYMENT_METHODS, STATUS_LABELS } from "@/lib/format";
import { addDays, formatLongDate, minutesToTime, timeToMinutes, toLocalDateString, toLocalMinutes, zonedToUtc } from "@/lib/time";
import { waLink } from "@/lib/whatsapp";
import type { ProfessionalWithDetails, Service } from "@/lib/types";
import { api } from "./api";
import { isManager, useMe } from "./AdminShell";
import { StatusBadge } from "./StatusBadge";
import type { AppointmentRow } from "./types";
import { Button, Card, Empty, Field, inputCls, Modal, PageTitle, Skeleton, useToast } from "./ui";

const STATUSES = ["pending", "confirmed", "completed", "cancelled", "no_show"];

export function Appointments() {
  const { me, timezone } = useMe();
  const toast = useToast();
  const today = toLocalDateString(new Date(), timezone);
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(addDays(today, 6));
  const [status, setStatus] = useState<string[]>(["pending", "confirmed"]);
  const [pro, setPro] = useState("");
  const [q, setQ] = useState("");
  const [qDebounced, setQDebounced] = useState("");
  const [tick, setTick] = useState(0);
  const [result, setResult] = useState<{ key: string; rows: AppointmentRow[] } | null>(null);
  const [pros, setPros] = useState<ProfessionalWithDetails[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [payFor, setPayFor] = useState<AppointmentRow | null>(null);
  const [moveFor, setMoveFor] = useState<AppointmentRow | null>(null);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setQDebounced(q), 350);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    Promise.all([api<ProfessionalWithDetails[]>("/api/professionals?all=1"), api<Service[]>("/api/services?all=1")])
      .then(([p, s]) => {
        setPros(p);
        setServices(s);
      })
      .catch((e) => toast("error", e.message));
  }, [toast]);

  const qs = useMemo(() => {
    const p = new URLSearchParams({ from, to });
    if (status.length) p.set("status", status.join(","));
    if (pro) p.set("professional_id", pro);
    if (qDebounced) p.set("q", qDebounced);
    return p.toString();
  }, [from, to, status, pro, qDebounced]);
  const key = `${qs}#${tick}`;
  useEffect(() => {
    api<AppointmentRow[]>(`/api/appointments?${qs}`)
      .then((r) => setResult({ key, rows: r }))
      .catch((e) => {
        toast("error", e.message);
        setResult({ key, rows: [] });
      });
  }, [key, qs, toast]);
  const rows = result?.key === key ? result.rows : null;
  const setRows = (fn: (r: AppointmentRow[] | null) => AppointmentRow[] | null) =>
    setResult((cur) => (cur ? { key: cur.key, rows: fn(cur.rows) ?? [] } : cur));
  const load = useCallback(() => setTick((t) => t + 1), []);

  const update = async (a: AppointmentRow, body: Record<string, unknown>, msg: string) => {
    setBusyId(a.id);
    try {
      const updated = await api<AppointmentRow>(`/api/appointments/${a.id}`, { method: "PUT", body });
      setRows((r) => r?.map((x) => (x.id === a.id ? updated : x)) ?? null);
      toast("ok", msg);
      return true;
    } catch (e) {
      toast("error", (e as Error).message);
      return false;
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (a: AppointmentRow) => {
    if (!confirm("Excluir definitivamente este agendamento? Esta ação não pode ser desfeita.")) return;
    setBusyId(a.id);
    try {
      await api(`/api/appointments/${a.id}?permanent=true`, { method: "DELETE" });
      setRows((r) => r?.filter((x) => x.id !== a.id) ?? null);
      toast("ok", "Agendamento excluído.");
    } catch (e) {
      toast("error", (e as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  const grouped = useMemo(() => {
    const map = new Map<string, AppointmentRow[]>();
    for (const r of rows ?? []) {
      const d = toLocalDateString(new Date(r.starts_at), timezone);
      map.set(d, [...(map.get(d) ?? []), r]);
    }
    return [...map.entries()];
  }, [rows, timezone]);

  const time = (iso: string) => minutesToTime(toLocalMinutes(new Date(iso), timezone));
  const quick = (f: string, t: string) => {
    setFrom(f);
    setTo(t);
  };

  const notifyMsg = (a: AppointmentRow) =>
    `Olá, ${a.customers?.name?.split(" ")[0]}! Aqui é da Daniel Barber. Seu horário de ${a.services?.name} com ${a.professionals?.name} em ${formatLongDate(
      toLocalDateString(new Date(a.starts_at), timezone),
    )} às ${time(a.starts_at)} está ${a.status === "confirmed" ? "confirmado" : STATUS_LABELS[a.status].toLowerCase()}.`;

  return (
    <div>
      <PageTitle
        title="Agendamentos"
        subtitle="Confirme, conclua, reagende ou cancele atendimentos."
        actions={
          <>
            <Button variant="ghost" onClick={load}>
              <RefreshCw className="size-3.5" /> Atualizar
            </Button>
            <Button onClick={() => setCreating(true)}>
              <Plus className="size-3.5" /> Novo agendamento
            </Button>
          </>
        }
      />

      <Card className="mb-6 space-y-4">
        <div className="flex flex-wrap gap-2">
          {[
            ["Hoje", today, today],
            ["Amanhã", addDays(today, 1), addDays(today, 1)],
            ["Próx. 7 dias", today, addDays(today, 6)],
            ["Últimos 30 dias", addDays(today, -30), today],
          ].map(([l, f, t]) => (
            <button
              key={l}
              type="button"
              onClick={() => quick(f, t)}
              className={cn("rounded-full border px-3 py-1.5 text-xs", from === f && to === t ? "border-gold bg-gold/10 text-gold" : "border-white/10 text-silver hover:border-gold/40")}
            >
              {l}
            </button>
          ))}
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="De">
            <input type="date" value={from} onChange={(e) => e.target.value && setFrom(e.target.value)} className={inputCls} />
          </Field>
          <Field label="Até">
            <input type="date" value={to} min={from} onChange={(e) => e.target.value && setTo(e.target.value)} className={inputCls} />
          </Field>
          {isManager(me.role) && (
            <Field label="Profissional">
              <select value={pro} onChange={(e) => setPro(e.target.value)} className={inputCls}>
                <option value="">Todos</option>
                {pros.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </Field>
          )}
          <Field label="Cliente">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-mist" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nome ou telefone" className={inputCls + " pl-9"} />
            </div>
          </Field>
        </div>
        <div className="flex flex-wrap gap-2">
          {STATUSES.map((s) => {
            const on = status.includes(s);
            return (
              <button
                key={s}
                type="button"
                onClick={() => setStatus((x) => (on ? x.filter((y) => y !== s) : [...x, s]))}
                className={cn("rounded-full border px-3 py-1 text-[0.7rem]", on ? "border-gold/60 bg-gold/10 text-gold-soft" : "border-white/10 text-mist")}
                aria-pressed={on}
              >
                {s === "pending" ? "Pendentes" : STATUS_LABELS[s]}
              </button>
            );
          })}
        </div>
      </Card>

      {rows === null ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-20" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <Empty>Nenhum agendamento encontrado com esses filtros.</Empty>
      ) : (
        <div className="space-y-8">
          {grouped.map(([day, list]) => (
            <section key={day}>
              <h2 className="mb-3 text-[0.7rem] uppercase tracking-[0.2em] text-gold first-letter:uppercase">
                {formatLongDate(day)} · {list.length}
              </h2>
              <ul className="space-y-2">
                <AnimatePresence initial={false}>
                  {list.map((a) => {
                    const active = a.status === "pending" || a.status === "confirmed";
                    const busy = busyId === a.id;
                    return (
                      <motion.li key={a.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: -20 }} className={cn("rounded-2xl border border-white/[0.07] bg-graphite/60 p-4", busy && "opacity-60")}>
                        <div className="flex flex-col gap-3 md:flex-row md:items-center">
                          <div className="flex items-center gap-4 md:w-[45%]">
                            <span className="w-16 shrink-0 font-display text-3xl tabular-nums text-gold-soft">{time(a.starts_at)}</span>
                            <div className="min-w-0">
                              <p className="truncate font-medium">{a.customers?.name}</p>
                              <p className="truncate text-xs text-mist">
                                {formatPhone(a.customers?.phone)} · {a.source === "site" ? "Site" : a.source === "whatsapp" ? "WhatsApp" : "Balcão"}
                              </p>
                            </div>
                          </div>
                          <div className="min-w-0 flex-1 text-sm">
                            <p className="truncate">{a.services?.name}</p>
                            <p className="truncate text-xs text-mist">
                              {a.professionals?.name} · {formatPrice(a.price_cents)}
                              {a.paid_amount_cents != null && <span className="text-success"> · pago {formatPrice(a.paid_amount_cents)}</span>}
                            </p>
                            {a.customer_notes && <p className="mt-1 text-xs italic text-silver">“{a.customer_notes}”</p>}
                          </div>
                          <StatusBadge status={a.status} />
                        </div>
                        <div className="mt-3 flex flex-wrap gap-2 border-t border-white/5 pt-3">
                          {a.status === "pending" && (
                            <Button variant="subtle" disabled={busy} onClick={() => update(a, { status: "confirmed" }, "Agendamento confirmado.")}>
                              <Check className="size-3.5" /> Confirmar
                            </Button>
                          )}
                          {active && (
                            <>
                              <Button variant="subtle" disabled={busy} onClick={() => setPayFor(a)}>
                                <CheckCheck className="size-3.5" /> Concluir
                              </Button>
                              <Button variant="subtle" disabled={busy} onClick={() => setMoveFor(a)}>
                                <CalendarClock className="size-3.5" /> Reagendar
                              </Button>
                              <Button variant="subtle" disabled={busy} onClick={() => update(a, { status: "no_show" }, "Marcado como não compareceu.")}>
                                <UserX className="size-3.5" /> Faltou
                              </Button>
                              <Button
                                variant="danger"
                                disabled={busy}
                                onClick={() => {
                                  const reason = prompt("Motivo do cancelamento (opcional):") ?? undefined;
                                  if (reason === undefined) return;
                                  update(a, { status: "cancelled", cancel_reason: reason || "Cancelado pela barbearia" }, "Agendamento cancelado.");
                                }}
                              >
                                <Ban className="size-3.5" /> Cancelar
                              </Button>
                            </>
                          )}
                          {a.status === "completed" && a.paid_amount_cents == null && (
                            <Button variant="subtle" disabled={busy} onClick={() => setPayFor(a)}>
                              Registrar pagamento
                            </Button>
                          )}
                          {a.customers?.phone && (
                            <a href={waLink(a.customers.phone, notifyMsg(a))} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-full bg-white/5 px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] hover:bg-white/10">
                              <WhatsAppIcon className="size-3.5" /> Avisar cliente
                            </a>
                          )}
                          {isManager(me.role) && (
                            <Button variant="subtle" className="ml-auto" disabled={busy} onClick={() => remove(a)} aria-label="Excluir definitivamente">
                              <Trash2 className="size-3.5" />
                            </Button>
                          )}
                        </div>
                      </motion.li>
                    );
                  })}
                </AnimatePresence>
              </ul>
            </section>
          ))}
        </div>
      )}

      <PaymentModal appt={payFor} onClose={() => setPayFor(null)} onSave={async (body) => payFor && (await update(payFor, body, "Atendimento concluído.")) && setPayFor(null)} />
      <RescheduleModal
        appt={moveFor}
        pros={pros}
        timezone={timezone}
        onClose={() => setMoveFor(null)}
        onSave={async (body) => moveFor && (await update(moveFor, body, "Agendamento reagendado.")) && setMoveFor(null)}
      />
      <CreateModal
        open={creating}
        pros={me.role === "barber" ? pros.filter((p) => p.id === me.professionalId) : pros}
        services={services}
        timezone={timezone}
        onClose={() => setCreating(false)}
        onCreated={() => {
          setCreating(false);
          toast("ok", "Agendamento criado.");
          load();
        }}
      />
    </div>
  );
}

function PaymentModal({ appt, onClose, onSave }: { appt: AppointmentRow | null; onClose: () => void; onSave: (b: Record<string, unknown>) => void }) {
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("pix");
  const [saving, setSaving] = useState(false);
  const [prev, setPrev] = useState<AppointmentRow | null>(null);
  if (appt !== prev) {
    setPrev(appt);
    if (appt) setAmount(appt.price_cents != null ? (appt.price_cents / 100).toFixed(2).replace(".", ",") : "");
  }
  const cents = amount.trim() ? Math.round(Number(amount.replace(/\./g, "").replace(",", ".")) * 100) : null;
  const invalid = cents !== null && (!Number.isFinite(cents) || cents < 0);
  return (
    <Modal open={!!appt} onClose={onClose} title="Concluir atendimento">
      <p className="text-sm text-mist">Registre o valor recebido para alimentar o faturamento. Deixe em branco se não quiser registrar pagamento.</p>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <Field label="Valor recebido (R$)">
          <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0,00" className={inputCls} />
        </Field>
        <Field label="Forma de pagamento">
          <select value={method} onChange={(e) => setMethod(e.target.value)} className={inputCls}>
            {PAYMENT_METHODS.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
        </Field>
      </div>
      {invalid && <p className="mt-2 text-xs text-danger">Valor inválido.</p>}
      <div className="mt-6 flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>
          Voltar
        </Button>
        <Button
          loading={saving}
          disabled={invalid}
          onClick={async () => {
            setSaving(true);
            await onSave({ status: "completed", paid_amount_cents: cents, payment_method: cents === null ? null : method });
            setSaving(false);
          }}
        >
          Concluir
        </Button>
      </div>
    </Modal>
  );
}

function RescheduleModal({
  appt,
  pros,
  timezone,
  onClose,
  onSave,
}: {
  appt: AppointmentRow | null;
  pros: ProfessionalWithDetails[];
  timezone: string;
  onClose: () => void;
  onSave: (b: Record<string, unknown>) => void;
}) {
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [pro, setPro] = useState("");
  const [saving, setSaving] = useState(false);
  const { me } = useMe();
  const [prev, setPrev] = useState<AppointmentRow | null>(null);
  if (appt !== prev) {
    setPrev(appt);
    if (appt) {
      const d = new Date(appt.starts_at);
      setDate(toLocalDateString(d, timezone));
      setTime(minutesToTime(toLocalMinutes(d, timezone)));
      setPro(appt.professional_id);
    }
  }
  const able = appt ? pros.filter((p) => p.professional_services.some((ps) => ps.service_id === appt.service_id)) : [];
  return (
    <Modal open={!!appt} onClose={onClose} title="Reagendar">
      <p className="text-sm text-mist">O sistema valida expediente, intervalos, bloqueios e conflitos antes de salvar.</p>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <Field label="Data">
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputCls} />
        </Field>
        <Field label="Horário">
          <input type="time" value={time} onChange={(e) => setTime(e.target.value)} className={inputCls} />
        </Field>
        {isManager(me.role) && (
          <Field label="Profissional" className="sm:col-span-2">
            <select value={pro} onChange={(e) => setPro(e.target.value)} className={inputCls}>
              {able.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </Field>
        )}
      </div>
      <div className="mt-6 flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>
          Voltar
        </Button>
        <Button
          loading={saving}
          disabled={!date || !time}
          onClick={async () => {
            setSaving(true);
            await onSave({ starts_at: zonedToUtc(date, timeToMinutes(time), timezone).toISOString(), professional_id: pro });
            setSaving(false);
          }}
        >
          Salvar
        </Button>
      </div>
    </Modal>
  );
}

function CreateModal({
  open,
  pros,
  services,
  timezone,
  onClose,
  onCreated,
}: {
  open: boolean;
  pros: ProfessionalWithDetails[];
  services: Service[];
  timezone: string;
  onClose: () => void;
  onCreated: () => void;
}) {
  const [serviceId, setServiceId] = useState("");
  const [proId, setProId] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [source, setSource] = useState<"admin" | "whatsapp">("admin");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [wasOpen, setWasOpen] = useState(false);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setDate(toLocalDateString(new Date(), timezone));
      setError(null);
    }
  }

  const able = pros.filter((p) => p.is_active && (!serviceId || p.professional_services.some((ps) => ps.service_id === serviceId)));

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      await api("/api/appointments", {
        method: "POST",
        body: {
          service_id: serviceId,
          professional_id: proId,
          starts_at: zonedToUtc(date, timeToMinutes(time), timezone).toISOString(),
          customer_name: name,
          customer_phone: phone,
          customer_notes: notes || null,
          status: "confirmed",
          source,
        },
      });
      setName("");
      setPhone("");
      setNotes("");
      setTime("");
      onCreated();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Novo agendamento" wide>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Serviço">
          <select value={serviceId} onChange={(e) => { setServiceId(e.target.value); setProId(""); }} className={inputCls}>
            <option value="">Selecione</option>
            {services.filter((s) => s.is_active).map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Profissional">
          <select value={proId} onChange={(e) => setProId(e.target.value)} className={inputCls} disabled={!serviceId}>
            <option value="">Selecione</option>
            {able.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Data">
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputCls} />
        </Field>
        <Field label="Horário">
          <input type="time" value={time} onChange={(e) => setTime(e.target.value)} className={inputCls} />
        </Field>
        <Field label="Nome do cliente">
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} className={inputCls} />
        </Field>
        <Field label="Telefone">
          <input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" placeholder="(84) 90000-0000" className={inputCls} />
        </Field>
        <Field label="Origem">
          <select value={source} onChange={(e) => setSource(e.target.value as "admin" | "whatsapp")} className={inputCls}>
            <option value="admin">Balcão / presencial</option>
            <option value="whatsapp">WhatsApp</option>
          </select>
        </Field>
        <Field label="Observações">
          <input value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} className={inputCls} />
        </Field>
      </div>
      {error && <p className="mt-4 rounded-xl border border-danger/30 bg-danger/5 p-3 text-sm text-danger">{error}</p>}
      <div className="mt-6 flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>
          Cancelar
        </Button>
        <Button loading={saving} disabled={!serviceId || !proId || !date || !time || name.trim().length < 2 || phone.replace(/\D/g, "").length < 10} onClick={save}>
          Criar agendamento
        </Button>
      </div>
    </Modal>
  );
}
