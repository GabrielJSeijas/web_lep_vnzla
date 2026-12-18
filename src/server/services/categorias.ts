import "server-only";

// TODO CLIENTE: la regla de categorías no está precisada. Por ahora se avisa
// (sin bloquear) cuando un jugador declara otra categoría que la del equipo o
// cuando su cédula ya está en otro equipo de la misma edición.
export type JugadorRevisable = {
  nombre: string;
  cedula: string;
  categoria: string; // código: 7A, 6A, S11, M45
};

export type Alerta = { jugador: string; mensaje: string };

export function alertasDeCategoria(
  categoriasEquipo: string[], // categorías con las que se preinscribió el equipo
  jugadores: JugadorRevisable[],
  cedulasEnOtrosEquipos: Map<string, string>, // cédula → equipo donde ya está
): Alerta[] {
  const alertas: Alerta[] = [];
  for (const j of jugadores) {
    if (!categoriasEquipo.includes(j.categoria)) {
      alertas.push({
        jugador: j.nombre,
        mensaje: `Declara ${j.categoria}, que no está entre las categorías del equipo (${categoriasEquipo.join(", ")})`,
      });
    }
    const otro = cedulasEnOtrosEquipos.get(j.cedula);
    if (otro) {
      alertas.push({ jugador: j.nombre, mensaje: `Ya está inscrito en ${otro} en esta edición` });
    }
  }
  return alertas;
}
