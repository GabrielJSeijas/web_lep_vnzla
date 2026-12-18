# LEP · Liga Empresarial de Pádel de Venezuela

Sitio web de la liga (lepve.com): información de la temporada, preinscripción de empresas, zona privada para equipos y panel de la mesa técnica.

- Next.js 16 (App Router, Cache Components), React 19, TypeScript, Tailwind 4
- Prisma 6 + PostgreSQL 16
- Zod 4 para validar formularios, `jose` y `bcryptjs` para las sesiones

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
npm run db:seed-demo          # empresas, equipos con usuario, partidos y una edición finalizada
npm run db:limpiar-demo       # borra solo lo demo
```

`db:seed-demo` imprime en la consola el usuario y la clave de cada equipo demo. La clave es aleatoria y no se guarda en ningún archivo.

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
| `CRON_SECRET` | Protege la ruta que caduca las publicaciones de la bolsa. |
| `SITIO_URL` | Dirección pública del sitio, para `robots` y `sitemap`. Opcional. |

Nunca subas `.env` al repositorio.

## Roles

| Rol | Entra a | Puede |
|---|---|---|
| `ADMIN` | `/admin` | Todo, incluida la visibilidad de tablas y resultados y la gestión de usuarios. |
| `MESA_TECNICA` | `/admin` | Ediciones, equipos, partidos, resultados, etapa de la web, y claves de los usuarios de equipo. |
| `EQUIPO` | `/equipo` | Ver su tabla, calendario, canchas, marcadores y su nómina. |

El acceso de equipos está en `/equipo/login`; el del panel, en `/admin/login`. Cada rol llega a su zona tras iniciar sesión.

## Configuración de la web

En `/admin/configuracion`:

- **Etapa:** Pre-LEP, In-Season o Post-LEP. Cambia lo que muestra la web pública.
- **Visibilidad de tablas y resultados** (solo administrador): privada por defecto, solo para equipos con sesión. En modo público, cualquier visitante las ve.

## Pruebas

```bash
npm run typecheck
npm run lint
npm test              # una pasada; npm run test:watch para modo interactivo
npm run build
```

## Estructura

```
prisma/                 esquema, migraciones y seeds
src/app/(publico)/      sitio público
src/app/equipo/         zona de equipos (sesión obligatoria)
src/app/admin/          panel de administración
src/components/         componentes de interfaz
src/lib/                utilidades puras, constantes y validaciones
src/server/             consultas, acciones, autenticación y servicios
src/proxy.ts            primera barrera de /admin y /equipo
```

## Despliegue (Vercel + Neon)

1. Crea la base en Neon y copia dos cadenas: la del pooler (`DATABASE_URL`) y la directa (`DIRECT_URL`).
2. En Vercel, define todas las variables de la tabla anterior.
3. Aplica las migraciones contra la base de producción: `npx prisma migrate deploy`.
4. Crea los usuarios iniciales con `npm run db:seed-usuarios` apuntando a esa base.
5. La fila de configuración la crea la propia migración; no hace falta correr `db:seed` en producción.
