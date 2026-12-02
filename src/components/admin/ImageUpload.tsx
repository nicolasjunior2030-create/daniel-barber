"use client";
import Image from "next/image";
import { useRef, useState } from "react";
import { ImagePlus, Loader2, Trash2 } from "lucide-react";
import { api } from "./api";

/** Envia uma imagem ao Supabase Storage (via /api/uploads) e devolve a URL pública. */
export function ImageUpload({ value, onChange, folder, label, aspect = "aspect-[4/5]" }: { value: string | null; onChange: (url: string | null) => void; folder: "professionals" | "site"; label: string; aspect?: string }) {
  const ref = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const upload = async (file: File) => {
    setLoading(true);
    setError(null);
    try {
      const form = new FormData();
      form.set("file", file);
      form.set("folder", folder);
      const r = await api<{ url: string }>("/api/uploads", { method: "POST", form });
      onChange(r.url);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
      if (ref.current) ref.current.value = "";
    }
  };

  return (
    <div>
      <span className="mb-1.5 block text-[0.66rem] font-medium uppercase tracking-[0.18em] text-silver">{label}</span>
      <div className={`relative ${aspect} w-full overflow-hidden rounded-2xl border border-dashed border-white/15 bg-ink/50`}>
        {value ? (
          <Image src={value} alt="" fill sizes="320px" className="object-cover" />
        ) : (
          <button type="button" onClick={() => ref.current?.click()} className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-sm text-mist hover:text-gold">
            <ImagePlus className="size-6" /> Enviar imagem
          </button>
        )}
        {loading && (
          <div className="absolute inset-0 grid place-items-center bg-ink/70">
            <Loader2 className="size-6 animate-spin text-gold" />
          </div>
        )}
      </div>
      <div className="mt-2 flex gap-2">
        <button type="button" onClick={() => ref.current?.click()} className="rounded-full border border-white/10 px-3 py-1.5 text-xs hover:border-gold">
          {value ? "Trocar" : "Selecionar"}
        </button>
        {value && (
          <button type="button" onClick={() => onChange(null)} className="inline-flex items-center gap-1 rounded-full border border-white/10 px-3 py-1.5 text-xs text-danger hover:border-danger">
            <Trash2 className="size-3" /> Remover
          </button>
        )}
      </div>
      <p className="mt-1 text-xs text-mist">JPG, PNG, WebP ou AVIF · até 5 MB.</p>
      {error && <p className="mt-1 text-xs text-danger">{error}</p>}
      <input ref={ref} type="file" accept="image/jpeg,image/png,image/webp,image/avif" className="hidden" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
    </div>
  );
}
