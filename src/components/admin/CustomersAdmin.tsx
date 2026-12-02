"use client";
import { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Search, Trash2 } from "lucide-react";
import { WhatsAppIcon } from "@/components/ui/icons";
import { formatPhone, formatPrice } from "@/lib/format";
import { formatDateTime } from "@/lib/time";
import { waLink } from "@/lib/whatsapp";
import type { Customer } from "@/lib/types";
import { api } from "./api";
import { isManager, useMe } from "./AdminShell";
import { StatusBadge } from "./StatusBadge";
import { Button, Empty, Field, inputCls, Modal, PageTitle, Skeleton, useToast } from "./ui";

type Row = Customer & { appointments_count: number };
type Detail = Customer & {
  appointments: { id: string; starts_at: string; status: string; price_cents: number | null; paid_amount_cents: number | null; services: { name: string } | null; professionals: { name: string } | null }[];
};

export function CustomersAdmin() {
  const { me, timezone } = useMe();
  const manager = isManager(me.role);
  const toast = useToast();
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<{ items: Row[]; total: number; page_size: number } | null>(null);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [form, setForm] = useState({ name: "", phone: "", email: "", notes: "" });
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => {
    const qs = new URLSearchParams({ page: String(page) });
    if (q.trim()) qs.set("q", q.trim());
    api<{ items: Row[]; total: number; page_size: number }>(`/api/customers?${qs}`).then(setData).catch((e) => toast("error", e.message));
  }, [q, page, toast]);
  useEffect(() => {
    const t = setTimeout(load, 300);
    return () => clearTimeout(t);
  }, [load]);

  const open = async (id: string) => {
    try {
      const d = await api<Detail>(`/api/customers/${id}`);
      setDetail(d);
      setForm({ name: d.name, phone: d.phone, email: d.email ?? "", notes: d.notes ?? "" });
    } catch (e) {
      toast("error", (e as Error).message);
    }
  };

  const save = async () => {
    if (!detail) return;
    setSaving(true);
    try {
      await api(`/api/customers/${detail.id}`, { method: "PUT", body: { name: form.name, phone: form.phone, email: form.email || null, notes: form.notes || null } });
      toast("ok", "Cliente atualizado.");
      setDetail(null);
      load();
    } catch (e) {
      toast("error", (e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!detail || !confirm(`Excluir ${detail.name} e todo o histórico de agendamentos? (LGPD — ação irreversível)`)) return;
    try {
      await api(`/api/customers/${detail.id}`, { method: "DELETE" });
      toast("ok", "Cliente excluído.");
      setDetail(null);
      load();
    } catch (e) {
      toast("error", (e as Error).message);
    }
  };

  const pages = data ? Math.max(1, Math.ceil(data.total / data.page_size)) : 1;
  const paid = detail?.appointments.reduce((s, a) => s + (a.paid_amount_cents ?? 0), 0) ?? 0;

  return (
    <div>
      <PageTitle title="Clientes" subtitle={data ? `${data.total} cliente(s) cadastrados` : "Carregando..."} />
      <div className="relative mb-5 max-w-md">
        <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-mist" />
        <input value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="Buscar por nome ou telefone" className={inputCls + " pl-9"} />
      </div>

      {data === null ? (
        <Skeleton className="h-64" />
      ) : data.items.length === 0 ? (
        <Empty>Nenhum cliente encontrado.</Empty>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-white/[0.07]">
          <table className="w-full min-w-[520px] text-sm">
            <thead className="bg-white/[0.02] text-left text-[0.65rem] uppercase tracking-[0.15em] text-mist">
              <tr>
                <th className="px-4 py-3 font-medium">Nome</th>
                <th className="px-4 py-3 font-medium">Telefone</th>
                <th className="px-4 py-3 text-right font-medium">Agendamentos</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {data.items.map((c) => (
                <tr key={c.id} className="cursor-pointer hover:bg-white/[0.03]" onClick={() => open(c.id)}>
                  <td className="px-4 py-3">
                    <button type="button" className="text-left hover:text-gold" onClick={() => open(c.id)}>
                      {c.name}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-mist">{formatPhone(c.phone)}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{c.appointments_count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {pages > 1 && (
        <div className="mt-4 flex items-center justify-end gap-3 text-sm">
          <Button variant="subtle" disabled={page <= 1} onClick={() => setPage(page - 1)} aria-label="Página anterior">
            <ChevronLeft className="size-4" />
          </Button>
          {page} / {pages}
          <Button variant="subtle" disabled={page >= pages} onClick={() => setPage(page + 1)} aria-label="Próxima página">
            <ChevronRight className="size-4" />
          </Button>
        </div>
      )}

      <Modal open={!!detail} onClose={() => setDetail(null)} title={detail?.name ?? ""} wide>
        {detail && (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Nome">
                <input value={form.name} disabled={!manager} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputCls} />
              </Field>
              <Field label="Telefone">
                <input value={form.phone} disabled={!manager} onChange={(e) => setForm({ ...form, phone: e.target.value })} className={inputCls} />
              </Field>
              <Field label="E-mail">
                <input value={form.email} disabled={!manager} onChange={(e) => setForm({ ...form, email: e.target.value })} className={inputCls} />
              </Field>
              <Field label="Observações internas">
                <input value={form.notes} disabled={!manager} onChange={(e) => setForm({ ...form, notes: e.target.value })} maxLength={1000} className={inputCls} />
              </Field>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <a href={waLink(detail.phone)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-full bg-white/5 px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] hover:bg-white/10">
                <WhatsAppIcon className="size-3.5" /> WhatsApp
              </a>
              <span className="text-xs text-mist">Total pago registrado: <span className="text-gold-soft">{formatPrice(paid)}</span></span>
              {manager && (
                <div className="ml-auto flex gap-2">
                  <Button variant="danger" onClick={remove}>
                    <Trash2 className="size-3.5" /> Excluir
                  </Button>
                  <Button loading={saving} onClick={save}>
                    Salvar
                  </Button>
                </div>
              )}
            </div>
            <div>
              <h3 className="mb-2 text-[0.66rem] uppercase tracking-[0.18em] text-silver">Histórico</h3>
              {detail.appointments.length === 0 ? (
                <Empty>Sem agendamentos.</Empty>
              ) : (
                <ul className="divide-y divide-white/5 rounded-2xl border border-white/[0.07]">
                  {detail.appointments.map((a) => (
                    <li key={a.id} className="flex items-center gap-3 p-3 text-sm">
                      <div className="min-w-0 flex-1">
                        <p className="first-letter:uppercase">{formatDateTime(a.starts_at, timezone)}</p>
                        <p className="text-xs text-mist">
                          {a.services?.name} · {a.professionals?.name} · {formatPrice(a.paid_amount_cents ?? a.price_cents)}
                        </p>
                      </div>
                      <StatusBadge status={a.status} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
