import { redirect } from "next/navigation";

export default async function RedirigirBolsa({ searchParams }: PageProps<"/bolsa">) {
  const q = await searchParams;
  const tipo = Array.isArray(q.tipo) ? q.tipo[0] : q.tipo;
  redirect(tipo ? `/refuerzos?tipo=${encodeURIComponent(tipo)}` : "/refuerzos");
}
