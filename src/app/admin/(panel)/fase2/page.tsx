import { redirect } from "next/navigation";

export default async function Fase2({ searchParams }: PageProps<"/admin/fase2">) {
  const q = await searchParams;
  const params = new URLSearchParams();
  for (const k of ["edicion", "categoria"]) if (typeof q[k] === "string") params.set(k, q[k]);
  redirect(`/admin/fase2/grupos${params.size ? `?${params}` : ""}`);
}
