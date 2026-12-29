# Architecture: LEP · Liga Empresarial de Pádel de Venezuela
> Última sincronización: 2026-12-29 | Agente: Antigravity | Modelo: Monolito modular (Tier 1) | Rama: `f2-Preproduccion` (PR #33–#40 mergeados: S0, S0b, S1, S3, S4, S5, S2 base global y S6 UI)

## 1. Visión General & Topología
- **Estilo:** Monolito modular full-stack con Next.js App Router, Server Components, Server Actions y capa de servicios de dominio en TypeScript.
- **Stack Core:**
  - Runtime & Lenguaje: Node.js 20+ / TypeScript 5
  - Framework UI/SSR: Next.js `16.5.1` (Turbopack, **Cache Components** + Partial Prefetching), React `19.3.1`, Tailwind CSS `4.3.3`
  - Base de Datos & ORM: PostgreSQL 16 + Prisma `6.19.3` (11 migraciones; última: `20261229193901_s0_base_comun`)
  - Validación, Auth, Storage y Correo: Zod `4.6.7`, `jose` (JWT cookie), `bcryptjs`, `@vercel/blob` `3.0.1` (fallback local `public/uploads/` en dev), Resend (`6.45.0`, fallback a consola en dev)
  - Testing: Vitest `5.1.2` (`47` suites / `495` tests, incl. `170` de privacidad, `19` de `equipo.test.ts`, `9` de `storage.test.ts` y `10` de `preinscripcion.test.ts`) + verificación E2E en navegador real
- **Métrica del grafo (`codebase-memory-mcp`):** `378` archivos indexados, `3,255` nodos, `12,596` aristas (excluye `docs/` y `tasks/` por `.gitignore`).

## 2. Mapa del Sistema & Responsabilidades
- **`src/proxy.ts`**: primera barrera de redirección/protección para `/admin` y `/equipo`.
- **`src/app/`** (*entry* · `128` nodos):
  - `(publico)/`: sitio público (`/`, `/bases`, `/bolsa`, `/inscripcion`, `/patrocinio`, `/resultados`, `/[estado]`, `/[estado]/[sede]`).
  - `equipo/`: portal privado de equipos unificado (`/equipo/login`, `/equipo` Mi Equipo, `/equipo/rivales` Mis Rivales, `/equipo/torneo` Torneo; rutas heredadas redirigidas; envuelto en `<Suspense>`).
  - `admin/(panel)/`: panel operativo por parada y global (`W-02` shell, `W-03` resumen, `W-04` preinscripciones, `W-05` equipos, **`jugadores/`** base global alfabética con `categoriaLep` privada, `W-06` bolsa, `W-11` historial, `W-12..W-17` circuito global), **`armar-torneo/`** (solo `ADMIN`, `horasBloques` editables, `Cancha 1..N` y tope dinámico `Sede.canchas`), **`jornadas/`** (draw limpio Caracas / tablero Regiones) y núcleo deportivo **Torneo** (`fase2/page.tsx` redirect inteligente, `5A` `fase2/grupos`, `5B` `fase2/horarios`, `5C` `resultados`, `5D` `fase2/eliminatorias`).
  - `api/cron/caducar-bolsa/`: job HTTP protegido con `CRON_SECRET`.
- **`src/components/`** (*core* · `454` nodos):
  - `admin/`: shell unificado (`AdminShell`, `SelectorParada`, `Iconos`, `ToastProvider`, `UnsavedChangesProvider`, `ConfirmDialog`, `CredentialsModal`, `ui`) y módulos `armar-torneo/` (`ArmarTorneoView`), `preinscripciones/`, `equipos/` (`PanelEquipos`, `ModalJugadorAdmin`), **`jugadores/` (`PanelJugadores`)**, `historial/`, `globales/`, `resumen/`.
  - `fase2/torneo/`: núcleo deportivo (`TorneoTabs`, `SerieCard`, `StandingsTable`, `useArrastreSerie`, `MatchDrawer` unificado `5B`/`5D`, `QuickRegisterPlayerModal`, `ModalConfigurarHorarios`, **`ModalEditarSeriePublicada`**, `GruposLimpioCaracasView`, `CanchasPorJornadaPanel`, `GruposView`, `GrillaView`, `ResultadosView`, `EliminatoriasView`, `adaptador.ts`, `utilidades.ts`).
  - `jornadas/`: `JornadasDrawCaracasView` (vista limpia tipo draw para Caracas), `TableroJornadasView` (flujo Regiones).
  - `equipo/`, `auth/`, `formularios/`, `portada/`: portal unificado del equipo con 2 vistas según `Edicion.situacion` (`EquipoShell` con auto-refresh, **`MiInscripcionView`** pre-torneo editable, `MiEquipoView`, `MisRivalesView`, `TorneoEquipoView`, `VerSerieModal`), `PantallaLogin` compartida (`/equipo/login`, `/admin/login`), `MarcoFormulario` reutilizable (`/inscripcion`, `/patrocinio`, `/bolsa`) y `EdicionesPreviasPodio` (carrusel de ediciones `FINALIZADA` de más vieja a más nueva con sede y contraste editorial).
- **`src/server/`** (*core* · `427` nodos):
  - `auth/`: sesión JWT, cookies, verificación `activo` + `tokenVersion` (`requireRol`, `requirePanel`, `requireEquipo`).
  - `actions/`:
    - `admin/`: Server Actions reales (`base.ts` con `accion()` e `invalidar()`, `fase2.ts` fuente única de Torneo, `armar-torneo.ts` incl. `actualizarHorasBloquesAction` y `editarSeriePublicadaAction`, `preinscripciones.ts`, `equipos.ts`, **`jugadores.ts`**, `configuracion.ts`, `sedes.ts`, `ediciones.ts`, etc.).
    - `bolsa.ts`, `inscripcion.ts` (crea `Equipo PREINSCRITO` + `Usuario` + `Jugador`), **`mi-inscripcion.ts`** (autoedición *owner-only* pre-torneo), `patrocinio.ts`, `avisos.ts`, `panel/` (`equipos.ts` CRUD admin + subida de logo), `fase2/`.
  - **`storage/`**: `guardarArchivo()` (`@vercel/blob` + validación MIME/*magic bytes*/5 MB/path traversal + fallback local `public/uploads/` solo en dev).
  - `adapters/armar-torneo/`: armado manual Caracas (`index.ts`, solo `ADMIN`, grupos pares, horarios sin cancha) y `resolver.ts` (resolución automática de `reglaLocal`/`reglaVisitante` al cerrar fases previas usando `computeStandings`).
  - `adapters/panel/`: adaptadores server-side para `W-03..W-11` (`resumen`, `preinscripciones`, `equipos`, `bolsa`, `historial`, `credenciales`, `parada`).
  - `queries/`: lecturas públicas y del equipo (`tablas`, `partidos`, `equipo`, `bolsa`, `ediciones`, `empresas`, `config`, `fase2`). Subcarpeta `admin/` aislada para consultas privadas (incl. **`jugadores.ts`**).
  - `services/`: reglas de dominio puras y transaccionales (`grupos`, `cruces`, `bloques-horarios`, `eliminatorias`, `standings`, `marcador`, `eventos`, `auditoria`, `ediciones-fase`, `permisos`, `empresas`, `cupo`).
  - `fase2/` & `mocks/fase2/`: conmutador `modoFase2()` (`real` por defecto; `FASE2_MOCKS=1` solo en dev, **falla en `NODE_ENV=production`**).
- **`src/lib/`** (*core leaf* · `113` nodos, `0` dependencias salientes): contratos (`fase2/contratos.ts`, `fase2/tipos.ts`), esquemas Zod (`schemas/`), rutas centralizadas (`admin/rutas.ts`), tags de caché (`tags.ts`), formatos (`formato.ts`, `formatos.ts`), placeholders y utilidades puras.
- **`prisma/`**: `schema.prisma`, `migrations/` (6), `seed.ts`, `seed-logos.ts`, `seed-usuarios.ts`, `seed-demo.ts`.

### Dependencias entre capas (grafo real)
- `app → components (159) | server (130) | lib (39)`
- `components → server (54, Server Actions vía adaptadores) | lib (46) | data (2)`
- `server → lib (59)`
- **Hotspots centrales (fan-in):** `accion` (63), `invalidar` (53), `registrar` auditoría (34), `Iconos.Svg` (27), `registrarEventoPartido` (21), `tags.tabla` (20).

## 3. Reglas de Límites Inviolables (Global Guardrails)
1. **Autorización en servidor:** toda página protegida y toda Server Action valida rol y `tokenVersion` en BD (`requireRol` / `requirePanel` / `requireEquipo`). `MESA_TECNICA` no accede a `CIRCUITO GLOBAL` ni a `/admin/ediciones` o `/admin/configuracion`, y queda en **solo lectura** cuando `Edicion.situacion === "FINALIZADA"`.
2. **Privacidad estricta (`privacidad.test.ts`, 170 tests):** ningún archivo en `src/server/queries/*.ts` (fuera de `admin/`) puede usar `include:` ni seleccionar `cedula`, **`categoriaLep`**, `whatsapp`, `correo` o `contacto` (única excepción documentada: `contacto` en `bolsa.ts`). Las consultas públicas y de `/equipo` filtran siempre `esVigente: true, estadoLlave: "OFICIAL"`.
3. **Aislamiento de `/equipo`:** el equipo del usuario se resuelve **siempre** desde `Equipo.usuarioId`, jamás desde URL o `FormData`. Mientras `Edicion.situacion !== "EN_JUEGO"` (y no `FINALIZADA`) o `Equipo.situacion !== "APROBADO"`, `/equipo` muestra solo `MiInscripcionView` y redirige `/equipo/torneo` y `/equipo/rivales` a `/equipo`.
4. **Inmutabilidad de historial:** `EventoPartido` y `Auditoria` son *append-only* (`UPDATE`/`DELETE` prohibidos en la app). Los eventos y auditoría **nunca** almacenan `cedula` ni valores de **`categoriaLep`** en JSON.
5. **Integridad deportiva:** una serie consta de 3 duelos (`D1–D3`, mismo `serieId`, `ordenEnSerie` `1..3`) compartiendo bloque y cancha con horas escalonadas; un jugador no puede repetir duelo dentro de la misma `serieId`; eliminatorias avanzan al ganar `2/3` (`D3` opcional).
6. **Seguridad de `Jugador.estado`:** el default en Prisma es `APROBADO` para no alterar jugadores existentes. Toda alta enviada desde `/equipo` (`inscripcion.ts` y `mi-inscripcion.ts`) fija `estado: "PENDIENTE"` explícitamente.
7. **Producción segura:** `FASE2_MOCKS` debe quedar sin definir en Vercel (`src/server/fase2/implementacion.ts` lanza error si se activa en `NODE_ENV=production`). `guardarArchivo()` falla cerrado en producción si falta `BLOB_READ_WRITE_TOKEN` (solo usa `public/uploads/` en desarrollo).
8. **Cache Components (`cacheComponents: true`):** las lecturas dinámicas (`cookies()`, `requirePanel()`, `db`) en Server Components van envueltas en `<Suspense>`.
9. **Posición de jugador eliminada:** `Jugador.posicion` ya no existe; el enum `Posicion` (`DRIVE`/`REVES`/`INDISTINTO`) pertenece **exclusivamente** a `PublicacionBolsa` (Refuerzos).

## 4. Flujo de Datos Principal
```mermaid
flowchart LR
    Browser["Navegador (Público / Equipo / Admin)"] --> Proxy["src/proxy.ts"]
    Proxy --> App["App Router (RSC + Suspense)"]
    App --> Queries["src/server/queries & adapters/panel"]
    Browser --> Actions["Server Actions (src/server/actions)"]
    Actions --> Guardas["auth/guardas.ts + servicios de dominio"]
    Guardas --> DB[("PostgreSQL 16 (Prisma)")]
    Queries --> DB
    Guardas --> Eventos["EventoPartido (append-only) + Auditoria"]
    Guardas --> Cache["invalidar() (updateTag + revalidatePath)"]
```

## 5. Decisiones Arquitectónicas Clave (ADRs Condensadas)
- **DEC-01 (2026-12-18):** Generación híbrida de grupos (round-robin + relleno/subconjunto) editable en `BORRADOR` por parada (`5A`) antes de publicar en bloque; categorías con `≥2` equipos pendientes pueden generarse aparte sin tocar categorías ya `OFICIAL`.
- **DEC-02 (2026-12-19):** W.O. oficial `SETS_2_0` (2–0 en sets, `0` juegos al diferencial); puntuación `1 pt` por partido + `3 pts` por serie ganada (`6–0` / `5–1`); desempate 1–7 (`Pts → SG → PG−PP → SF−SC → GF−GC → H2H series/partidos → alfabético`) con `desempateAplicado` calculado en `standings.ts`.
- **DEC-03 / DEC-04 (2026-12-18):** Eliminatorias manuales por categoría con borrador descartable y cruces cruzados `A/B` (`2+` grupos) o ranking general (`1` grupo). `generarSiguienteRondaEliminatoria` enlaza `siguientePartidoId`/`slotSiguiente` al abrir `Semifinal`/`Final` tras definirse `2/3` la ronda previa (sin alterar `localId`/`visitanteId` NOT NULL).
- **DEC-05 / DEC-06 (2026-12-18):** Versionado *append-only* de llaves y tickets inmutables (`EventoPartido`) con `usuario`, `motivo`, `valorAnterior`, `valorNuevo` y `version`; reapertura en cascada por `serieId` y restauración sin borrado físico.
- **DEC-07 (2026-12-18):** `BloqueHorario` por sede/edición con planificación por serie completa y solapamiento tolerado (`CONFLICTO_PENDIENTE` → `EXCEPCION_CONFIRMADA` con motivo obligatorio). Drag & Drop nativo (`useArrastreSerie.ts`) sin librerías externas.
- **DEC-08 (2026-12-18):** Matriz estricta de fases por rol: `PRE_TORNEO → EN_JUEGO` solo `ADMIN`; `EN_JUEGO → FINALIZADA` `ADMIN`/`MESA_TECNICA`; salir de `FINALIZADA` solo `ADMIN`.
- **Migración consolidada (2026-12-20):** PR #12 consolidó Fase 2.1 en `20261220232330_f2_integracion_backend` (`Equipo.grupo`, `Partido.{grupo, ordenEnSerie, serieId, estadoConflicto}`, `Jugador.{estado, notaRechazo}`, `ConfiguracionWeb.minJugadoresParaAprobar`, `EventoPartido.categoriaId`, `PublicacionBolsa.edicionId`, `PartidoJugador`).
- **DEC-09 (2026-12-26):** Flujo **Armar torneo** separado de las vistas limpias (`Grupos`, `Jornadas`, `Horarios y Resultados`). `/admin/armar-torneo` (exclusivo `ADMIN`, exige grupos **pares**, arma jornadas con equipo fijo o regla por posición `POS:<grupo>:<pos>` / `GANADOR:<clave>` / `PERDEDOR:<clave>` **sin cancha**). En `Horarios y Resultados` (`/admin/fase2/horarios`) se auto-asignan canchas por bloque horario, se maneja cada serie con alineaciones sin repetir jugadores (`ManejarSerieModal` + `guardarSerieCompletaAction`) y se resuelven automáticamente rondas por posición (`resolverReglasPorPosicion`). Al aprobar preinscripciones por debajo del mínimo (`10` Caracas / `4` Regiones), pide confirmación explícita y deja registro en auditoría.
- **DEC-10 (2026-12-26):** Unificación **`CARACAS` vs `INTERIOR` (Regiones)** parametrizada por `src/lib/jornadas/formato-torneo.ts`: ambos formatos usan las mismas pantallas (`Armar torneo`, `Horarios y Resultados`, `Grupos`, `Jornadas`, `Resumen`). Caracas juega **3 partidos/serie** (6 jugadores, horarios `10:30 am`, `2:00 pm`, `5:30 pm`; puntos `6–0` / `5–1`). Regiones juega **2 partidos/serie** (4 jugadores, horarios `5:30 pm`, `8:00 pm`; puntos `5–0` si `2–0`) y, en empate `1–1`, la **Pareja 2** juega un **supertie de desempate** guardado con `etiqueta: "TIEBREAK_DESEMPATE"` y `superTiebreak: true` que en `standings.ts` **NO suma partido (`PJ/PG/PP`), NO suma set (`SF/SC`) ni juegos** — solo define quién gana la serie (`+3 pts` → `4–1`). Los partidos individuales siguen siendo a 2 sets + supertie.
- **Aprobación atómica (`W-04`):** `aprobarPreinscripcionConRevisionYCredenciales` crea empresa, equipos, jugadores (`APROBADO`/`RECHAZADO`) y usuarios `EQUIPO` en una sola `$transaction` (rollback total si falla cualquier paso).
- **DEC-11 (2026-12-27):** Unificación del portal `/equipo` sobre `src/server/queries/equipo.ts`, `EquipoShell.tsx` (auto-refresh automático en focus/visibility cada 45s sin botón manual), `VerSerieModal.tsx` y `TorneoEquipoView.tsx`; eliminación de `equipo-vista.ts`, `DetalleSerieEquipoModal.tsx` y `Piezas.tsx`. En `AdminShell` se agrupa el menú desplegable `Pre-torneo`, y en `ManejarSerieModal` el campo `ST` (supertie) permanece bloqueado hasta detectar empate `1–1` en sets. En portada, `EdicionesPreviasPodio` muestra siempre la edición más reciente a la derecha (`edicionesPrevias()` devuelve `[...conocidas, ...cargadas.reverse()]`). Se unifican `PantallaLogin` y `MarcoFormulario` como shells reutilizables.
- **DEC-12 (2026-12-29 · PR #33–#40):** Migración consolidada `20261229193901_s0_base_comun` (`Jugador.cedula` opcional, sin `Jugador.posicion`, enum `NivelCategoriaPadel` `1.ª–7.ª` sin FK para `categoriaFederacion` y `categoriaLep` privada, `Preinscripcion.{delegadoCargo, logoUrl, logoOriginalUrl, equipoId}`, `Equipo.logoOriginalUrl`, `Edicion.horasBloques`). Helper `src/server/storage/` (`@vercel/blob` + fallback local dev). **Preinscripción viva (`S0b`):** `preinscribir()` crea `Equipo PREINSCRITO` + `Jugador PENDIENTE` + `Usuario` en 1 `$transaction` (sin pisar sesiones `ADMIN`/`MESA_TECNICA`) y `aprobarPreinscripcion*` los reutiliza sin duplicar ni perder jugadores; `/equipo` separa 2 vistas según `Edicion.situacion`. **Torneo (`S3–S5`):** `Sede.canchas` invalida ediciones afectadas, `horasBloques` editables propagadas a todas las jornadas, `Cancha 1..N` visible, edición post-publicación preservando `PartidoSet`/`PartidoJugador` (`ModalEditarSeriePublicada`) y retiro de equipo (`computeStandings` excluye `RETIRADO` conservando resultados previos de rivales; `retirarEquipo` pasa solo `PROGRAMADO` fijos de `GRUPOS` a `WO` y llama `resolverReglasPorPosicion`). **Panel (`S1`, `S2`):** CRUD admin independiente (`esquemaJugadorAdmin`), subida de logo, base global `/admin/jugadores` agrupada por cédula normalizada con `categoriaLep` privada editable y ajustes visuales de `EdicionesPrevias*`.
