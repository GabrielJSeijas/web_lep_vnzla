# Architecture: LEP · Liga Empresarial de Pádel de Venezuela (`web_lep_vnzla`)
> Última sincronización: 2026-12-19 | Agente: Antigravity | Modelo: Monolito (Tier 1) | Rama base: `f2-Preproduccion` (`9faebc2`)

## 1. Visión General & Topología
- **Estilo:** Monolito Full-Stack con App Router (Server Components + Server Actions) y capa de dominio/servicios desacoplada en `src/server/`.
- **Stack Core:**
  - Runtime & Lenguaje: Node.js 20+ / TypeScript 5
  - Framework: Next.js `16.5.1` (App Router, `cacheComponents: true`, `partialPrefetching: true`, Turbopack), React `19.3.1`, Tailwind CSS `4.3.3`
  - Base de Datos & ORM: PostgreSQL 16 (Docker local `127.0.0.1:5433`, Neon en staging/producción) + Prisma `6.19.3`
  - Validación & Auth: Zod `4.6.7`, `jose` `6.3.1` (JWT en cookies httpOnly), `bcryptjs` `3.0.3`
  - Pruebas: Vitest `5.1.2` (`22` archivos / `172` tests en verde) y Playwright `1.66.0`
  - Notificaciones: Resend (opcional via `RESEND_API_KEY`; sin clave imprime en consola)

## 2. Mapa del Sistema & Responsabilidades
- `prisma/`: Esquema relacional único (`schema.prisma`), migraciones (`migrations/`), y seeds (`seed.ts`, `seed-logos.ts`, `seed-usuarios.ts`, `seed-demo.ts`).
- `src/proxy.ts`: Primera barrera de acceso para rutas protegidas (`/admin` y `/equipo`).
- `src/app/(publico)/`: Sitio público (portada, mapa interactivo de Venezuela, `/[estado]`, `/[estado]/[sede]`, `/inscripcion`, `/patrocinio`, `/bolsa`, `/bases`, `/resultados`).
- `src/app/equipo/`: Zona privada para el rol `EQUIPO` (una cuenta compartida por equipo con sesiones concurrentes): resumen, `calendario`, `tabla`, `nomina`.
- `src/app/admin/`: Panel privado para `ADMIN` y `MESA_TECNICA`:
  - Gestión base: `ediciones`, `sedes`, `preinscripciones`, `equipos`, `partidos`, `resultados`, `bolsa`, `avisos`, `patrocinio`, `cifras`, `usuarios`, `configuracion`.
  - Operación Fase 2: `fase2/{grupos,horarios,eliminatorias}` y visor de auditoría `historial` (tickets inmutables).
- `src/app/api/cron/caducar-bolsa/`: Endpoint cron protegido con `CRON_SECRET`.
- `src/components/`: UI compartida (`admin/`, `equipo/`, `fase2/`, `formularios/`, `portada/`).
- `src/lib/`: Utilidades puras, constantes, tags de caché (`tags.ts`), `Resultado`, esquemas Zod compartidos (`schemas/`), y contratos/helpers de Fase 2 (`fase2/`).
- `src/server/`:
  - `auth/`: Sesiones JWT, login, guardas por rol y redirecciones.
  - `queries/`: Consultas de solo lectura con `select` explícitos (`fase2.ts` unificado, `ediciones.ts`, `partidos.ts`, `tablas.ts`, `equipo.ts`, `config.ts`, etc.).
  - `actions/`: Server Actions públicas y de admin (`admin/fase2.ts`, `fase2/index.ts`, etc.).
  - `services/`: Lógica de dominio pura/transaccional (`standings.ts`, `cruces.ts`, `grupos.ts`, `bloques-horarios.ts`, `eliminatorias.ts`, `eventos.ts`, `ediciones-fase.ts`, `marcador.ts`, `cupo.ts`, `permisos.ts`, `auditoria.ts`, `limites.ts`, `empresas.ts`, `categorias.ts`, `bolsa.ts`).
  - `notificaciones/`: Correo y plantillas.
  - `fase2/` y `mocks/fase2/`: Capa de selección de implementación para la UI operativa durante la transición a backend real.

## 3. Reglas de Límites Inviolables (Global Guardrails)
- **BD relacional única:** Una sola base PostgreSQL diferenciada por `estadoId` / `edicionId`; nunca se crean tablas dinámicas por torneo ni listas hardcodeadas en UI.
- **Etapas independientes por edición:** La fase operativa (`PRE_LEP` / `IN_SEASON` / `POST_LEP` o `Edicion.situacion`) no debe bloquear ni mezclar paradas entre sí.
- **Privacidad estricta:** Cédulas, correos, WhatsApp y contactos privados nunca salen en consultas públicas ni en vistas de equipos ajenos (`select` explícito obligatorio).
- **Inmutabilidad de `EventoPartido`:** Ninguna acción ejecuta `UPDATE` ni `DELETE` sobre `EventoPartido` (tickets *append-only*).
- **Control de fases en backend:** `Fase 1 → Fase 2` solo `ADMIN`; `Fase 2 → Fase 3` manual por `MESA_TECNICA` o `ADMIN`; en `FINALIZADA`, solo lectura para `MESA_TECNICA`.
- **Migraciones coordinadas:** Solo una rama/persona genera migraciones de Prisma a la vez; las demás ramas ejecutan `prisma generate` / `migrate deploy`.
- **Documentación interna aislada:** `/docs/` y `.codebase/` permanecen en `.gitignore` para no filtrarse en despliegues de Vercel.

## 4. Flujo de Datos Principal
```mermaid
flowchart LR
    U[Visitante / Equipo / Mesa / Admin] --> P[src/proxy.ts]
    P --> R["App Router: (publico) | /equipo | /admin"]
    R --> Q[src/server/queries/*]
    R --> A[src/server/actions/*]
    A --> V[Zod: src/lib/schemas/*]
    A --> S[src/server/services/*]
    Q --> DB[(PostgreSQL via Prisma)]
    S --> DB
    S --> E[(EventoPartido append-only)]
```

## 5. Decisiones Arquitectónicas Clave (ADRs Condensadas)
- **ADR-001 (2026-12-18):** **Event Sourcing ligero (`EventoPartido` *append-only*) + DAG versionado en `Partido`** (`DEC-05`, `DEC-06`, `DEC-07`). Cada cambio de marcador, llave, fase u horario genera un ticket inmutable con usuario, rol, motivo, payload anterior y nuevo. En eliminatorias, cambiar un ganador con hijo ya jugado exige reapertura explícita y archiva la versión previa sin borrado físico.
- **ADR-002 (2026-12-18):** **Bloques horarios con validación transaccional anti-choques** (`DEC-07`). `BloqueHorario` modela la capacidad por sede/edición e impide doble uso de `cancha + bloque` o `equipo + bloque` salvo excepción explícita con motivo registrado en ticket.
- **ADR-003 (2026-12-18):** **Fases independientes por edición y matriz estricta de transiciones** (`D-02`, `D-04`, `DEC-08`). `ADMIN` abre Fase 2; `MESA_TECNICA` o `ADMIN` cierran manualmente a `FINALIZADA` (bloqueando edición posterior a `MESA_TECNICA`).
- **ADR-004 (2026-12-18):** **Una cuenta por equipo con sesiones concurrentes** (`D-03`). Varios jugadores del mismo equipo pueden iniciar sesión simultáneamente en `/equipo` sin invalidarse entre sí.
- **ADR-005 (2026-12-19):** **Puntuación oficial por serie y W.O. `SETS_2_0`** (`DEC-02`, `D-05`). `1` pt por partido ganado + `3` pts por serie ganada (`6-0` o `5-1`). Desempate: puntos → series ganadas → `PG - PP` → `SF - SC` → `GF - GC` → enfrentamiento directo (1.º series ganadas entre empatados, 2.º partidos ganados) → nombre. W.O. solo suma sets (`2-0`, `0` games).
- **ADR-006 (2026-12-19):** **Flujo Git y separación de entornos.** Ramas `feature/f2-*` → PR a `f2-Preproduccion` (staging) → PR a `main` (producción), con bases de datos independientes entre staging y producción.
