"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { subirLogoSede } from "@/server/actions/admin/sedes";
import { useToast } from "../ToastProvider";

export function SubirLogoSede({
  sedeId,
  nombre,
  logoUrl,
}: {
  sedeId: number;
  nombre: string;
  logoUrl: string | null;
}) {
  const router = useRouter();
  const toast = useToast();
  const [pendiente, iniciar] = useTransition();
  const iniciales = nombre
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

  return (
    <div className="flex flex-wrap items-center gap-4 rounded-xl border border-[var(--lep-border)] bg-[var(--lep-surface-muted)] p-3.5">
      <span className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-full border border-[var(--lep-border-strong)] bg-white">
        {logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logoUrl} alt={`Logo de ${nombre}`} className="size-full object-contain p-1" />
        ) : (
          <span aria-hidden className="text-sm font-black text-[var(--lep-navy)]/60">
            {iniciales}
          </span>
        )}
      </span>

      <div className="min-w-0 flex-1">
        <p className="text-xs font-extrabold text-[var(--lep-navy)] uppercase">Logo de la sede</p>
        <p className="text-xs text-[var(--lep-text-muted)]">
          PNG, JPG o WebP (máx. 5 MB). Se muestra en la portada cuando la parada está activa.
        </p>
      </div>

      <label
        className={`inline-flex min-h-10 cursor-pointer items-center rounded-lg border border-[var(--lep-border-strong)] bg-white px-3.5 text-xs font-bold text-[var(--lep-navy)] transition hover:bg-slate-50 ${
          pendiente ? "pointer-events-none opacity-60" : ""
        }`}
      >
        {pendiente ? "Subiendo…" : logoUrl ? "Cambiar logo" : "Subir logo"}
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp,application/pdf"
          className="sr-only"
          disabled={pendiente}
          onChange={(e) => {
            const archivo = e.target.files?.[0];
            if (!archivo) return;
            const fd = new FormData();
            fd.set("logo", archivo);
            iniciar(async () => {
              const r = await subirLogoSede(sedeId, fd);
              if (r.ok) {
                toast.ok(r.mensaje ?? "Logo actualizado.");
                router.refresh();
              } else {
                toast.error(r.mensaje ?? "No se pudo subir el logo.");
              }
            });
            e.target.value = "";
          }}
        />
      </label>
    </div>
  );
}
