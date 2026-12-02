import { cn } from "@/components/ui/cn";
import { STATUS_LABELS } from "@/lib/format";

const STYLE: Record<string, string> = {
  pending: "border-gold/40 bg-gold/10 text-gold-soft",
  confirmed: "border-success/40 bg-success/10 text-success",
  completed: "border-white/20 bg-white/5 text-silver",
  cancelled: "border-danger/40 bg-danger/10 text-danger",
  no_show: "border-white/15 bg-white/5 text-mist",
};

export function StatusBadge({ status }: { status: string }) {
  return (
    <span className={cn("inline-flex whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[0.62rem] uppercase tracking-[0.12em]", STYLE[status])}>
      {status === "pending" ? "Pendente" : STATUS_LABELS[status]}
    </span>
  );
}
