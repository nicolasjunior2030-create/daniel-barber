"use client";
import { motion, type HTMLMotionProps } from "motion/react";

type Props = HTMLMotionProps<"div"> & { delay?: number; y?: number };

/** Revela o conteúdo ao entrar na tela durante a rolagem. */
export function Reveal({ delay = 0, y = 28, children, ...rest }: Props) {
  return (
    <motion.div
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -12% 0px" }}
      transition={{ duration: 0.9, delay, ease: [0.22, 1, 0.36, 1] }}
      {...rest}
    >
      {children}
    </motion.div>
  );
}

/** Título de seção com linha dourada animada. */
export function SectionHeading({
  eyebrow,
  title,
  italic,
  description,
  align = "left",
  id,
}: {
  eyebrow: string;
  title: string;
  italic?: string;
  description?: string;
  align?: "left" | "center";
  id?: string;
}) {
  const center = align === "center";
  return (
    <div className={center ? "mx-auto max-w-2xl text-center" : "max-w-2xl"}>
      <Reveal className={`flex items-center gap-4 ${center ? "justify-center" : ""}`}>
        <motion.span
          className="hairline block h-px w-12 origin-left"
          initial={{ scaleX: 0 }}
          whileInView={{ scaleX: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }}
        />
        <span className="eyebrow">{eyebrow}</span>
      </Reveal>
      <Reveal delay={0.08}>
        <h2 id={id} className="mt-5 font-display text-[2.6rem] font-medium leading-[0.95] tracking-tight text-bone sm:text-6xl">
          {title} {italic && <em className="text-gold-gradient font-normal">{italic}</em>}
        </h2>
      </Reveal>
      {description && (
        <Reveal delay={0.16}>
          <p className="mt-6 text-[0.98rem] leading-relaxed text-mist">{description}</p>
        </Reveal>
      )}
    </div>
  );
}
