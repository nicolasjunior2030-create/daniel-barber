"use client";
import { useEffect, useState } from "react";
import type { Schedule } from "@/lib/types";
import { timeToMinutes, toLocalMinutes, zonedParts, WEEKDAY_NAMES } from "@/lib/time";

/** Indica se a barbearia está aberta agora (calculado no fuso da barbearia). */
export function OpenStatus({ hours, timezone, className }: { hours: Schedule[]; timezone: string; className?: string }) {
  const [label, setLabel] = useState<{ open: boolean; text: string } | null>(null);

  useEffect(() => {
    const compute = () => {
      const now = new Date();
      const weekday = zonedParts(now, timezone).weekday;
      const mins = toLocalMinutes(now, timezone);
      const today = hours.find((h) => h.weekday === weekday);
      if (today?.is_open && today.open_time && today.close_time) {
        const o = timeToMinutes(today.open_time);
        const c = timeToMinutes(today.close_time);
        if (mins >= o && mins < c) return setLabel({ open: true, text: `Aberto agora · até ${today.close_time.slice(0, 5)}` });
        if (mins < o) return setLabel({ open: false, text: `Abre hoje às ${today.open_time.slice(0, 5)}` });
      }
      for (let i = 1; i <= 7; i++) {
        const d = (weekday + i) % 7;
        const h = hours.find((x) => x.weekday === d);
        if (h?.is_open && h.open_time) {
          return setLabel({
            open: false,
            text: `Fechado · abre ${i === 1 ? "amanhã" : WEEKDAY_NAMES[d].toLowerCase()} às ${h.open_time.slice(0, 5)}`,
          });
        }
      }
      setLabel({ open: false, text: "Consulte os horários" });
    };
    compute();
    const t = setInterval(compute, 60_000);
    return () => clearInterval(t);
  }, [hours, timezone]);

  if (!label) return <span className={className}>&nbsp;</span>;
  return (
    <span className={`inline-flex items-center gap-2.5 ${className ?? ""}`}>
      <span className="relative flex size-2">
        {label.open && <span className="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-60" />}
        <span className={`relative inline-flex size-2 rounded-full ${label.open ? "bg-success" : "bg-mist"}`} />
      </span>
      {label.text}
    </span>
  );
}
