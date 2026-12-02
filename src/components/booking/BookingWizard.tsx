"use client";
import Image from "next/image";
import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, Check, CalendarPlus, Clock, Copy, Loader2, Scissors, User } from "lucide-react";
import { btn, shine } from "@/components/ui/buttons";
import { cn } from "@/components/ui/cn";
import { WhatsAppIcon } from "@/components/ui/icons";
import { formatDuration, formatPhone, formatPrice, STATUS_LABELS } from "@/lib/format";
import { formatDateTime, formatLongDate } from "@/lib/time";
import { waLink, waMessages } from "@/lib/whatsapp";
import type { BusinessSettings, ProfessionalWithDetails, Schedule, Service, Slot } from "@/lib/types";
import { SlotPicker } from "./SlotPicker";
import { buildIcs } from "./ics";

type Step = 0 | 1 | 2 | 3 | 4;
const STEPS = ["Serviço", "Profissional", "Data e horário", "Seus dados", "Confirmação"];

type Result = {
  id: string;
  code: string;
  status: "pending" | "confirmed";
  starts_at: string;
  ends_at: string;
  service: string;
  professional: string;
  price_cents: number | null;
  manage_url: string;
  whatsapp_url: string | null;
};

function maskPhone(v: string) {
  const d = v.replace(/\D/g, "").slice(0, 11);
  if (d.length <= 2) return d ? `(${d}` : "";
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

const slide = {
  initial: (dir: number) => ({ opacity: 0, x: dir * 40, filter: "blur(4px)" }),
  animate: { opacity: 1, x: 0, filter: "blur(0px)" },
  exit: (dir: number) => ({ opacity: 0, x: dir * -40, filter: "blur(4px)" }),
};

export function BookingWizard({
  settings,
  services,
  professionals,
  businessHours,
  initialServiceId,
  initialProfessionalId,
}: {
  settings: BusinessSettings;
  services: Service[];
  professionals: ProfessionalWithDetails[];
  businessHours: Schedule[];
  initialServiceId?: string;
  initialProfessionalId?: string;
}) {
  const [step, setStep] = useState<Step>(() =>
    services.some((s) => s.id === initialServiceId) ? (professionals.some((p) => p.id === initialProfessionalId) ? 2 : 1) : 0,
  );
  const [dir, setDir] = useState(1);
  const [serviceId, setServiceId] = useState<string | null>(services.some((s) => s.id === initialServiceId) ? initialServiceId! : null);
  const [proId, setProId] = useState<string | null>(professionals.some((p) => p.id === initialProfessionalId) ? initialProfessionalId! : null);
  const [date, setDate] = useState<string | null>(null);
  const [slot, setSlot] = useState<Slot | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [website, setWebsite] = useState(""); // honeypot
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [copied, setCopied] = useState(false);

  const service = services.find((s) => s.id === serviceId) || null;
  const pro = professionals.find((p) => p.id === proId) || null;

  const offers = useCallback((p: ProfessionalWithDetails, sid: string) => p.professional_services.some((ps) => ps.service_id === sid), []);
  const servicesForPro = useMemo(() => (pro ? services.filter((s) => offers(pro, s.id)) : services.filter((s) => professionals.some((p) => offers(p, s.id)))), [pro, services, professionals, offers]);
  const prosForService = useMemo(() => (service ? professionals.filter((p) => offers(p, service.id)) : professionals), [service, professionals, offers]);

  const link = pro && service ? pro.professional_services.find((ps) => ps.service_id === service.id) : null;
  const price = link?.price_cents ?? service?.price_cents ?? null;
  const duration = link?.duration_minutes ?? service?.duration_minutes ?? 0;

  const go = (to: Step) => {
    setDir(to > step ? 1 : -1);
    setStep(to);
    setError(null);
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const chooseService = (id: string) => {
    setServiceId(id);
    setSlot(null);
    const currentPro = professionals.find((p) => p.id === proId);
    if (currentPro && offers(currentPro, id)) return go(2);
    setProId(null);
    const able = professionals.filter((p) => offers(p, id));
    if (able.length === 1) {
      setProId(able[0].id);
      return go(2);
    }
    go(1);
  };

  const choosePro = (id: string) => {
    setProId(id);
    setSlot(null);
    go(2);
  };

  const phoneDigits = phone.replace(/\D/g, "");
  const formValid = name.trim().length >= 2 && (phoneDigits.length === 10 || phoneDigits.length === 11);

  const submit = async () => {
    if (!service || !pro || !slot) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/appointments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          service_id: service.id,
          professional_id: pro.id,
          starts_at: slot.starts_at,
          customer_name: name,
          customer_phone: phoneDigits,
          customer_notes: notes || null,
          website,
        }),
      });
      const j = await res.json();
      if (!j.ok) {
        if (j.error?.code === "SLOT_TAKEN") {
          setSlot(null);
          setDir(-1);
          setStep(2);
        }
        throw new Error(j.error?.message || "Não foi possível concluir o agendamento.");
      }
      setResult(j.data);
      setDir(1);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  if (!settings.booking_enabled || services.length === 0 || professionals.length === 0) {
    return (
      <div className="rounded-3xl border border-white/10 bg-graphite/50 p-8 text-center sm:p-12">
        <p className="font-display text-4xl">Agendamento pelo WhatsApp</p>
        <p className="mx-auto mt-4 max-w-md text-mist">
          {!settings.booking_enabled
            ? "O agendamento online está temporariamente pausado."
            : "Nossa agenda online está sendo configurada."}{" "}
          Fale com a gente e reservamos o melhor horário para você.
        </p>
        <a href={waLink(settings.whatsapp, waMessages.booking(settings.business_name))} target="_blank" rel="noopener noreferrer" className={cn(btn.base, btn.gold, "mt-8")}>
          <WhatsAppIcon className="size-4" /> Agendar pelo WhatsApp
        </a>
      </div>
    );
  }

  if (result) {
    const confirmed = result.status === "confirmed";
    const ics = buildIcs({
      uid: result.id,
      start: result.starts_at,
      end: result.ends_at,
      title: `${result.service} — ${settings.business_name}`,
      location: `${settings.address_street}, ${settings.address_city} - ${settings.address_state}`,
      description: `Profissional: ${result.professional}. Gerenciar: ${result.manage_url}`,
    });
    return (
      <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }} className="rounded-3xl border border-gold/30 bg-graphite/60 p-6 sm:p-12">
        <motion.div
          className="mx-auto grid size-20 place-items-center rounded-full border border-gold/50 bg-gold/10"
          initial={{ scale: 0, rotate: -90 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ delay: 0.2, type: "spring", stiffness: 200, damping: 14 }}
        >
          <Check className="size-9 text-gold" strokeWidth={1.5} />
        </motion.div>
        <div className="mt-6 text-center">
          <p className="eyebrow">{confirmed ? "Agendamento confirmado" : "Solicitação registrada"}</p>
          <h2 className="mt-3 font-display text-4xl sm:text-5xl">{confirmed ? "Está marcado." : "Recebemos seu pedido."}</h2>
          <p className="mx-auto mt-3 max-w-md text-sm text-mist">
            {confirmed
              ? "Seu horário foi registrado e confirmado em nosso sistema."
              : "Seu horário está reservado e aguarda a confirmação da barbearia. Você pode acompanhar pelo link abaixo."}
          </p>
        </div>

        <dl className="mx-auto mt-8 max-w-md divide-y divide-white/10 rounded-2xl border border-white/10 text-sm">
          {[
            ["Código", result.code],
            ["Serviço", result.service],
            ["Profissional", result.professional],
            ["Data e hora", formatDateTime(result.starts_at, settings.timezone)],
            ["Valor", formatPrice(result.price_cents)],
            ["Situação", STATUS_LABELS[result.status]],
          ].map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4 px-5 py-3">
              <dt className="text-mist">{k}</dt>
              <dd className="text-right text-bone">{v}</dd>
            </div>
          ))}
        </dl>

        <div className="mx-auto mt-8 flex max-w-md flex-col gap-3">
          <a href={result.manage_url} className={cn(btn.base, btn.gold)}>
            Ver / cancelar / reagendar
          </a>
          {result.whatsapp_url && (
            <a href={result.whatsapp_url} target="_blank" rel="noopener noreferrer" className={cn(btn.base, btn.ghost)}>
              <WhatsAppIcon className="size-4" /> Enviar detalhes à barbearia
            </a>
          )}
          <div className="grid grid-cols-2 gap-3">
            <a href={`data:text/calendar;charset=utf-8,${encodeURIComponent(ics)}`} download="daniel-barber.ics" className={cn(btn.base, btn.dark, btn.sm)}>
              <CalendarPlus className="size-4" /> Calendário
            </a>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(result.manage_url).then(() => {
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                });
              }}
              className={cn(btn.base, btn.dark, btn.sm)}
            >
              {copied ? <Check className="size-4" /> : <Copy className="size-4" />} {copied ? "Copiado" : "Copiar link"}
            </button>
          </div>
          <p className="text-center text-xs text-mist">Guarde o link acima: ele é a sua forma de consultar, cancelar ou reagendar.</p>
        </div>
      </motion.div>
    );
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_340px]">
      <div>
        {/* progresso */}
        <ol className="mb-8 flex items-center gap-2" aria-label="Etapas">
          {STEPS.map((label, i) => (
            <li key={label} className="flex flex-1 flex-col gap-2">
              <span className="relative h-0.5 overflow-hidden rounded bg-white/10">
                <motion.span className="absolute inset-y-0 left-0 bg-gold" initial={false} animate={{ width: i <= step ? "100%" : "0%" }} transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }} />
              </span>
              <span className={cn("hidden text-[0.6rem] uppercase tracking-[0.2em] sm:block", i === step ? "text-gold" : "text-mist")} aria-current={i === step ? "step" : undefined}>
                {label}
              </span>
            </li>
          ))}
        </ol>
        <p className="mb-6 text-[0.65rem] uppercase tracking-[0.25em] text-mist sm:hidden">
          Etapa {step + 1} de {STEPS.length} · <span className="text-gold">{STEPS[step]}</span>
        </p>

        {step > 0 && (
          <button type="button" onClick={() => go((step - 1) as Step)} className="mb-6 inline-flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-mist hover:text-gold">
            <ArrowLeft className="size-4" /> Voltar
          </button>
        )}

        <AnimatePresence mode="wait" custom={dir}>
          <motion.div key={step} custom={dir} variants={slide} initial="initial" animate="animate" exit="exit" transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}>
            {step === 0 && (
              <section aria-labelledby="st-0">
                <h2 id="st-0" className="font-display text-4xl sm:text-5xl">Qual serviço você deseja?</h2>
                {pro && <p className="mt-2 text-sm text-mist">Serviços realizados por {pro.name}.</p>}
                <ul className="mt-8 grid gap-3 sm:grid-cols-2">
                  {servicesForPro.map((s) => {
                    const ps = pro?.professional_services.find((x) => x.service_id === s.id);
                    return (
                      <li key={s.id}>
                        <button
                          type="button"
                          onClick={() => chooseService(s.id)}
                          className={cn(
                            "group flex h-full w-full flex-col rounded-2xl border p-5 text-left transition-all duration-300 hover:-translate-y-0.5",
                            s.id === serviceId ? "border-gold bg-gold/[0.06]" : "border-white/10 bg-white/[0.02] hover:border-gold/50",
                          )}
                        >
                          <span className="flex items-start justify-between gap-3">
                            <span className="font-display text-2xl text-bone">{s.name}</span>
                            <span className="whitespace-nowrap font-display text-xl text-gold-soft">{formatPrice(ps?.price_cents ?? s.price_cents)}</span>
                          </span>
                          {s.description && <span className="mt-2 line-clamp-2 text-sm text-mist">{s.description}</span>}
                          <span className="mt-auto inline-flex items-center gap-1.5 pt-4 text-xs text-silver">
                            <Clock className="size-3.5 text-gold" /> {formatDuration(ps?.duration_minutes ?? s.duration_minutes)}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
                {servicesForPro.length === 0 && <p className="mt-8 text-mist">Nenhum serviço disponível para agendamento online no momento.</p>}
              </section>
            )}

            {step === 1 && service && (
              <section aria-labelledby="st-1">
                <h2 id="st-1" className="font-display text-4xl sm:text-5xl">Com quem?</h2>
                <p className="mt-2 text-sm text-mist">Profissionais que realizam {service.name}.</p>
                <ul className="mt-8 grid gap-3 sm:grid-cols-2">
                  {prosForService.map((p) => {
                    const ps = p.professional_services.find((x) => x.service_id === service.id);
                    return (
                      <li key={p.id}>
                        <button
                          type="button"
                          onClick={() => choosePro(p.id)}
                          className={cn(
                            "flex w-full items-center gap-4 rounded-2xl border p-4 text-left transition-all duration-300 hover:-translate-y-0.5",
                            p.id === proId ? "border-gold bg-gold/[0.06]" : "border-white/10 bg-white/[0.02] hover:border-gold/50",
                          )}
                        >
                          <span className="relative size-16 shrink-0 overflow-hidden rounded-full border border-gold/30 bg-steel">
                            {p.photo_url ? (
                              <Image src={p.photo_url} alt="" fill sizes="64px" className="object-cover" />
                            ) : (
                              <span className="grid size-full place-items-center font-display text-xl italic text-gold">{p.name.slice(0, 1)}</span>
                            )}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block font-display text-2xl text-bone">{p.name}</span>
                            {p.specialties.length > 0 && <span className="block truncate text-xs text-mist">{p.specialties.join(" · ")}</span>}
                          </span>
                          <span className="font-display text-lg text-gold-soft">{formatPrice(ps?.price_cents ?? service.price_cents)}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}

            {step === 2 && service && pro && (
              <section aria-labelledby="st-2">
                <h2 id="st-2" className="font-display text-4xl sm:text-5xl">Quando?</h2>
                <p className="mt-2 text-sm text-mist">Horários livres de {pro.name} para {service.name} ({formatDuration(duration)}).</p>
                <div className="mt-8">
                  <SlotPicker
                    serviceId={service.id}
                    professionalId={pro.id}
                    businessHours={businessHours}
                    professionalSchedules={pro.schedules}
                    timezone={settings.timezone}
                    maxAdvanceDays={settings.max_advance_days}
                    date={date}
                    onDateChange={setDate}
                    value={slot}
                    onChange={setSlot}
                  />
                </div>
                {error && <p className="mt-4 rounded-xl border border-danger/30 bg-danger/5 p-4 text-sm text-danger" role="alert">{error}</p>}
                <button type="button" disabled={!slot} onClick={() => go(3)} className={cn(btn.base, btn.gold, "mt-8 w-full sm:w-auto")}>
                  <span className={shine} /> Continuar
                </button>
              </section>
            )}

            {step === 3 && (
              <section aria-labelledby="st-3">
                <h2 id="st-3" className="font-display text-4xl sm:text-5xl">Seus dados</h2>
                <p className="mt-2 text-sm text-mist">Usamos apenas para identificar e contatar você sobre este agendamento.</p>
                <form
                  className="mt-8 space-y-5"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (formValid) go(4);
                  }}
                >
                  <label className="block">
                    <span className="text-[0.65rem] uppercase tracking-[0.25em] text-silver">Nome completo</span>
                    <input
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      autoComplete="name"
                      required
                      minLength={2}
                      maxLength={80}
                      className="mt-2 w-full rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3.5 text-bone outline-none transition-colors placeholder:text-mist/50 focus:border-gold"
                      placeholder="Como devemos te chamar?"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[0.65rem] uppercase tracking-[0.25em] text-silver">Telefone / WhatsApp</span>
                    <input
                      value={phone}
                      onChange={(e) => setPhone(maskPhone(e.target.value))}
                      inputMode="tel"
                      autoComplete="tel-national"
                      required
                      className="mt-2 w-full rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3.5 text-bone outline-none transition-colors placeholder:text-mist/50 focus:border-gold"
                      placeholder="(84) 90000-0000"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[0.65rem] uppercase tracking-[0.25em] text-silver">Observações (opcional)</span>
                    <textarea
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      maxLength={500}
                      rows={3}
                      className="mt-2 w-full resize-none rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3.5 text-bone outline-none transition-colors placeholder:text-mist/50 focus:border-gold"
                      placeholder="Alguma preferência para o corte?"
                    />
                  </label>
                  <div aria-hidden="true" className="absolute -left-[9999px]">
                    <label>
                      Site
                      <input tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
                    </label>
                  </div>
                  <button type="submit" disabled={!formValid} className={cn(btn.base, btn.gold, "w-full sm:w-auto")}>
                    <span className={shine} /> Revisar agendamento
                  </button>
                </form>
              </section>
            )}

            {step === 4 && service && pro && slot && (
              <section aria-labelledby="st-4">
                <h2 id="st-4" className="font-display text-4xl sm:text-5xl">Tudo certo?</h2>
                <dl className="mt-8 divide-y divide-white/10 rounded-2xl border border-white/10">
                  {[
                    ["Serviço", `${service.name} · ${formatDuration(duration)}`],
                    ["Profissional", pro.name],
                    ["Data", date ? formatLongDate(date) : ""],
                    ["Horário", slot.time],
                    ["Valor", formatPrice(price)],
                    ["Cliente", `${name} · ${formatPhone(phoneDigits)}`],
                  ].map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-4 px-5 py-4 text-sm">
                      <dt className="text-mist">{k}</dt>
                      <dd className="text-right first-letter:uppercase text-bone">{v}</dd>
                    </div>
                  ))}
                </dl>
                {error && <p className="mt-4 rounded-xl border border-danger/30 bg-danger/5 p-4 text-sm text-danger" role="alert">{error}</p>}
                <button type="button" onClick={submit} disabled={submitting} className={cn(btn.base, btn.gold, "mt-8 w-full")}>
                  <span className={shine} />
                  {submitting ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
                  {submitting ? "Registrando..." : "Confirmar agendamento"}
                </button>
                <p className="mt-4 text-center text-xs text-mist">
                  Ao confirmar, seu horário fica reservado em nosso sistema.
                  {settings.allow_customer_cancel && ` Cancelamentos online até ${settings.cancel_min_hours}h antes.`}
                </p>
              </section>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* resumo */}
      <aside className="h-fit rounded-3xl border border-white/10 bg-graphite/50 p-6 lg:sticky lg:top-28" aria-label="Resumo">
        <p className="eyebrow">Seu agendamento</p>
        <ul className="mt-5 space-y-4 text-sm">
          <li className="flex gap-3">
            <Scissors className="mt-0.5 size-4 text-gold" />
            <button type="button" className="text-left hover:text-gold" onClick={() => go(0)}>
              {service ? service.name : <span className="text-mist">Escolha o serviço</span>}
            </button>
          </li>
          <li className="flex gap-3">
            <User className="mt-0.5 size-4 text-gold" />
            <button type="button" className="text-left hover:text-gold disabled:hover:text-inherit" disabled={!service} onClick={() => go(1)}>
              {pro ? pro.name : <span className="text-mist">Escolha o profissional</span>}
            </button>
          </li>
          <li className="flex gap-3">
            <Clock className="mt-0.5 size-4 text-gold" />
            <span>{slot && date ? `${formatLongDate(date)} · ${slot.time}` : <span className="text-mist">Escolha data e horário</span>}</span>
          </li>
        </ul>
        {service && (
          <div className="mt-6 flex items-baseline justify-between border-t border-white/10 pt-5">
            <span className="text-xs uppercase tracking-[0.2em] text-mist">Total</span>
            <span className="font-display text-3xl text-gold-soft">{formatPrice(price)}</span>
          </div>
        )}
        <a
          href={waLink(settings.whatsapp, service ? waMessages.serviceInterest(settings.business_name, service.name, pro?.name) : waMessages.question(settings.business_name))}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-6 inline-flex items-center gap-2 text-xs text-mist hover:text-gold"
        >
          <WhatsAppIcon className="size-4" /> Dúvidas? Fale no WhatsApp
        </a>
        <Link href="/" className="mt-3 block text-xs text-mist hover:text-gold">
          ← Voltar ao site
        </Link>
      </aside>
    </div>
  );
}
