"use client";
import Link from "next/link";
import { motion } from "motion/react";
import { ArrowUpRight, Clock } from "lucide-react";
import { Reveal, SectionHeading } from "@/components/ui/Reveal";
import { WhatsAppIcon } from "@/components/ui/icons";
import { btn } from "@/components/ui/buttons";
import { cn } from "@/components/ui/cn";
import { formatDuration, formatPrice } from "@/lib/format";
import { waLink, waMessages } from "@/lib/whatsapp";
import type { Service } from "@/lib/types";

export function Services({ services, whatsapp, businessName }: { services: Service[]; whatsapp: string; businessName: string }) {
  return (
    <section id="servicos" aria-labelledby="servicos-title" className="relative py-24 sm:py-36">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
          <SectionHeading
            id="servicos-title"
            eyebrow="Serviços"
            title="O ritual"
            italic="completo."
            description="Escolha o serviço e agende em poucos toques. Valores e duração podem variar conforme o profissional."
          />
          <Reveal delay={0.2}>
            <Link href="/agendar" className={cn(btn.base, btn.ghost)}>
              Ver horários disponíveis <ArrowUpRight className="size-4" />
            </Link>
          </Reveal>
        </div>

        {services.length === 0 ? (
          <Reveal className="mt-16 rounded-2xl border border-dashed border-white/10 bg-graphite/40 p-10 text-center">
            <p className="font-display text-3xl text-bone">Tabela de serviços em atualização</p>
            <p className="mx-auto mt-3 max-w-md text-mist">
              Estamos cadastrando nossos serviços e valores. Enquanto isso, fale com a gente pelo WhatsApp.
            </p>
            <a
              href={waLink(whatsapp, waMessages.booking(businessName))}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(btn.base, btn.gold, "mt-8")}
            >
              <WhatsAppIcon className="size-4" /> Consultar pelo WhatsApp
            </a>
          </Reveal>
        ) : (
          <ul className="mt-16 divide-y divide-white/[0.07] border-y border-white/[0.07]">
            {services.map((s, i) => (
              <motion.li
                key={s.id}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-8% 0px" }}
                transition={{ duration: 0.8, delay: Math.min(i, 6) * 0.06, ease: [0.22, 1, 0.36, 1] }}
                className="group relative"
              >
                <span className="absolute inset-0 origin-left scale-x-0 bg-gradient-to-r from-gold/[0.07] to-transparent transition-transform duration-700 ease-[var(--ease-cinema)] group-hover:scale-x-100" />
                <div className="relative grid gap-4 py-7 sm:grid-cols-[3rem_1fr_auto] sm:items-center sm:gap-8 sm:px-4">
                  <span className="hidden font-sans text-xs tracking-[0.3em] text-gold sm:block">{String(i + 1).padStart(2, "0")}</span>
                  <div>
                    <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                      <h3 className="font-display text-[1.9rem] leading-tight text-bone transition-colors duration-500 group-hover:text-gold-soft">
                        {s.name}
                      </h3>
                      {s.category && <span className="text-[0.65rem] uppercase tracking-[0.25em] text-mist">{s.category}</span>}
                    </div>
                    {s.description && <p className="mt-2 max-w-2xl text-sm leading-relaxed text-mist">{s.description}</p>}
                    <p className="mt-3 inline-flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-silver">
                      <Clock className="size-3.5 text-gold" /> {formatDuration(s.duration_minutes)}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 sm:flex-nowrap sm:justify-end">
                    <span className="mr-2 font-display text-3xl text-bone">
                      {s.price_cents === null ? <span className="text-xl italic text-silver">Sob consulta</span> : formatPrice(s.price_cents)}
                    </span>
                    <Link href={`/agendar?servico=${s.id}`} className={cn(btn.base, btn.gold, btn.sm)} aria-label={`Agendar ${s.name}`}>
                      Agendar
                    </Link>
                    <a
                      href={waLink(whatsapp, waMessages.serviceInterest(businessName, s.name))}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="grid size-10 place-items-center rounded-full border border-white/15 text-silver transition-colors hover:border-gold hover:text-gold"
                      aria-label={`Tenho interesse em ${s.name} — falar no WhatsApp`}
                      title="Tenho interesse — WhatsApp"
                    >
                      <WhatsAppIcon className="size-4" />
                    </a>
                  </div>
                </div>
              </motion.li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
