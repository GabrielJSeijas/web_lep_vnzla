// Opcional y SIN ACTIVAR: la caducidad de la bolsa ya se filtra al leer, así que
// nada depende de esta ruta. Sirve para vaciar la caché de la bolsa a una hora
// fija y para limpiar. Para activarla en Vercel: define CRON_SECRET y agrega un
// cron en vercel.json apuntando a /api/cron/caducar-bolsa (Vercel envía el
// secreto como "Authorization: Bearer <CRON_SECRET>").
import { revalidateTag } from "next/cache";
import { TAGS } from "@/lib/tags";

export async function GET(request: Request) {
  const secreto = process.env.CRON_SECRET;
  if (!secreto) return Response.json({ error: "Cron no configurado" }, { status: 503 });
  if (request.headers.get("authorization") !== `Bearer ${secreto}`) {
    return Response.json({ error: "No autorizado" }, { status: 401 });
  }
  revalidateTag(TAGS.bolsa, "max");
  return Response.json({ ok: true });
}
