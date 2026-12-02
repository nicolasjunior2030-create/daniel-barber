export function formatPrice(cents: number | null | undefined): string {
  if (cents === null || cents === undefined) return "Sob consulta";
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function formatDuration(min: number): string {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h}h${String(m).padStart(2, "0")}` : `${h}h`;
}

/** Mantém apenas dígitos. */
export function digits(s: string): string {
  return (s || "").replace(/\D/g, "");
}

/**
 * Normaliza telefone brasileiro para o formato E.164 sem "+": 55 + DDD + número.
 * Aceita "(84) 98805-0331", "84988050331", "+55 84 98805-0331".
 */
export function normalizeBrPhone(input: string): string | null {
  let d = digits(input);
  if (d.startsWith("00")) d = d.slice(2);
  if (d.length === 10 || d.length === 11) d = "55" + d;
  if (!/^55\d{10,11}$/.test(d)) return null;
  return d;
}

/** "5584988050331" -> "(84) 98805-0331" */
export function formatPhone(phone: string | null | undefined): string {
  const d = digits(phone || "");
  const local = d.startsWith("55") && d.length >= 12 ? d.slice(2) : d;
  if (local.length === 11) return `(${local.slice(0, 2)}) ${local.slice(2, 7)}-${local.slice(7)}`;
  if (local.length === 10) return `(${local.slice(0, 2)}) ${local.slice(2, 6)}-${local.slice(6)}`;
  return phone || "";
}

export function slugify(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export const STATUS_LABELS: Record<string, string> = {
  pending: "Aguardando confirmação",
  confirmed: "Confirmado",
  completed: "Concluído",
  cancelled: "Cancelado",
  no_show: "Não compareceu",
};

export const GALLERY_CATEGORIES: { value: string; label: string }[] = [
  { value: "degrade", label: "Degradê" },
  { value: "social", label: "Corte social" },
  { value: "tesoura", label: "Corte na tesoura" },
  { value: "barba", label: "Barba" },
  { value: "infantil", label: "Corte infantil" },
  { value: "outros", label: "Outros estilos" },
];

export const PAYMENT_METHODS: { value: string; label: string }[] = [
  { value: "dinheiro", label: "Dinheiro" },
  { value: "pix", label: "Pix" },
  { value: "credito", label: "Cartão de crédito" },
  { value: "debito", label: "Cartão de débito" },
  { value: "outro", label: "Outro" },
];
