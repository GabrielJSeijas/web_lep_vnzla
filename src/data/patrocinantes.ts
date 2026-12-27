import type { Logo } from "@/server/queries/compartido";

/**
 * Logos de la temporada 2026 mientras el panel no tenga patrocinantes cargados.
 * TODO(asset): cuando los logos 2027 estén en el panel (Patrocinio), el home los toma de allí
 * y este archivo deja de usarse. Los logos de `ediciones/` son WebP optimizados.
 */
type Entrada = readonly [nombre: string, archivo: string];

const ed = (n: string) => `/logos/ediciones/${n}.webp`;
const emp = (n: string) => `/logos/empresas/${n}.png`;

const PRINCIPALES: Entrada[] = [
  ["Agua Fiel", "/logos/aguafiel.png"],
  ["Krill Energy", ed("krill-energy")],
  ["Maxi Autos", ed("maxi-autos")],
  ["Ronava", ed("ronava")],
  ["Cardenal Ultra", emp("patrocinante-04")],
  ["Abside", ed("abside")],
  ["Digitel", ed("digitel")],
  ["Ocumare", ed("ocumare")],
  ["JMC", ed("jmc")],
];

const ALIADOS: Entrada[] = [
  ["Mykonos", ed("mykonos")],
  ["Unidad Médica Integral El Bosque", ed("unidad-medica-integral-el-bosque")],
  ["Ocean Air", ed("ocean-air")],
  ["Laser Airlines", ed("laser")],
  ["Hacknoid", ed("hacknoid")],
  ["Altamira Village", ed("altamira-village")],
  ["Floky", emp("aliado-07")],
  ["Arturos", ed("scalto-arturos")],
];

const EQUIPOS: Entrada[] = [
  ["Liberty Express", ed("liberty-express")],
  ["Empresas Polar", ed("empresas-polar")],
  ["Aras Shipping", ed("aras-shipping")],
  ["Wise", ed("wise")],
  ["Soutec", ed("soutec")],
  ["Impordiesel", ed("impordiesel")],
  ["Farmatodo", ed("farmatodo")],
  ["Automercado Santa Rosa", ed("automercado-santa-rosa")],
  ["Movistar Empresas", ed("movistar-empresas")],
  ["Telerastreo", ed("telerastreo")],
  ["Divella", ed("divella")],
  ["BAIC", ed("baic")],
  ["Purolomo", ed("purolomo")],
  ["Gourmet", ed("gourmet")],
  ["Parawa", ed("parawa")],
  ["Cima", ed("cima")],
  ["Perfect Smile", ed("perfect-smile")],
  ["G-Network", ed("g-network")],
  ["Lubvenca", ed("lubvenca")],
  ["Zetta", ed("zetta")],
  ["Replay", ed("replay")],
  ["SPS", ed("sps")],
  ["Banco Plaza", ed("banco-plaza")],
  ["Doctor Imagen", ed("doctor-imagen")],
];

const aLogos = (l: Entrada[], base: number): Logo[] =>
  l.map(([nombre, logoUrl], i) => ({ id: base + i, nombre, logoUrl, confirmado: true }));

export const PATROCINANTES_2026 = {
  principales: aLogos(PRINCIPALES, -100),
  aliados: aLogos(ALIADOS, -200),
  equipos: aLogos(EQUIPOS, -300),
};

/**
 * Usa los logos del panel solo si son reales. Los recortes de prueba del tablero
 * (`/logos/empresas/`, que traen partes de los logos vecinos) se ignoran y se muestran los de 2026.
 */
export function logosVisibles(delPanel: Logo[], respaldo: Logo[]): Logo[] {
  const hayDePrueba = delPanel.some((l) => l.logoUrl?.startsWith("/logos/empresas/"));
  return delPanel.length > 0 && !hayDePrueba ? delPanel : respaldo;
}
