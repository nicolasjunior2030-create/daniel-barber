"use client";
import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";

const NAME = "DANIEL BARBER";

/**
 * Abertura cinematográfica exibida uma vez por sessão.
 * Um script inline (IntroGate) marca <html data-intro="seen"> antes da pintura
 * para que visitas repetidas não vejam nenhum "flash".
 */
export function Intro() {
  const reduce = useReducedMotion();
  const [show, setShow] = useState(true);

  useEffect(() => {
    // Em visitas repetidas o CSS já oculta a abertura (html[data-intro="seen"]).
    if (document.documentElement.dataset.intro === "seen" || reduce) return;
    try {
      sessionStorage.setItem("db-intro", "1");
    } catch {}
    document.body.style.overflow = "hidden";
    const t = setTimeout(() => {
      setShow(false);
      document.body.style.overflow = "";
    }, 2300);
    return () => {
      clearTimeout(t);
      document.body.style.overflow = "";
    };
  }, [reduce]);

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          className="intro-overlay fixed inset-0 z-[100] flex items-center justify-center overflow-hidden"
          aria-hidden="true"
          exit={{ opacity: 1 }}
          transition={{ duration: 1 }}
        >
          <motion.div
            className="absolute inset-x-0 top-0 h-1/2 bg-ink"
            exit={{ y: "-100%" }}
            transition={{ duration: 1, ease: [0.76, 0, 0.24, 1] }}
          />
          <motion.div
            className="absolute inset-x-0 bottom-0 h-1/2 bg-ink"
            exit={{ y: "100%" }}
            transition={{ duration: 1, ease: [0.76, 0, 0.24, 1] }}
          />
          <motion.div className="relative flex flex-col items-center" exit={{ opacity: 0, scale: 0.96 }} transition={{ duration: 0.4 }}>
            <div className="flex overflow-hidden font-display text-[1.6rem] tracking-[0.18em] text-bone sm:text-5xl sm:tracking-[0.3em]">
              {NAME.split("").map((ch, i) => (
                <motion.span
                  key={i}
                  initial={{ y: "110%" }}
                  animate={{ y: 0 }}
                  transition={{ delay: 0.25 + i * 0.045, duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
                  className="inline-block"
                >
                  {ch === " " ? " " : ch}
                </motion.span>
              ))}
            </div>
            <motion.span
              className="hairline mt-6 block h-px w-56 origin-center"
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ delay: 0.6, duration: 1.2, ease: [0.22, 1, 0.36, 1] }}
            />
            <motion.span
              className="eyebrow mt-5"
              initial={{ opacity: 0, letterSpacing: "0.6em" }}
              animate={{ opacity: 1, letterSpacing: "0.32em" }}
              transition={{ delay: 1.1, duration: 0.9 }}
            >
              Natal · RN
            </motion.span>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Script executado antes da pintura: evita exibir a abertura em visitas repetidas. */
export function IntroGate() {
  const code = `try{if(sessionStorage.getItem('db-intro')||matchMedia('(prefers-reduced-motion: reduce)').matches){document.documentElement.dataset.intro='seen'}}catch(e){document.documentElement.dataset.intro='seen'}`;
  return <script dangerouslySetInnerHTML={{ __html: code }} />;
}
