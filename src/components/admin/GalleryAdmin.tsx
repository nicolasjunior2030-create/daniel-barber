"use client";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { Eye, EyeOff, Loader2, Trash2, Upload } from "lucide-react";
import { cn } from "@/components/ui/cn";
import { GALLERY_CATEGORIES } from "@/lib/format";
import type { GalleryItem, Professional } from "@/lib/types";
import { api } from "./api";
import { Button, Card, Empty, Field, inputCls, PageTitle, Skeleton, useToast } from "./ui";

function dimensions(file: File): Promise<{ width: number; height: number } | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new window.Image();
    img.onload = () => {
      resolve({ width: img.naturalWidth, height: img.naturalHeight });
      URL.revokeObjectURL(url);
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

export function GalleryAdmin() {
  const toast = useToast();
  const [items, setItems] = useState<GalleryItem[] | null>(null);
  const [pros, setPros] = useState<Professional[]>([]);
  const [category, setCategory] = useState("degrade");
  const [title, setTitle] = useState("");
  const [proId, setProId] = useState("");
  const [uploading, setUploading] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const load = useCallback(() => {
    api<GalleryItem[]>("/api/gallery?all=1").then(setItems).catch((e) => toast("error", e.message));
    api<Professional[]>("/api/professionals?all=1").then(setPros).catch(() => {});
  }, [toast]);
  useEffect(load, [load]);

  const upload = async (files: FileList) => {
    const list = Array.from(files);
    for (let i = 0; i < list.length; i++) {
      const f = list[i];
      setUploading(`Enviando ${i + 1} de ${list.length}...`);
      const form = new FormData();
      form.set("file", f);
      form.set("category", category);
      if (title) form.set("title", title);
      if (proId) form.set("professional_id", proId);
      const dim = await dimensions(f);
      if (dim) {
        form.set("width", String(dim.width));
        form.set("height", String(dim.height));
      }
      try {
        const created = await api<GalleryItem>("/api/gallery", { method: "POST", form });
        setItems((x) => [created, ...(x ?? [])]);
      } catch (e) {
        toast("error", `${f.name}: ${(e as Error).message}`);
      }
    }
    setUploading(null);
    setTitle("");
    if (input.current) input.current.value = "";
    toast("ok", "Envio concluído.");
  };

  const patch = async (item: GalleryItem, body: Partial<GalleryItem>) => {
    try {
      const updated = await api<GalleryItem>(`/api/gallery/${item.id}`, { method: "PUT", body });
      setItems((x) => x?.map((y) => (y.id === item.id ? updated : y)) ?? null);
    } catch (e) {
      toast("error", (e as Error).message);
    }
  };

  const remove = async (item: GalleryItem) => {
    if (!confirm("Remover esta foto definitivamente?")) return;
    try {
      await api(`/api/gallery/${item.id}`, { method: "DELETE" });
      setItems((x) => x?.filter((y) => y.id !== item.id) ?? null);
      toast("ok", "Foto removida.");
    } catch (e) {
      toast("error", (e as Error).message);
    }
  };

  return (
    <div>
      <PageTitle title="Galeria" subtitle="Publique apenas fotos reais de trabalhos feitos na barbearia." />

      <Card className="mb-8">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Categoria">
            <select value={category} onChange={(e) => setCategory(e.target.value)} className={inputCls}>
              {GALLERY_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Título (opcional)">
            <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} className={inputCls} />
          </Field>
          <Field label="Profissional (opcional)">
            <select value={proId} onChange={(e) => setProId(e.target.value)} className={inputCls}>
              <option value="">—</option>
              {pros.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </Field>
          <div className="flex items-end">
            <Button className="w-full py-2.5" disabled={!!uploading} onClick={() => input.current?.click()}>
              {uploading ? <Loader2 className="size-3.5 animate-spin" /> : <Upload className="size-3.5" />} {uploading ?? "Enviar fotos"}
            </Button>
          </div>
        </div>
        <input ref={input} type="file" multiple accept="image/jpeg,image/png,image/webp,image/avif" className="hidden" onChange={(e) => e.target.files?.length && upload(e.target.files)} />
      </Card>

      {items === null ? (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="aspect-square" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <Empty>Nenhuma foto enviada ainda.</Empty>
      ) : (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {items.map((it) => (
            <div key={it.id} className={cn("overflow-hidden rounded-2xl border border-white/[0.07] bg-graphite/60", !it.is_published && "opacity-60")}>
              <div className="relative aspect-square">
                <Image src={it.image_url} alt={it.title ?? ""} fill sizes="25vw" className="object-cover" />
              </div>
              <div className="space-y-2 p-3">
                <input defaultValue={it.title ?? ""} placeholder="Título" maxLength={120} onBlur={(e) => e.target.value !== (it.title ?? "") && patch(it, { title: e.target.value || null })} className={inputCls + " py-1.5"} aria-label="Título" />
                <select value={it.category} onChange={(e) => patch(it, { category: e.target.value as GalleryItem["category"] })} className={inputCls + " py-1.5"} aria-label="Categoria">
                  {GALLERY_CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
                <div className="flex gap-2">
                  <Button variant="subtle" className="flex-1" onClick={() => patch(it, { is_published: !it.is_published })}>
                    {it.is_published ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5" />} {it.is_published ? "Publicada" : "Oculta"}
                  </Button>
                  <Button variant="subtle" onClick={() => remove(it)} aria-label="Remover foto">
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
