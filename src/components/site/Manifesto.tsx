"use client";
import Image from "next/image";
import { motion, useScroll, useTransform, useReducedMotion } from "motion/react";
import { useRef } from "react";
import { Reveal } from "@/components/ui/Reveal";
import type { BusinessSettings } from "@/lib/types";

const PILLARS = [
  { n: "01", title: "Precisão", text: "Acabamento minucioso, linha por linha, do degradê ao contorno da barba." },
  { n: "02", title: "Estilo", text: "Um corte pensado para o seu rosto, sua rotina e a imagem que você quer transmitir." },
  { n: "03", title: "Confiança", text: "Ambiente cuidado, horário marcado e respeito pelo seu tempo." },
];

const WORDS = ["Precisão", "Estilo", "Confiança", "Assinatura", "Cuidado", "Respeito"];

export function Manifesto({ settings }: { settings: BusinessSettings }) {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const x = useTransform(scrollYProgress, [0, 1], ["4%", reduce ? "4%" : "-22%"]);

  return (
    <section ref={ref} id="manifesto" aria-labelledby="manifesto-title" className="relative overflow-hidden border-y border-white/5 bg-coal py-24 sm:py-36">
      <div aria-hidden="true" className="relative mb-20 overflow-hidden border-y border-white/5 py-5">
        <div className="animate-marquee flex w-max gap-12 whitespace-nowrap font-display text-2xl italic text-mist/70 sm:text-3xl">
          {[...WORDS, ...WORDS, ...WORDS, ...WORDS].map((w, i) => (
            <span key={i} className="flex items-center gap-12">
              {w} <span className="text-gold not-italic">✦</span>
            </span>
          ))}
        </div>
      </div>

      <div className="mx-auto grid max-w-7xl gap-16 px-5 sm:px-8 lg:grid-cols-2 lg:gap-24">
        <div>
          <Reveal className="flex items-center gap-4">
            <span className="hairline block h-px w-12" />
            <span className="eyebrow">A experiência</span>
          </Reveal>
          <Reveal delay={0.08}>
            <h2 id="manifesto-title" className="mt-6 font-display text-[2.6rem] font-medium leading-[0.98] sm:text-6xl">
              Mais que um corte, <em className="text-gold-gradient font-normal">uma assinatura.</em>
            </h2>
          </Reveal>
          <Reveal delay={0.16}>
            <p className="mt-8 max-w-xl whitespace-pre-line text-[1.02rem] leading-relaxed text-mist">
              {settings.about_text ||
                `Na ${settings.business_name}, cada atendimento começa com uma conversa e termina com um acabamento que fala por você. Técnica, atenção aos detalhes e um ambiente pensado para que você saia exatamente como imaginou.`}
            </p>
          </Reveal>

          <div className="mt-14 grid gap-px overflow-hidden rounded-2xl border border-white/5 bg-white/5 sm:grid-cols-3">
            {PILLARS.map((p, i) => (
              <Reveal key={p.n} delay={0.1 * i} className="group bg-coal p-6 transition-colors duration-500 hover:bg-graphite">
                <span className="font-sans text-[0.65rem] tracking-[0.3em] text-gold">{p.n}</span>
                <h3 className="mt-4 font-display text-2xl text-bone">{p.title}</h3>
                <p className="mt-3 text-sm leading-relaxed text-mist">{p.text}</p>
              </Reveal>
            ))}
          </div>
        </div>

        <Reveal delay={0.1} className="relative">
          <div className="relative aspect-[4/5] overflow-hidden rounded-2xl border border-white/10 bg-graphite">
            {settings.about_image_url ? (
              <Image
                src={settings.about_image_url}
                alt={`Ambiente da ${settings.business_name}`}
                fill
                sizes="(min-width:1024px) 40vw, 100vw"
                className="object-cover transition-transform duration-[1.6s] ease-[var(--ease-cinema)] hover:scale-105"
              />
            ) : (
              <div className="absolute inset-0 flex flex-col justify-between bg-[radial-gradient(ellipse_at_top,rgba(198,164,103,0.18),transparent_60%)] p-8 sm:p-10">
                <span className="eyebrow">Daniel Barber</span>
                <motion.p style={{ x }} className="whitespace-nowrap font-display text-[7rem] leading-none text-white/[0.04] sm:text-[10rem]" aria-hidden="true">
                  Assinatura
                </motion.p>
                <div>
                  <p className="font-display text-3xl italic leading-snug text-bone sm:text-4xl">“{settings.tagline}”</p>
                  <span className="hairline mt-6 block h-px w-24" />
                </div>
              </div>
            )}
          </div>
          <div className="pointer-events-none absolute -right-3 -top-3 -z-10 h-full w-full rounded-2xl border border-gold/20" />
        </Reveal>
      </div>
    </section>
  );
}
