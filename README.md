# LEP · Liga Empresarial de Pádel de Venezuela

Sitio web de la liga (lepve.com): información de la temporada, preinscripción de empresas, zona privada para equipos y panel operativo por parada (Fase 1 + Fase 2.0 + Fase 2.1).

- **Next.js 16** (App Router, Turbopack, Cache Components), **React 19**, **TypeScript 5**, **Tailwind CSS 4**
- **Prisma 6 + PostgreSQL 16**
- **Zod 4** para validar formularios, `jose` y `bcryptjs` para sesiones
- **Vitest 5** para pruebas unitarias, privacidad y permisos

> Para el mapa técnico de capas, límites inviolables, flujo de datos y ADRs, consulta [ARCHITECTURE.md](ARCHITECTURE.md).

## Requisitos

- Node.js 20 o superior y npm
- Docker (para la base de datos local)

## Arranque desde cero

```bash
cp .env.example .env          # y completa los valores (ver más abajo)
npm install
npm run db:up                 # Postgres en el puerto 5433
npm run db:migrate            # aplica las migraciones
npm run db:seed               # categorías, ediciones 2027, cifras y configuración
npm run db:seed-logos         # empresas y patrocinantes con logo
npm run db:seed-usuarios      # crea el administrador y la mesa técnica
npm run dev                   # http://localhost:3000
```

### Datos de demostración

```bash
npm run db:seed-demo          # crea datos demo aislados (prefijo DEMO / @demo.lep / demo_*)
npm run db:limpiar-demo       # borra solo lo demo
```

`db:seed-demo` carga:
- **`Lechería` (`anzoategui`, `6A` multi-grupo `A` y `B`):** 6 equipos (`DEMO Alfa A/B`, `Beta`, `Gamma`, `Delta`, `Omega`), 4 jugadores `APROBADO` por equipo, series completas `D1–D3` (incl. super tie-break, `W.O.` y jornada 2) y **1 jugador `PENDIENTE`** (`Postulante Demo Pendiente`) en `DEMO Alfa A` para probar la cola `W-05` y el badge de `Equipos`.
- **`Lechería` (`7A` sin abrir):** `DEMO Zeta` y `DEMO Sigma` (4 jugadores cada uno) para probar `5A` (`Generar grupos pendientes → Descartar borrador… → Publicar`).
- **`DEMO Parada final` (`FINALIZADA`):** edición demo para el Cuadro de Honor y pruebas de solo lectura de `MESA_TECNICA`.
- Preinscripción `DEMO Épsilon`, publicaciones de bolsa vinculadas por `edicionId` y solicitud de aviso.

La clave de cada usuario `EQUIPO` demo es aleatoria y solo se imprime en consola al ejecutar el seed.

## Variables de entorno

| Variable | Para qué sirve |
|---|---|
| `DATABASE_URL` | Conexión de la aplicación. En producción, la del pooler de Neon. |
| `DIRECT_URL` | Conexión directa, usada por las migraciones. |
| `AUTH_SECRET` | Firma las sesiones. Mínimo 32 caracteres aleatorios. |
| `ADMIN_USUARIO`, `ADMIN_CLAVE` | Usuario inicial con rol administrador (`db:seed-usuarios`). |
| `MESA_USUARIO`, `MESA_CLAVE` | Usuario inicial de la mesa técnica (`db:seed-usuarios`). |
| `RESEND_API_KEY`, `CORREO_REMITENTE` | Envío real de correos. Sin ellos, los correos se muestran en la consola. |
| `CORREO_LIGA` | Dirección que recibe los avisos internos. |
| `CRON_SECRET` | Protege la ruta `/api/cron/caducar-bolsa`. |
| `SITIO_URL` | Dirección pública del sitio, para `robots` y `sitemap`. Opcional. |
| `FASE2_MOCKS` | **Solo desarrollo local.** Con `1` usa mocks en memoria. **Dejar vacía / sin definir en producción (Vercel)**: el servidor falla a propósito si se activa en `NODE_ENV=production`. |

Nunca subas `.env` al repositorio.

## Roles y permisos

| Rol | Entra a | Puede |
|---|---|---|
| `ADMIN` | `/admin` | Todo el panel por parada (`Resumen`, `Preinscripciones`, `Equipos`, `Torneo 5A–5D`, `Bolsa`, `Historial` incl. `Todas las paradas`) y `CIRCUITO GLOBAL` (`Ediciones`, `Sedes`, `Patrocinantes`, `Comercial`, `Usuarios`, `Ajustes del sitio`). Único rol que puede pasar `PRE_TORNEO → EN_JUEGO` o reabrir una parada `FINALIZADA`. |
| `MESA_TECNICA` | `/admin` | Operación deportiva y de nómina de la parada activa (`Resumen`, `Preinscripciones`, `Equipos`, `Torneo 5A–5D`, `Bolsa`, `Historial` solo de la parada activa). **Sin** acceso a `CIRCUITO GLOBAL`, `/admin/ediciones` ni `/admin/configuracion`. En paradas `FINALIZADA` queda en **solo lectura**. |
| `EQUIPO` | `/equipo` | Ver su tabla, calendario oficial, marcadores y su nómina (sin cédulas). El alta de jugadores desde `/equipo/nomina` queda prevista para Fase 2.2. |

El acceso de equipos está en `/equipo/login`; el del panel, en `/admin/login`.

## Configuración del sitio (`/admin/configuracion`)

Solo `ADMIN`:
- **Visibilidad de tablas y resultados:** privada por defecto; en modo público cualquier visitante ve tablas y resultados oficiales (`esVigente: true, estadoLlave: "OFICIAL"`).
- **Mínimo de jugadores para aprobar preinscripción (`minJugadoresParaAprobar`):** `0` por defecto, no retroactivo. Valida server-side dentro de la transacción atómica de aprobación en `W-04`.
- **Etapa del sitio público (heredado de Fase 1):** bloque colapsable legado (`PRE_LEP` / `IN_SEASON` / `POST_LEP`).

## Pruebas

```bash
npm run typecheck     # tsc --noEmit
npm run lint          # eslint
npm test              # vitest run (28 suites, 244 tests: lógica, privacidad, permisos, esquemas)
npm run build         # build de producción (Cache Components)
```

## Estructura

```text
prisma/                         esquema, 6 migraciones y seeds
src/app/(publico)/              sitio público
src/app/equipo/                 zona privada de equipos (sesión rol EQUIPO)
src/app/admin/(panel)/          panel por parada, Torneo (5A–5D) y circuito global
src/components/admin/           shell, primitivas UI y módulos W-02..W-17
src/components/fase2/torneo/    grupos, grilla DnD, tablas, eliminatorias y MatchDrawer
src/lib/                        utilidades puras, contratos F2, rutas, esquemas Zod
src/server/actions/             Server Actions (admin/fase2.ts unificado, preinscripciones, equipos…)
src/server/adapters/panel/      adaptadores server-side para W-03..W-11
src/server/fase2/               conmutador real vs mock (FASE2_MOCKS)
src/server/queries/             consultas públicas, /equipo y fase2 (sin cédulas ni include)
src/server/services/            reglas de dominio (grupos, bloques, eliminatorias, standings, marcador)
src/proxy.ts                    primera barrera de /admin y /equipo
```

## Despliegue (Vercel + Neon)

1. Crea la base en Neon y configura en Vercel `DATABASE_URL` (pooler) y `DIRECT_URL` (conexión directa), junto con el resto de variables de entorno.
2. Verifica que **`FASE2_MOCKS` no esté definida** (o esté vacía) en Vercel.
3. Aplica las migraciones contra la base de destino: `npx prisma migrate deploy`.
4. Crea los usuarios iniciales con `npm run db:seed-usuarios` apuntando a esa base.
5. Si es una base nueva sin paradas/categorías, corre `npm run db:seed` (la fila de configuración la crea la propia migración).
