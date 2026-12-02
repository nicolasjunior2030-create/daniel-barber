"use client";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { AnimatePresence, motion, useMotionValue, useSpring, useTransform, useReducedMotion } from "motion/react";
import { ArrowUpRight, Clock, X } from "lucide-react";
import { Reveal, SectionHeading } from "@/components/ui/Reveal";
import { btn, shine } from "@/components/ui/buttons";
import { cn } from "@/components/ui/cn";
import { WhatsAppIcon } from "@/components/ui/icons";
import { formatDuration, formatPrice } from "@/lib/format";
import { WEEKDAY_SHORT } from "@/lib/time";
import { waLink, waMessages } from "@/lib/whatsapp";
import type { ProfessionalWithDetails, Schedule, Service } from "@/lib/types";

function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();
}

function workDays(pro: ProfessionalWithDetails, shopHours: Schedule[]) {
  const source = pro.schedules.length ? pro.schedules : shopHours;
  const shopOpen = new Set(shopHours.filter((h) => h.is_open).map((h) => h.weekday));
  return [1, 2, 3, 4, 5, 6, 0].map((d) => {
    const s = source.find((x) => x.weekday === d);
    const open = Boolean(s?.is_open && shopOpen.has(d));
    return { weekday: d, open, from: s?.open_time?.slice(0, 5), to: s?.close_time?.slice(0, 5) };
  });
}

function Portrait({ pro, sizes }: { pro: ProfessionalWithDetails; sizes: string }) {
  return pro.photo_url ? (
    <Image src={pro.photo_url} alt={`Foto de ${pro.name}`} fill sizes={sizes} className="object-cover" />
  ) : (
    <div className="absolute inset-0 grid place-items-center bg-[radial-gradient(ellipse_at_top,rgba(198,164,103,0.22),transparent_65%)]">
      <span className="font-display text-8xl italic text-gold/70">{initials(pro.name)}</span>
    </div>
  );
}

function Card({ pro, index, onOpen }: { pro: ProfessionalWithDetails; index: number; onOpen: () => void }) {
  const reduce = useReducedMotion();
  const mx = useMotionValue(0.5);
  const my = useMotionValue(0.5);
  const rx = useSpring(useTransform(my, [0, 1], reduce ? [0, 0] : [6, -6]), { stiffness: 150, damping: 18 });
  const ry = useSpring(useTransform(mx, [0, 1], reduce ? [0, 0] : [-6, 6]), { stiffness: 150, damping: 18 });

  return (
    <motion.article
      initial={{ opacity: 0, y: 40 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-10% 0px" }}
      transition={{ duration: 0.9, delay: (index % 3) * 0.12, ease: [0.22, 1, 0.36, 1] }}
      style={{ perspective: 1000 }}
      className="group"
    >
      <motion.div
        style={{ rotateX: rx, rotateY: ry, transformStyle: "preserve-3d" }}
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          mx.set((e.clientX - r.left) / r.width);
          my.set((e.clientY - r.top) / r.height);
        }}
        onPointerLeave={() => {
          mx.set(0.5);
          my.set(0.5);
        }}
        className="relative overflow-hidden rounded-2xl border border-white/10 bg-graphite"
      >
        <button type="button" onClick={onOpen} className="block w-full text-left" aria-label={`Ver perfil de ${pro.name}`}>
          <div className="relative aspect-[4/5] overflow-hidden">
            <div className="absolute inset-0 transition-transform duration-[1.4s] ease-[var(--ease-cinema)] group-hover:scale-[1.06]">
              <Portrait pro={pro} sizes="(min-width:1024px) 30vw, (min-width:640px) 45vw, 100vw" />
            </div>
            <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/20 to-transparent" />
            <div className="absolute inset-3 rounded-xl border border-gold/0 transition-colors duration-700 group-hover:border-gold/40" />
            <div className="absolute inset-x-0 bottom-0 p-6" style={{ transform: "translateZ(40px)" }}>
              {pro.role_title && <p className="eyebrow">{pro.role_title}</p>}
              <h3 className="mt-2 font-display text-4xl text-bone">{pro.name}</h3>
              {pro.specialties.length > 0 && (
                <ul className="mt-4 flex flex-wrap gap-2">
                  {pro.specialties.slice(0, 4).map((sp) => (
                    <li key={sp} className="rounded-full border border-white/15 bg-ink/40 px-3 py-1 text-[0.65rem] uppercase tracking-[0.15em] text-silver backdrop-blur">
                      {sp}
                    </li>
                  ))}
                </ul>
              )}
              <span className="mt-5 inline-flex items-center gap-2 text-[0.68rem] uppercase tracking-[0.22em] text-gold opacity-80 transition-all duration-500 group-hover:gap-3 group-hover:opacity-100">
                Ver perfil completo <ArrowUpRight className="size-3.5" />
              </span>
            </div>
          </div>
        </button>
        <div className="border-t border-white/10 p-4">
          <Link href={`/agendar?profissional=${pro.id}`} className={cn(btn.base, btn.gold, btn.sm, "w-full")}>
            <span className={shine} />
            Agendar com {pro.name.split(" ")[0]}
          </Link>
        </div>
      </motion.div>
    </motion.article>
  );
}

function ProfileModal({
  pro,
  services,
  shopHours,
  whatsapp,
  businessName,
  onClose,
}: {
  pro: ProfessionalWithDetails;
  services: Service[];
  shopHours: Schedule[];
  whatsapp: string;
  businessName: string;
  onClose: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  const offered = pro.professional_services
    .map((ps) => {
      const s = services.find((x) => x.id === ps.service_id);
      return s ? { ...s, price: ps.price_cents ?? s.price_cents, duration: ps.duration_minutes ?? s.duration_minutes } : null;
    })
    .filter(Boolean) as (Service & { price: number | null; duration: number })[];

  return (
    <motion.div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-ink/80 backdrop-blur-md sm:items-center sm:p-6"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby="pro-modal-title"
        className="relative grid max-h-[92svh] w-full max-w-4xl overflow-y-auto rounded-t-3xl border border-white/10 bg-coal sm:grid-cols-[0.9fr_1.1fr] sm:rounded-3xl"
        initial={{ y: 60, opacity: 0, scale: 0.98 }}
        animate={{ y: 0, opacity: 1, scale: 1 }}
        exit={{ y: 40, opacity: 0 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 z-10 grid size-10 place-items-center rounded-full border border-white/15 bg-ink/60 backdrop-blur"
          aria-label="Fechar"
        >
          <X className="size-4" />
        </button>
        <div className="relative aspect-[4/3] sm:aspect-auto sm:min-h-full">
          <Portrait pro={pro} sizes="(min-width:640px) 40vw, 100vw" />
          <div className="absolute inset-0 bg-gradient-to-t from-coal via-transparent to-transparent sm:bg-gradient-to-r" />
        </div>
        <div className="p-6 sm:p-10">
          {pro.role_title && <p className="eyebrow">{pro.role_title}</p>}
          <h3 id="pro-modal-title" className="mt-2 font-display text-5xl text-bone">
            {pro.name}
          </h3>
          {pro.specialties.length > 0 && (
            <ul className="mt-4 flex flex-wrap gap-2">
              {pro.specialties.map((sp) => (
                <li key={sp} className="rounded-full border border-gold/30 px-3 py-1 text-[0.65rem] uppercase tracking-[0.15em] text-gold-soft">
                  {sp}
                </li>
              ))}
            </ul>
          )}
          {pro.bio && <p className="mt-6 whitespace-pre-line leading-relaxed text-mist">{pro.bio}</p>}

          <h4 className="mt-8 text-[0.68rem] uppercase tracking-[0.28em] text-silver">Dias de atendimento</h4>
          <ul className="mt-3 grid grid-cols-7 gap-1.5">
            {workDays(pro, shopHours).map((d) => (
              <li
                key={d.weekday}
                className={cn(
                  "rounded-lg border py-2 text-center text-[0.65rem] uppercase tracking-wider",
                  d.open ? "border-gold/40 text-bone" : "border-white/5 text-mist/50 line-through",
                )}
                title={d.open && d.from ? `${d.from}–${d.to}` : "Sem atendimento"}
              >
                {WEEKDAY_SHORT[d.weekday]}
              </li>
            ))}
          </ul>

          {offered.length > 0 && (
            <>
              <h4 className="mt-8 text-[0.68rem] uppercase tracking-[0.28em] text-silver">Serviços</h4>
              <ul className="mt-3 divide-y divide-white/5">
                {offered.map((s) => (
                  <li key={s.id} className="flex items-center justify-between gap-4 py-3">
                    <div>
                      <p className="text-bone">{s.name}</p>
                      <p className="mt-0.5 inline-flex items-center gap-1.5 text-xs text-mist">
                        <Clock className="size-3" /> {formatDuration(s.duration)}
                      </p>
                    </div>
                    <span className="font-display text-xl text-gold-soft">{formatPrice(s.price)}</span>
                  </li>
                ))}
              </ul>
            </>
          )}

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link href={`/agendar?profissional=${pro.id}`} className={cn(btn.base, btn.gold, "flex-1")}>
              <span className={shine} /> Agendar com {pro.name.split(" ")[0]}
            </Link>
            <a
              href={waLink(whatsapp, `Olá, ${businessName}! Gostaria de falar sobre um horário com ${pro.name}.`)}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(btn.base, btn.ghost)}
            >
              <WhatsAppIcon className="size-4" /> WhatsApp
            </a>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

export function Professionals({
  professionals,
  services,
  shopHours,
  whatsapp,
  businessName,
}: {
  professionals: ProfessionalWithDetails[];
  services: Service[];
  shopHours: Schedule[];
  whatsapp: string;
  businessName: string;
}) {
  const [openId, setOpenId] = useState<string | null>(null);
  const open = professionals.find((p) => p.id === openId);

  return (
    <section id="profissionais" aria-labelledby="profissionais-title" className="relative border-t border-white/5 bg-coal py-24 sm:py-36">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <SectionHeading
          id="profissionais-title"
          eyebrow="Profissionais"
          title="Mãos que"
          italic="assinam."
          description="Conheça a equipe, veja as especialidades de cada um e agende direto com quem você prefere."
        />

        {professionals.length === 0 ? (
          <Reveal className="mt-16 rounded-2xl border border-dashed border-white/10 bg-graphite/40 p-10 text-center">
            <p className="font-display text-3xl text-bone">Equipe em apresentação</p>
            <p className="mx-auto mt-3 max-w-md text-mist">
              Em breve você poderá conhecer cada profissional por aqui. Para agendar agora, fale com a gente.
            </p>
            <a
              href={waLink(whatsapp, waMessages.booking(businessName))}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(btn.base, btn.gold, "mt-8")}
            >
              <WhatsAppIcon className="size-4" /> Agendar pelo WhatsApp
            </a>
          </Reveal>
        ) : (
          <div className="mt-16 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {professionals.map((p, i) => (
              <Card key={p.id} pro={p} index={i} onOpen={() => setOpenId(p.id)} />
            ))}
          </div>
        )}
      </div>

      <AnimatePresence>
        {open && (
          <ProfileModal
            pro={open}
            services={services}
            shopHours={shopHours}
            whatsapp={whatsapp}
            businessName={businessName}
            onClose={() => setOpenId(null)}
          />
        )}
      </AnimatePresence>
    </section>
  );
}
