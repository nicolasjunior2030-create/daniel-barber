"use client";
import Link from "next/link";
import { motion } from "motion/react";
import { ArrowUpRight } from "lucide-react";
import { btn, shine } from "@/components/ui/buttons";
import { cn } from "@/components/ui/cn";
import { WhatsAppIcon } from "@/components/ui/icons";
import { waLink, waMessages } from "@/lib/whatsapp";

export function FinalCta({ whatsapp, businessName, tagline }: { whatsapp: string; businessName: string; tagline: string }) {
  return (
    <section aria-label="Agende seu horário" className="grain relative overflow-hidden py-28 sm:py-40">
      <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_center,rgba(198,164,103,0.18),transparent_60%)]" />
      <div className="mx-auto max-w-5xl px-5 text-center sm:px-8">
        <motion.p
          className="eyebrow"
          initial={{ opacity: 0, letterSpacing: "0.6em" }}
          whileInView={{ opacity: 1, letterSpacing: "0.32em" }}
          viewport={{ once: true }}
          transition={{ duration: 1.2 }}
        >
          Sua próxima versão começa aqui
        </motion.p>
        <motion.h2
          className="mt-6 font-display text-[3rem] font-medium leading-[0.92] sm:text-8xl"
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
        >
          {tagline.split(".").filter(Boolean)[0]}.
          <em className="text-gold-gradient block font-normal">{tagline.split(".").filter(Boolean).slice(1).join(".").trim() || businessName}</em>
        </motion.h2>
        <motion.div
          className="mt-12 flex flex-col items-center justify-center gap-3 sm:flex-row"
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 0.25, duration: 0.9 }}
        >
          <Link href="/agendar" className={cn(btn.base, btn.gold, "w-full sm:w-auto")}>
            <span className={shine} /> Agendar horário <ArrowUpRight className="size-4" />
          </Link>
          <a
            href={waLink(whatsapp, waMessages.booking(businessName))}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(btn.base, btn.ghost, "w-full sm:w-auto")}
          >
            <WhatsAppIcon className="size-4" /> Agendar pelo WhatsApp
          </a>
        </motion.div>
      </div>
    </section>
  );
}
