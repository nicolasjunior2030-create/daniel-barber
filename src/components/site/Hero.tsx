"use client";
import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";
import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import { ArrowDown, ArrowUpRight } from "lucide-react";
import { btn, shine } from "@/components/ui/buttons";
import { cn } from "@/components/ui/cn";
import type { BusinessSettings, Schedule } from "@/lib/types";
import { OpenStatus } from "./OpenStatus";

const ease = [0.22, 1, 0.36, 1] as const;

function SplitWord({ word, delay }: { word: string; delay: number }) {
  return (
    <span className="flex overflow-hidden pb-[0.06em]" aria-hidden="true">
      {word.split("").map((ch, i) => (
        <motion.span
          key={i}
          className="inline-block"
          initial={{ y: "105%", rotate: 4 }}
          animate={{ y: 0, rotate: 0 }}
          transition={{ delay: delay + i * 0.05, duration: 1.1, ease }}
        >
          {ch}
        </motion.span>
      ))}
    </span>
  );
}

/** Composição gráfica (navalha + tesoura em traço) usada enquanto não há fotografia cadastrada. */
function RazorArt() {
  const draw = {
    initial: { pathLength: 0, opacity: 0 },
    animate: { pathLength: 1, opacity: 1 },
  };
  return (
    <svg viewBox="0 0 400 520" fill="none" className="h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id="g-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#e2cd9c" />
          <stop offset="0.5" stopColor="#c6a467" />
          <stop offset="1" stopColor="#9a7b45" />
        </linearGradient>
      </defs>
      {/* navalha */}
      <motion.path
        d="M118 92 L300 274 Q312 292 296 306 L284 316 Q270 326 258 312 L92 120 Q84 104 98 96 Z"
        stroke="url(#g-gold)"
        strokeWidth="1.4"
        {...draw}
        transition={{ duration: 2.4, delay: 0.6, ease }}
      />
      <motion.path d="M128 104 L286 282" stroke="#c6a467" strokeOpacity="0.45" strokeWidth="0.8" {...draw} transition={{ duration: 2, delay: 1.1 }} />
      <motion.path
        d="M258 312 Q236 350 246 400 Q254 440 236 470"
        stroke="url(#g-gold)"
        strokeWidth="1.4"
        strokeLinecap="round"
        {...draw}
        transition={{ duration: 1.8, delay: 1.4, ease }}
      />
      <motion.circle cx="272" cy="292" r="6" stroke="#e2cd9c" strokeWidth="1.2" {...draw} transition={{ duration: 1, delay: 2 }} />
      {/* tesoura */}
      <motion.path
        d="M72 330 L196 440 M72 440 L196 330"
        stroke="#c9c8cd"
        strokeOpacity="0.55"
        strokeWidth="1.1"
        strokeLinecap="round"
        {...draw}
        transition={{ duration: 1.8, delay: 1.2, ease }}
      />
      <motion.circle cx="58" cy="318" r="18" stroke="#c9c8cd" strokeOpacity="0.55" strokeWidth="1.1" {...draw} transition={{ duration: 1.4, delay: 1.6 }} />
      <motion.circle cx="58" cy="452" r="18" stroke="#c9c8cd" strokeOpacity="0.55" strokeWidth="1.1" {...draw} transition={{ duration: 1.4, delay: 1.7 }} />
      <motion.circle cx="134" cy="385" r="3" fill="#c6a467" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 2.4 }} />
    </svg>
  );
}

function RotatingBadge({ text }: { text: string }) {
  return (
    <div className="relative grid size-32 place-items-center sm:size-36">
      <svg viewBox="0 0 200 200" className="animate-spin-slow absolute inset-0" aria-hidden="true">
        <defs>
          <path id="circle" d="M100,100 m-78,0 a78,78 0 1,1 156,0 a78,78 0 1,1 -156,0" />
        </defs>
        <text fill="#c6a467" fontSize="13.5" letterSpacing="5.2" fontFamily="var(--font-manrope)">
          <textPath href="#circle">{text}</textPath>
        </text>
      </svg>
      <span className="font-display text-3xl italic text-bone">DB</span>
    </div>
  );
}

export function Hero({ settings, hours }: { settings: BusinessSettings; hours: Schedule[] }) {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  // Sincroniza a animação com a abertura (que só aparece na primeira visita).
  const [base] = useState(() => (typeof document !== "undefined" && document.documentElement.dataset.intro === "seen" ? 0.15 : 1.9));
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const yArt = useTransform(scrollYProgress, [0, 1], ["0%", reduce ? "0%" : "18%"]);
  const yText = useTransform(scrollYProgress, [0, 1], ["0%", reduce ? "0%" : "-12%"]);
  const fade = useTransform(scrollYProgress, [0, 0.8], [1, 0]);

  const [first, ...rest] = settings.business_name.toUpperCase().split(" ");
  const second = rest.join(" ");
  const badge = `${settings.business_name.toUpperCase()} • ${(settings.address_district || "").toUpperCase()} • ${settings.address_city.toUpperCase()} • `;

  return (
    <section ref={ref} id="inicio" aria-labelledby="hero-title" className="grain relative isolate min-h-[100svh] overflow-hidden">
      {/* fundo */}
      <div className="absolute inset-0 -z-10">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_70%_35%,rgba(198,164,103,0.16),transparent_55%),radial-gradient(ellipse_at_10%_90%,rgba(201,200,205,0.06),transparent_50%)]" />
        <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.035)_1px,transparent_1px)] bg-[size:calc(100%/6)_100%]" />
        {settings.hero_image_url && (
          <div className="absolute inset-0 lg:hidden">
            <Image src={settings.hero_image_url} alt="" fill priority sizes="100vw" className="object-cover opacity-35" />
            <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/70 to-ink/40" />
          </div>
        )}
      </div>

      <div className="mx-auto grid min-h-[100svh] max-w-7xl grid-cols-1 items-center gap-10 px-5 pb-28 pt-32 sm:px-8 lg:grid-cols-[1.15fr_0.85fr] lg:pb-20">
        <motion.div style={{ y: yText, opacity: fade }}>
          <motion.p
            className="eyebrow flex items-center gap-4"
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: base, duration: 0.9, ease }}
          >
            <span className="hairline block h-px w-10" />
            Barbearia · {settings.address_district ? `${settings.address_district} · ` : ""}
            {settings.address_city}/{settings.address_state}
          </motion.p>

          <h1 id="hero-title" className="mt-7 font-display font-semibold leading-[0.82] tracking-[-0.02em]">
            <span className="sr-only">{settings.business_name}</span>
            <span className="block text-[clamp(4.2rem,17vw,11.5rem)] text-bone">
              <SplitWord word={first} delay={base + 0.1} />
            </span>
            {second && (
              <span className="text-gold-gradient block text-[clamp(4.2rem,17vw,11.5rem)] italic font-medium">
                <SplitWord word={second} delay={base + 0.35} />
              </span>
            )}
          </h1>

          <motion.p
            className="mt-8 max-w-md font-display text-2xl italic text-silver sm:text-3xl"
            initial={{ opacity: 0, y: 16, filter: "blur(8px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            transition={{ delay: base + 0.9, duration: 1, ease }}
          >
            {settings.tagline}
          </motion.p>

          <motion.div
            className="mt-10 flex flex-col gap-3 sm:flex-row sm:items-center"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: base + 1.1, duration: 0.9, ease }}
          >
            <Link href="/agendar" className={cn(btn.base, btn.gold)}>
              <span className={shine} />
              Agendar horário
              <ArrowUpRight className="size-4 transition-transform duration-500 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </Link>
            <Link href="/#profissionais" className={cn(btn.base, btn.ghost)}>
              Conhecer os profissionais
            </Link>
          </motion.div>

          <motion.div
            className="mt-10 text-[0.74rem] uppercase tracking-[0.2em] text-mist"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: base + 1.4, duration: 1 }}
          >
            <OpenStatus hours={hours} timezone={settings.timezone} />
          </motion.div>
        </motion.div>

        {/* composição visual */}
        <motion.div style={{ y: yArt }} className="relative mx-auto hidden aspect-[4/5] w-full max-w-md lg:block">
          <motion.div
            className="absolute inset-0 overflow-hidden rounded-t-[220px] rounded-b-xl border border-gold/25 bg-gradient-to-b from-graphite to-coal"
            initial={{ opacity: 0, scale: 0.94, clipPath: "inset(12% 12% 12% 12% round 220px 220px 12px 12px)" }}
            animate={{ opacity: 1, scale: 1, clipPath: "inset(0% 0% 0% 0% round 220px 220px 12px 12px)" }}
            transition={{ delay: base + 0.3, duration: 1.6, ease }}
          >
            {settings.hero_image_url ? (
              <Image
                src={settings.hero_image_url}
                alt={`Corte realizado na ${settings.business_name}`}
                fill
                priority
                sizes="(min-width:1024px) 28rem, 0px"
                className="object-cover"
              />
            ) : (
              <div className="absolute inset-0 p-10">
                <RazorArt />
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-ink/70 via-transparent to-transparent" />
          </motion.div>
          <motion.div
            className="pointer-events-none absolute -inset-3 rounded-t-[232px] rounded-b-2xl border border-gold/10"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: base + 1.2, duration: 1.2 }}
          />
          <motion.div
            className="absolute -bottom-12 -left-16"
            initial={{ opacity: 0, scale: 0.6, rotate: -40 }}
            animate={{ opacity: 1, scale: 1, rotate: 0 }}
            transition={{ delay: base + 1.3, duration: 1.2, ease }}
          >
            <div className="rounded-full bg-ink/80 backdrop-blur">
              <RotatingBadge text={badge} />
            </div>
          </motion.div>
        </motion.div>
      </div>

      <motion.a
        href="#manifesto"
        aria-label="Rolar para o conteúdo"
        className="absolute bottom-8 left-1/2 hidden -translate-x-1/2 flex-col items-center gap-3 text-[0.62rem] uppercase tracking-[0.4em] text-mist sm:flex"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: base + 1.8 }}
      >
        Role
        <motion.span animate={reduce ? undefined : { y: [0, 8, 0] }} transition={{ repeat: Infinity, duration: 2.2 }}>
          <ArrowDown className="size-4 text-gold" />
        </motion.span>
      </motion.a>
    </section>
  );
}
