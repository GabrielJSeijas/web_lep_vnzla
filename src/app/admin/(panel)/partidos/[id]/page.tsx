import { redirect } from "next/navigation";

export default async function PartidoIdLegacyRedirect({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  redirect(`/admin/fase2/horarios?partidoId=${encodeURIComponent(id)}`);
}