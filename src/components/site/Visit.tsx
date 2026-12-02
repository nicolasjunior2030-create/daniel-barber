"use client";
import { useSyncExternalStore } from "react";

const noopSubscribe = () => () => {};
import { MapPin, Navigation, Phone, AtSign, Mail } from "lucide-react";
import { Reveal, SectionHeading } from "@/components/ui/Reveal";
import { btn } from "@/components/ui/buttons";
import { cn } from "@/components/ui/cn";
import { WhatsAppIcon } from "@/components/ui/icons";
import { formatPhone } from "@/lib/format";
import { WEEKDAY_NAMES, zonedParts } from "@/lib/time";
import { waLink, waMessages } from "@/lib/whatsapp";
import type { BusinessSettings, Schedule } from "@/lib/types";

function hoursLabel(h: Schedule | undefined) {
  if (!h) return "—";
  if (h.is_open && h.open_time && h.close_time) {
    const base = `${h.open_time.slice(0, 5)} às ${h.close_time.slice(0, 5)}`;
    return h.break_start && h.break_end ? `${base} (intervalo ${h.break_start.slice(0, 5)}–${h.break_end.slice(0, 5)})` : base;
  }
  return h.note || "Fechado";
}

export function Visit({ settings, hours, mapsQuery, address }: { settings: BusinessSettings; hours: Schedule[]; mapsQuery: string; address: string }) {
  // dia atual só no cliente (evita divergência de hidratação)
  const today = useSyncExternalStore(
    noopSubscribe,
    () => zonedParts(new Date(), settings.timezone).weekday,
    () => null,
  );
  const order = [1, 2, 3, 4, 5, 6, 0];
  const directions = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(mapsQuery)}`;

  return (
    <section id="visite" aria-labelledby="visite-title" className="relative border-t border-white/5 bg-coal py-24 sm:py-36">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <SectionHeading id="visite-title" eyebrow="Visite" title="No coração da" italic="Cidade Alta." />

        <div className="mt-16 grid gap-10 lg:grid-cols-[0.9fr_1.1fr]">
          <div className="space-y-10">
            <Reveal>
              <h3 className="text-[0.68rem] uppercase tracking-[0.28em] text-silver">Endereço</h3>
              <p className="mt-4 flex gap-3 font-display text-3xl leading-tight text-bone">
                <MapPin className="mt-1.5 size-5 shrink-0 text-gold" />
                <span>
                  {settings.address_street}
                  {settings.address_reference && <span className="block text-xl italic text-silver">{settings.address_reference}</span>}
                  <span className="mt-1 block font-sans text-sm text-mist">
                    {[settings.address_district, `${settings.address_city} - ${settings.address_state}`].filter(Boolean).join(", ")}
                    {settings.address_postal_code ? ` · CEP ${settings.address_postal_code}` : ""}
                  </span>
                </span>
              </p>
            </Reveal>

            <Reveal delay={0.08}>
              <h3 className="text-[0.68rem] uppercase tracking-[0.28em] text-silver">Horário de funcionamento</h3>
              <dl className="mt-4 divide-y divide-white/[0.07] border-y border-white/[0.07]">
                {order.map((d) => {
                  const h = hours.find((x) => x.weekday === d);
                  const isToday = today === d;
                  return (
                    <div key={d} className={cn("flex items-center justify-between gap-4 py-3.5 text-sm", isToday && "text-gold-soft")}>
                      <dt className="flex items-center gap-3">
                        {WEEKDAY_NAMES[d]}
                        {isToday && <span className="rounded-full border border-gold/40 px-2 py-0.5 text-[0.58rem] uppercase tracking-[0.2em] text-gold">Hoje</span>}
                      </dt>
                      <dd className={cn("text-right", !h?.is_open && "text-mist")}>{hoursLabel(h)}</dd>
                    </div>
                  );
                })}
              </dl>
            </Reveal>

            <Reveal delay={0.16} className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <a href={directions} target="_blank" rel="noopener noreferrer" className={cn(btn.base, btn.ghost)}>
                <Navigation className="size-4" /> Como chegar
              </a>
              <a href={waLink(settings.whatsapp, waMessages.question(settings.business_name))} target="_blank" rel="noopener noreferrer" className={cn(btn.base, btn.dark)}>
                <WhatsAppIcon className="size-4" /> Tirar dúvidas
              </a>
            </Reveal>

            <Reveal delay={0.2} className="flex flex-wrap gap-x-8 gap-y-3 text-sm text-mist">
              <a className="inline-flex items-center gap-2 hover:text-gold" href={waLink(settings.whatsapp)} target="_blank" rel="noopener noreferrer">
                <WhatsAppIcon className="size-4" /> {formatPhone(settings.whatsapp)}
              </a>
              {settings.phone && (
                <a className="inline-flex items-center gap-2 hover:text-gold" href={`tel:+${settings.phone.startsWith("55") ? settings.phone : `55${settings.phone}`}`}>
                  <Phone className="size-4" /> {formatPhone(settings.phone)}
                </a>
              )}
              {settings.instagram && (
                <a className="inline-flex items-center gap-2 hover:text-gold" href={`https://instagram.com/${settings.instagram}`} target="_blank" rel="noopener noreferrer">
                  <AtSign className="size-4" /> @{settings.instagram}
                </a>
              )}
              {settings.email && (
                <a className="inline-flex items-center gap-2 hover:text-gold" href={`mailto:${settings.email}`}>
                  <Mail className="size-4" /> {settings.email}
                </a>
              )}
            </Reveal>
          </div>

          <Reveal delay={0.1} className="relative min-h-[420px] overflow-hidden rounded-2xl border border-white/10 bg-graphite">
            <iframe
              title={`Mapa: ${address}`}
              src={`https://www.google.com/maps?q=${encodeURIComponent(mapsQuery)}&output=embed`}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              className="absolute inset-0 h-full w-full grayscale invert-[0.92] hue-rotate-180 contrast-[0.9]"
            />
            <div className="pointer-events-none absolute inset-0 rounded-2xl ring-1 ring-inset ring-gold/20" />
          </Reveal>
        </div>
      </div>
    </section>
  );
}
