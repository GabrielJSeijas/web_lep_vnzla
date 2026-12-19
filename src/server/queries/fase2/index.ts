import "server-only";
import type { ConsultasFase2 } from "@/lib/fase2/contratos";
import { implementacion, modoFase2 } from "../../fase2/implementacion";

// Consultas de la Fase 2 para las pantallas. Solo lectura. Las pantallas
// importan de aquí y nunca de mocks/.
// TODO(contrato Stefano): firmas propuestas, ver src/lib/fase2/contratos.ts.

export { modoFase2 };

export const listarEventos: ConsultasFase2["listarEventos"] = (f) => implementacion().consultas.listarEventos(f);
export const listarActores: ConsultasFase2["listarActores"] = (e) => implementacion().consultas.listarActores(e);
export const getTableroFase2: ConsultasFase2["getTableroFase2"] = (e, c) => implementacion().consultas.getTableroFase2(e, c);
export const listarBloques: ConsultasFase2["listarBloques"] = (e) => implementacion().consultas.listarBloques(e);
export const situacionesEdicion: ConsultasFase2["situacionesEdicion"] = () => implementacion().consultas.situacionesEdicion();
