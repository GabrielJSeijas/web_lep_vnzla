import { redirect } from "next/navigation";

export default async function RedirigirAdminBolsa({ searchParams }: PageProps<"/admin/bolsa">) {
  const q = await searchParams;
  const t = Array.isArray(q.tab) ? q.tab[0] : q.tab;
  redirect(t ? `/admin/refuerzos?tab=${encodeURIComponent(t)}` : "/admin/refuerzos");
}
