"use client";
import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { cn } from "@/components/ui/cn";
import { formatPrice } from "@/lib/format";
import type { ProfessionalWithDetails, Service } from "@/lib/types";
import { api } from "./api";
import { ImageUpload } from "./ImageUpload";
import { moneyInput, parseMoney } from "./money";
import { defaultWeek, ScheduleEditor, type DayRow } from "./ScheduleEditor";
import { Button, Card, Empty, Field, inputCls, Modal, PageTitle, Skeleton, Toggle, useToast } from "./ui";

type Draft = {
  id?: string;
  name: string;
  role_title: string;
  bio: string;
  specialties: string;
  photo_url: string | null;
  instagram: string;
  is_active: boolean;
  display_order: number;
  services: Record<string, { on: boolean; price: string; duration: string }>;
  customSchedule: boolean;
  schedule: DayRow[];
};

const empty = (): Draft => ({
  name: "",
  role_title: "",
  bio: "",
  specialties: "",
  photo_url: null,
  instagram: "",
  is_active: true,
  display_order: 0,
  services: {},
  customSchedule: false,
  schedule: defaultWeek(),
});

export function ProfessionalsAdmin() {
  const toast = useToast();
  const [list, setList] = useState<ProfessionalWithDetails[] | null>(null);
  const [services, setServices] = useState<Service[]>([]);
  const [shopWeek, setShopWeek] = useState<DayRow[]>(defaultWeek());
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => {
    Promise.all([
      api<ProfessionalWithDetails[]>("/api/professionals?all=1"),
      api<Service[]>("/api/services?all=1"),
      api<DayRow[]>("/api/schedules"),
    ])
      .then(([p, s, sch]) => {
        setList(p);
        setServices(s);
        setShopWeek(defaultWeek(sch));
      })
      .catch((e) => toast("error", e.message));
  }, [toast]);
  useEffect(load, [load]);

  const edit = (p?: ProfessionalWithDetails) => {
    if (!p) {
      const d = empty();
      d.schedule = shopWeek.map((x) => ({ ...x, note: null }));
      d.display_order = (list?.length ?? 0) + 1;
      return setDraft(d);
    }
    setDraft({
      id: p.id,
      name: p.name,
      role_title: p.role_title ?? "",
      bio: p.bio ?? "",
      specialties: p.specialties.join(", "),
      photo_url: p.photo_url,
      instagram: p.instagram ?? "",
      is_active: p.is_active,
      display_order: p.display_order,
      services: Object.fromEntries(
        p.professional_services.map((ps) => [ps.service_id, { on: true, price: moneyInput(ps.price_cents), duration: ps.duration_minutes ? String(ps.duration_minutes) : "" }]),
      ),
      customSchedule: p.schedules.length > 0,
      schedule: p.schedules.length ? defaultWeek(p.schedules) : shopWeek.map((x) => ({ ...x, note: null })),
    });
  };

  const save = async () => {
    if (!draft) return;
    const svc = Object.entries(draft.services)
      .filter(([, v]) => v.on)
      .map(([service_id, v]) => ({
        service_id,
        price_cents: parseMoney(v.price),
        duration_minutes: v.duration ? Number(v.duration) : null,
      }));
    if (svc.some((s) => Number.isNaN(s.price_cents))) return toast("error", "Preço inválido em algum serviço.");
    const body = {
      name: draft.name,
      role_title: draft.role_title || null,
      bio: draft.bio || null,
      specialties: draft.specialties.split(",").map((s) => s.trim()).filter(Boolean),
      photo_url: draft.photo_url,
      instagram: draft.instagram || null,
      is_active: draft.is_active,
      display_order: Number(draft.display_order) || 0,
      services: svc,
      schedules: draft.customSchedule ? draft.schedule.map((d) => ({ ...d, note: null })) : [],
    };
    setSaving(true);
    try {
      if (draft.id) await api(`/api/professionals/${draft.id}`, { method: "PUT", body });
      else await api("/api/professionals", { method: "POST", body });
      toast("ok", "Profissional salvo.");
      setDraft(null);
      load();
    } catch (e) {
      toast("error", (e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async (p: ProfessionalWithDetails) => {
    if (!confirm(`Excluir ${p.name}? Se houver histórico de agendamentos, desative em vez de excluir.`)) return;
    try {
      await api(`/api/professionals/${p.id}`, { method: "DELETE" });
      toast("ok", "Profissional excluído.");
      load();
    } catch (e) {
      toast("error", (e as Error).message);
    }
  };

  return (
    <div>
      <PageTitle
        title="Profissionais"
        subtitle="Cadastre a equipe, os serviços de cada um, preços individuais e a jornada de trabalho."
        actions={
          <Button onClick={() => edit()}>
            <Plus className="size-3.5" /> Novo profissional
          </Button>
        }
      />

      {list === null ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-40" />
          ))}
        </div>
      ) : list.length === 0 ? (
        <Empty>Nenhum profissional cadastrado. Clique em “Novo profissional” para começar.</Empty>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((p) => (
            <Card key={p.id} className={cn("flex gap-4", !p.is_active && "opacity-60")}>
              <div className="relative size-20 shrink-0 overflow-hidden rounded-xl bg-steel">
                {p.photo_url ? <Image src={p.photo_url} alt="" fill sizes="80px" className="object-cover" /> : <span className="grid size-full place-items-center font-display text-2xl italic text-gold">{p.name[0]}</span>}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-display text-2xl">{p.name}</p>
                <p className="text-xs text-mist">
                  {p.is_active ? "Ativo" : "Inativo"} · {p.professional_services.length} serviço(s) · {p.schedules.length ? "jornada própria" : "horário da barbearia"}
                </p>
                <div className="mt-3 flex gap-2">
                  <Button variant="subtle" onClick={() => edit(p)}>
                    <Pencil className="size-3.5" /> Editar
                  </Button>
                  <Button variant="subtle" onClick={() => remove(p)} aria-label={`Excluir ${p.name}`}>
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal open={!!draft} onClose={() => setDraft(null)} title={draft?.id ? "Editar profissional" : "Novo profissional"} wide>
        {draft && (
          <div className="space-y-6">
            <div className="grid gap-5 sm:grid-cols-[180px_1fr]">
              <ImageUpload value={draft.photo_url} onChange={(url) => setDraft({ ...draft, photo_url: url })} folder="professionals" label="Foto de perfil" />
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Nome" className="sm:col-span-2">
                  <input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} maxLength={80} className={inputCls} />
                </Field>
                <Field label="Cargo / título">
                  <input value={draft.role_title} onChange={(e) => setDraft({ ...draft, role_title: e.target.value })} maxLength={80} placeholder="Ex.: Barbeiro" className={inputCls} />
                </Field>
                <Field label="Instagram">
                  <input value={draft.instagram} onChange={(e) => setDraft({ ...draft, instagram: e.target.value })} placeholder="usuario" className={inputCls} />
                </Field>
                <Field label="Especialidades" hint="Separe por vírgula" className="sm:col-span-2">
                  <input value={draft.specialties} onChange={(e) => setDraft({ ...draft, specialties: e.target.value })} className={inputCls} />
                </Field>
                <Field label="Ordem de exibição">
                  <input type="number" min={0} value={draft.display_order} onChange={(e) => setDraft({ ...draft, display_order: Number(e.target.value) })} className={inputCls} />
                </Field>
                <div className="flex items-end pb-2">
                  <Toggle checked={draft.is_active} onChange={(v) => setDraft({ ...draft, is_active: v })} label="Ativo no site" />
                </div>
              </div>
            </div>
            <Field label="Descrição">
              <textarea rows={3} value={draft.bio} onChange={(e) => setDraft({ ...draft, bio: e.target.value })} maxLength={1200} className={inputCls + " resize-none"} />
            </Field>

            <div>
              <h3 className="mb-2 text-[0.66rem] uppercase tracking-[0.18em] text-silver">Serviços realizados</h3>
              {services.length === 0 ? (
                <p className="text-sm text-mist">Cadastre serviços primeiro em “Serviços”.</p>
              ) : (
                <div className="divide-y divide-white/5 rounded-2xl border border-white/[0.07]">
                  {services.map((s) => {
                    const v = draft.services[s.id] ?? { on: false, price: "", duration: "" };
                    const setV = (patch: Partial<typeof v>) => setDraft({ ...draft, services: { ...draft.services, [s.id]: { ...v, ...patch } } });
                    return (
                      <div key={s.id} className="grid items-center gap-2 p-3 sm:grid-cols-[1fr_140px_120px]">
                        <Toggle checked={v.on} onChange={(on) => setV({ on })} label={`${s.name}${s.is_active ? "" : " (inativo)"}`} />
                        <input disabled={!v.on} value={v.price} onChange={(e) => setV({ price: e.target.value })} placeholder={`Padrão: ${formatPrice(s.price_cents)}`} inputMode="decimal" aria-label={`Preço individual de ${s.name}`} className={inputCls} />
                        <input disabled={!v.on} value={v.duration} onChange={(e) => setV({ duration: e.target.value.replace(/\D/g, "") })} placeholder={`${s.duration_minutes} min`} inputMode="numeric" aria-label={`Duração individual de ${s.name}`} className={inputCls} />
                      </div>
                    );
                  })}
                  <p className="px-3 py-2 text-xs text-mist">Preço e duração em branco usam o padrão do serviço.</p>
                </div>
              )}
            </div>

            <div>
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-[0.66rem] uppercase tracking-[0.18em] text-silver">Dias e horários de atendimento</h3>
                <Toggle checked={draft.customSchedule} onChange={(v) => setDraft({ ...draft, customSchedule: v })} label="Jornada própria" />
              </div>
              {draft.customSchedule ? (
                <ScheduleEditor value={draft.schedule} onChange={(schedule) => setDraft({ ...draft, schedule })} />
              ) : (
                <p className="rounded-xl border border-white/[0.07] p-3 text-sm text-mist">Segue o horário de funcionamento da barbearia.</p>
              )}
            </div>

            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setDraft(null)}>
                Cancelar
              </Button>
              <Button loading={saving} disabled={draft.name.trim().length < 2} onClick={save}>
                Salvar
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
