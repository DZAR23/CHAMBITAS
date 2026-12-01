# CHAMBITAS - Backend

API REST desarrollada con NestJS, TypeScript y PostgreSQL.

## Entorno tecnológico validado

- Node.js 24.18.0
- npm 11.16.0
- NestJS 12
- PostgreSQL 17
- Prisma CLI 7.10.1
- Prisma Client 7.10.1
- Prisma Adapter PG 7.10.1
- bcrypt 6.0.0
- Effect 3.22.5 mediante override específico
- Vitest 4

## Configuración local

El entorno utiliza Docker y PostgreSQL.

Contenedor local: chambitas-postgres.
Puerto PostgreSQL local: 5433.
Puerto habitual del backend: 3000.
Puerto aislado de pruebas HTTP: 3001.

Configurar el archivo .env localmente.

Variables de entorno utilizadas:

- DATABASE_URL
- JWT_SECRET
- JWT_EXPIRES_IN
- OBSERVE_APP_KEY
- OBSERVE_APP_SECRET

No compartir los valores reales de estas variables.

## Instalación reproducible

Ejecutar desde desarrollo/backend:

    npm ci
    npm run prisma:validate
    npm run build

Detener previamente los procesos del backend para evitar
bloqueos de archivos nativos en Windows.

El cliente Prisma se genera automáticamente antes de compilar
y antes de ejecutar las pruebas principales.

## Ejecución

Desarrollo:

    npm run start:dev

Compilación:

    npm run build

Ejecución del código compilado:

    npm run start:prod

Para ejecutar el código compilado, proporcionar las variables
de entorno necesarias.

## Prisma y migraciones

La fuente oficial del esquema es:

    prisma/schema.prisma

Configuración:

    prisma.config.ts

Migraciones oficiales:

    prisma/migrations/

Cliente generado:

    src/generated/prisma/

El cliente generado no se registra en Git.

Comandos disponibles:

    npm run prisma:validate
    npm run prisma:generate
    npm run prisma:format
    npx --no-install prisma migrate status

La migración inicial es 0001_initial_baseline.

Para aplicar migraciones pendientes en una base autorizada:

    npx --no-install prisma migrate deploy

Verificar siempre la base de destino antes de aplicar cambios.

No ejecutar migrate reset, db push ni migrate dev sobre bases
con información que deba conservarse.

## Arquitectura de acceso a datos

Prisma Client gestiona las operaciones generales.

El motor de propuestas utiliza transacciones PostgreSQL
mediante pg, bloqueos de filas y validaciones de concurrencia.

La conexión Prisma dispone de gestión del ciclo de vida
integrada con NestJS.

## Funcionalidades actuales

### Autenticación

- POST /auth/register
- POST /auth/login
- GET /auth/me

### Trabajos

- POST /jobs
- GET /jobs
- GET /jobs/mine
- GET /jobs/:id

### Trabajadores

- POST /workers/profile
- GET /workers
- GET /workers/me
- PATCH /workers/me
- GET /workers/:id

### Propuestas

- POST /proposals
- GET /proposals/mine
- GET /proposals/job/:jobId
- PATCH /proposals/:id/accept
- PATCH /proposals/:id/reject

## Pruebas automatizadas

Pruebas ordinarias:

    npm run test

Pruebas unitarias y transaccionales en PowerShell:

    $env:CHAMBITAS_INTEGRATION_TEST = "1"
    try {
        npm run test
    } finally {
        Remove-Item Env:CHAMBITAS_INTEGRATION_TEST -ErrorAction SilentlyContinue
    }

Las pruebas transaccionales actuales utilizan exclusivamente
la base local chambitas_restore_20261127162236.

No cambiar su destino a una base de producción.

## Bases locales

- chambitas_db: base principal de desarrollo.
- chambitas_restore_20261127162236: restauración y pruebas
  transaccionales.
- chambitas_baseline_test: validación de migraciones desde cero
  y pruebas HTTP aisladas.

## Validación técnica - 2026-12-01

- Instalación limpia mediante npm ci: aprobada.
- Compilación: aprobada.
- Regeneración de Prisma: aprobada.
- Pruebas automatizadas: 23 de 23.
- Pruebas HTTP negativas: 16 de 16 verificadas.
- Controles de integridad SQL: 30 de 30.
- Migración inicial aplicada en las tres bases locales.
- npm audit: cero vulnerabilidades reportadas.
- npm audit --omit=dev: cero vulnerabilidades reportadas.

Estos resultados corresponden al entorno y versiones evaluados.
No constituyen una certificación de seguridad para producción.

## Observabilidad

El backend conserva la integración con NestJS Observe.

Las credenciales deben mantenerse en variables de entorno.
Revisar la privacidad de la telemetría antes del lanzamiento.

## Limitaciones conocidas

- Identidad avanzada y permisos contextuales pendientes.
- El estado IN_PROGRESS se asigna actualmente al aceptar
  una propuesta.
- Los importes todavía utilizan representación Float.
- Agenda, comisiones y pagos pendientes de implementación.
- Gestión avanzada de sesiones pendiente.
- Despliegue público y seguridad de producción pendientes.

## Seguridad

- No registrar archivos .env.
- No compartir tokens ni contraseñas reales.
- No ejecutar npm audit fix --force sin revisión.
- Mantener las versiones aprobadas de Prisma.
- Revisar los permisos de scripts de instalación.
- Mantener respaldos antes de migraciones.

## Proyecto

CHAMBITAS - HOKYRA.
