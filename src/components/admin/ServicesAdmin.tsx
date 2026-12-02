"use client";
import { useCallback, useEffect, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { cn } from "@/components/ui/cn";
import { formatDuration, formatPrice } from "@/lib/format";
import type { Service } from "@/lib/types";
import { api } from "./api";
import { moneyInput, parseMoney } from "./money";
import { Button, Empty, Field, inputCls, Modal, PageTitle, Skeleton, Toggle, useToast } from "./ui";

type Draft = { id?: string; name: string; description: string; category: string; duration: string; price: string; is_active: boolean; display_order: number };

export function ServicesAdmin() {
  const toast = useToast();
  const [list, setList] = useState<Service[] | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => {
    api<Service[]>("/api/services?all=1").then(setList).catch((e) => toast("error", e.message));
  }, [toast]);
  useEffect(load, [load]);

  const save = async () => {
    if (!draft) return;
    const price = parseMoney(draft.price);
    if (Number.isNaN(price)) return toast("error", "Preço inválido.");
    const body = {
      name: draft.name,
      description: draft.description || null,
      category: draft.category || null,
      duration_minutes: Number(draft.duration),
      price_cents: price,
      is_active: draft.is_active,
      display_order: Number(draft.display_order) || 0,
    };
    setSaving(true);
    try {
      if (draft.id) await api(`/api/services/${draft.id}`, { method: "PUT", body });
      else await api("/api/services", { method: "POST", body });
      toast("ok", "Serviço salvo.");
      setDraft(null);
      load();
    } catch (e) {
      toast("error", (e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async (s: Service) => {
    if (!confirm(`Excluir “${s.name}”?`)) return;
    try {
      await api(`/api/services/${s.id}`, { method: "DELETE" });
      toast("ok", "Serviço excluído.");
      load();
    } catch (e) {
      toast("error", (e as Error).message);
    }
  };

  return (
    <div>
      <PageTitle
        title="Serviços"
        subtitle="Nome, descrição, duração e preço padrão. Deixe o preço vazio para exibir “Sob consulta”."
        actions={
          <Button onClick={() => setDraft({ name: "", description: "", category: "", duration: "30", price: "", is_active: true, display_order: (list?.length ?? 0) + 1 })}>
            <Plus className="size-3.5" /> Novo serviço
          </Button>
        }
      />
      {list === null ? (
        <Skeleton className="h-48" />
      ) : list.length === 0 ? (
        <Empty>Nenhum serviço cadastrado ainda.</Empty>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-white/[0.07]">
          <table className="w-full min-w-[560px] text-sm">
            <thead className="bg-white/[0.02] text-left text-[0.65rem] uppercase tracking-[0.15em] text-mist">
              <tr>
                <th className="px-4 py-3 font-medium">Serviço</th>
                <th className="px-4 py-3 font-medium">Duração</th>
                <th className="px-4 py-3 font-medium">Preço</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {list.map((s) => (
                <tr key={s.id} className={cn(!s.is_active && "opacity-50")}>
                  <td className="px-4 py-3">
                    <p>{s.name}</p>
                    {s.category && <p className="text-xs text-mist">{s.category}</p>}
                  </td>
                  <td className="px-4 py-3">{formatDuration(s.duration_minutes)}</td>
                  <td className="px-4 py-3 text-gold-soft">{formatPrice(s.price_cents)}</td>
                  <td className="px-4 py-3 text-xs">{s.is_active ? "Ativo" : "Inativo"}</td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-2">
                      <Button
                        variant="subtle"
                        onClick={() =>
                          setDraft({
                            id: s.id,
                            name: s.name,
                            description: s.description ?? "",
                            category: s.category ?? "",
                            duration: String(s.duration_minutes),
                            price: moneyInput(s.price_cents),
                            is_active: s.is_active,
                            display_order: s.display_order,
                          })
                        }
                        aria-label={`Editar ${s.name}`}
                      >
                        <Pencil className="size-3.5" />
                      </Button>
                      <Button variant="subtle" onClick={() => remove(s)} aria-label={`Excluir ${s.name}`}>
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={!!draft} onClose={() => setDraft(null)} title={draft?.id ? "Editar serviço" : "Novo serviço"}>
        {draft && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nome" className="sm:col-span-2">
              <input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} maxLength={80} className={inputCls} />
            </Field>
            <Field label="Descrição" className="sm:col-span-2">
              <textarea rows={2} value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} maxLength={600} className={inputCls + " resize-none"} />
            </Field>
            <Field label="Duração (min)">
              <input inputMode="numeric" value={draft.duration} onChange={(e) => setDraft({ ...draft, duration: e.target.value.replace(/\D/g, "") })} className={inputCls} />
            </Field>
            <Field label="Preço (R$)" hint="Vazio = sob consulta">
              <input inputMode="decimal" value={draft.price} onChange={(e) => setDraft({ ...draft, price: e.target.value })} placeholder="0,00" className={inputCls} />
            </Field>
            <Field label="Categoria (opcional)">
              <input value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })} maxLength={40} className={inputCls} />
            </Field>
            <Field label="Ordem">
              <input type="number" min={0} value={draft.display_order} onChange={(e) => setDraft({ ...draft, display_order: Number(e.target.value) })} className={inputCls} />
            </Field>
            <div className="sm:col-span-2">
              <Toggle checked={draft.is_active} onChange={(v) => setDraft({ ...draft, is_active: v })} label="Disponível no site" />
            </div>
            <div className="flex justify-end gap-2 sm:col-span-2">
              <Button variant="ghost" onClick={() => setDraft(null)}>
                Cancelar
              </Button>
              <Button loading={saving} disabled={draft.name.trim().length < 2 || !(Number(draft.duration) >= 5)} onClick={save}>
                Salvar
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
