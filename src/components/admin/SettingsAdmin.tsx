"use client";
import { useEffect, useState } from "react";
import type { BusinessSettings } from "@/lib/types";
import { api } from "./api";
import { ImageUpload } from "./ImageUpload";
import { Button, Card, Field, inputCls, PageTitle, Skeleton, Toggle, useToast } from "./ui";

type Form = Omit<BusinessSettings, "id" | "updated_at" | "latitude" | "longitude"> & { latitude: string; longitude: string };

export function SettingsAdmin() {
  const toast = useToast();
  const [form, setForm] = useState<Form | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api<BusinessSettings>("/api/settings")
      .then((s) => {
        const rest: Record<string, unknown> = { ...s };
        for (const k of ["id", "updated_at", "business_hours"]) delete rest[k];
        setForm({ ...(rest as Omit<Form, "latitude" | "longitude">), latitude: s.latitude?.toString() ?? "", longitude: s.longitude?.toString() ?? "" });
      })
      .catch((e) => toast("error", e.message));
  }, [toast]);

  if (!form) return <Skeleton className="h-96" />;
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm({ ...form, [k]: v });
  const text = (k: keyof Form, label: string, opts: { hint?: string; max?: number; className?: string } = {}) => (
    <Field label={label} hint={opts.hint} className={opts.className}>
      <input value={(form[k] as string | null) ?? ""} maxLength={opts.max} onChange={(e) => set(k, e.target.value as never)} className={inputCls} />
    </Field>
  );

  const save = async () => {
    setSaving(true);
    try {
      const body = {
        ...form,
        latitude: form.latitude.trim() ? Number(form.latitude.replace(",", ".")) : null,
        longitude: form.longitude.trim() ? Number(form.longitude.replace(",", ".")) : null,
        address_state: form.address_state.toUpperCase(),
      };
      await api("/api/settings", { method: "PUT", body });
      toast("ok", "Informações salvas. O site já foi atualizado.");
    } catch (e) {
      toast("error", (e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageTitle
        title="Empresa"
        subtitle="Dados exibidos no site, contato, endereço e regras de agendamento."
        actions={
          <Button loading={saving} onClick={save}>
            Salvar alterações
          </Button>
        }
      />
      <div className="grid gap-6 xl:grid-cols-2">
        <Card className="space-y-4">
          <h2 className="font-display text-2xl">Identidade</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {text("business_name", "Nome", { max: 80 })}
            {text("tagline", "Frase de impacto", { max: 120 })}
          </div>
          <Field label="Sobre a barbearia" hint="Texto da seção “A experiência”. Em branco usa um texto padrão.">
            <textarea rows={4} value={form.about_text ?? ""} maxLength={2000} onChange={(e) => set("about_text", e.target.value)} className={inputCls + " resize-none"} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <ImageUpload value={form.hero_image_url} onChange={(u) => set("hero_image_url", u)} folder="site" label="Foto principal (capa)" />
            <ImageUpload value={form.about_image_url} onChange={(u) => set("about_image_url", u)} folder="site" label="Foto do ambiente" />
          </div>
        </Card>

        <div className="space-y-6">
          <Card className="space-y-4">
            <h2 className="font-display text-2xl">Contato</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              {text("whatsapp", "WhatsApp", { hint: "DDI + DDD + número, só dígitos. Ex.: 5584988050331" })}
              {text("phone", "Telefone fixo (opcional)")}
              {text("email", "E-mail (opcional)")}
              {text("instagram", "Instagram (opcional)", { hint: "Somente o usuário, sem @" })}
            </div>
          </Card>
          <Card className="space-y-4">
            <h2 className="font-display text-2xl">Endereço</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              {text("address_street", "Rua e número", { className: "sm:col-span-2" })}
              {text("address_reference", "Referência")}
              {text("address_district", "Bairro")}
              {text("address_city", "Cidade")}
              {text("address_state", "UF", { max: 2 })}
              {text("address_postal_code", "CEP")}
              <div className="grid grid-cols-2 gap-2">
                {text("latitude", "Latitude")}
                {text("longitude", "Longitude")}
              </div>
            </div>
            <p className="text-xs text-mist">Latitude/longitude são opcionais: deixam o pino do mapa mais preciso.</p>
          </Card>
        </div>

        <Card className="space-y-4 xl:col-span-2">
          <h2 className="font-display text-2xl">Regras de agendamento</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Intervalo da grade">
              <select value={form.slot_interval_minutes} onChange={(e) => set("slot_interval_minutes", Number(e.target.value))} className={inputCls}>
                {[5, 10, 15, 20, 30, 60].map((n) => (
                  <option key={n} value={n}>
                    A cada {n} min
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Antecedência mínima (min)">
              <input type="number" min={0} value={form.min_advance_minutes} onChange={(e) => set("min_advance_minutes", Number(e.target.value))} className={inputCls} />
            </Field>
            <Field label="Agendar até (dias à frente)">
              <input type="number" min={1} max={365} value={form.max_advance_days} onChange={(e) => set("max_advance_days", Number(e.target.value))} className={inputCls} />
            </Field>
            <Field label="Cancelar/reagendar até (horas antes)">
              <input type="number" min={0} max={168} value={form.cancel_min_hours} onChange={(e) => set("cancel_min_hours", Number(e.target.value))} className={inputCls} />
            </Field>
          </div>
          <div className="flex flex-wrap gap-x-8 gap-y-3">
            <Toggle checked={form.booking_enabled} onChange={(v) => set("booking_enabled", v)} label="Agendamento online ativo" />
            <Toggle checked={form.auto_confirm} onChange={(v) => set("auto_confirm", v)} label="Confirmar automaticamente" />
            <Toggle checked={form.allow_customer_cancel} onChange={(v) => set("allow_customer_cancel", v)} label="Cliente pode cancelar" />
            <Toggle checked={form.allow_customer_reschedule} onChange={(v) => set("allow_customer_reschedule", v)} label="Cliente pode reagendar" />
          </div>
          <p className="text-xs text-mist">
            Com “Confirmar automaticamente” desligado, os agendamentos do site ficam pendentes (o horário já fica reservado) até alguém confirmar no painel.
          </p>
        </Card>
      </div>
    </div>
  );
}
