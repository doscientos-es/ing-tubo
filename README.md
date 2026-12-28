# ING-TUBO

[![Quality](https://github.com/doscientos-es/ing-tubo/actions/workflows/ci.yml/badge.svg)](https://github.com/doscientos-es/ing-tubo/actions/workflows/ci.yml)

Espacio de trabajo para preparar informes técnicos con IA a partir de la descripción de una obra, planos, fotografías y documentación aportada.

El informe es un documento estructurado que se consulta y edita en la web. Cada apartado puede regenerarse o corregirse por separado. Una versión revisada se comparte mediante un enlace y se exporta como PDF A4, sin convertir el PDF en la fuente de información.

## Funcionalidades

- Biblioteca con búsqueda, filtros y estado de revisión.
- Expedientes con datos de obra, archivos originales y fotografías asignadas a apartados.
- Plantilla configurable y versionada: títulos, orden, instrucciones y disposición.
- Extracción de fuentes y redacción por apartados con OpenAI y respuestas estructuradas.
- Generación de imágenes con la información de la obra, indicaciones opcionales, foto base y planos de referencia. Los originales se conservan.
- Editor de párrafos, listas y tablas, referencias de origen y pendientes de revisión.
- Publicación de una instantánea independiente del borrador; enlaces revocables y descarga PDF.
- Previsualización social propia de cada informe: metadatos en el HTML inicial e imagen OG de 1200 × 630 con portada o fotografía publicada.
- Envío del enlace y la descarga PDF por correo mediante Resend, con historial e idempotencia.
- Acceso privado y archivos aislados por organización, con un flujo pensado para uso individual.
- Navegación móvil, búsqueda global y formularios accesibles con los componentes de Doscientos.

## Stack

React y TypeScript, TanStack Start/Router/Query, Vite, Node.js, Supabase Auth/Postgres/Storage, AI SDK con OpenAI y Playwright para PDF. Componentes y contratos compartidos de `@doscientos/ui`, Auth, Files y Configs.

Los datos se guardan en Supabase y los originales en un bucket privado. No existe almacenamiento de expedientes en JSON locales ni un modo de demostración en producción. Las claves de servidor se utilizan exclusivamente en el backend y en el worker.

## Desarrollo

Requiere Node.js 22.18 o superior y pnpm 9.15.2.

```sh
pnpm install --frozen-lockfile
cp .env.example .env.local
pnpm exec playwright install chromium
pnpm dev
```

Configura las variables de `.env.local` antes de abrir `http://localhost:3000`. En otra terminal inicia el procesador de generación:

```sh
pnpm worker
```

El servidor atiende la aplicación y las API. El worker reclama trabajos persistidos en Postgres, conserva el progreso por apartados y detecta cambios concurrentes antes de guardar. Mantén ambos procesos en ejecución para generar con IA.

## Configuración

Consulta [`.env.example`](.env.example). `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` son públicas; `SUPABASE_SECRET_KEY` y `OPENAI_API_KEY` son secretos de servidor. Se admite `SUPABASE_SERVICE_ROLE_KEY` como alternativa a la primera. No uses prefijos `VITE_` para secretos.

`AI_MODEL` selecciona el modelo de redacción y extracción; la configuración de referencia usa `gpt-5.4-mini`. La generación visual utiliza `AI_IMAGE_DRIVER_MODEL=gpt-5.4-mini` y `AI_IMAGE_MODEL=gpt-image-2.5-sunburst`, mediante Responses e image generation. El worker conserva el identificador de respuesta para recuperar una generación interrumpida. `APP_ORIGIN` debe coincidir con la URL pública exacta de la aplicación. No se necesita `APP_MODE` ni un directorio de datos local.

Para enviar correos, configura `RESEND_API_KEY` y `RESEND_FROM_EMAIL` con una dirección de un dominio verificado en Resend. Son variables de servidor. Sin ellas se mantienen disponibles copiar el enlace y descargar PDF. No se realizan envíos al provisionar usuarios ni al publicar: enviar es una acción explícita desde Compartir.

1. Aplica en orden las migraciones de [`supabase/migrations`](supabase/migrations) a un proyecto Supabase independiente. Crean las tablas, las políticas RLS, los procedimientos de revisión/publicación y el bucket privado `report-files`.
2. Crea la organización y su pertenencia activa en `organizations` y `memberships`. El script `scripts/bootstrap-owner.ts` prepara un propietario en la organización ya existente; revisa sus requisitos antes de ejecutarlo.
3. Configura la URL del sitio y la redirección `/recuperar` en Supabase Auth, junto con el proveedor de correo del entorno. El acceso es para usuarios provisionados, sin registro público.
4. El propietario puede configurar la plantilla inicial desde la aplicación. Cada informe conserva la versión con la que se creó.

## Verificación

```sh
pnpm quality
pnpm build
pnpm test:e2e
```

Los tests de dominio y de Postgres utilizan Vitest y PGlite. Playwright prueba edición, revisión, publicación, aislamiento de la versión publicada, PDF, revocación y navegación móvil con un adaptador en memoria exclusivo de pruebas.

También existe una comprobación contra un entorno Supabase configurado:

```sh
node --env-file=.env.local --import tsx scripts/verify-connected.ts
```

Con `VERIFY_AI=1` comprueba la redacción real y con `VERIFY_IMAGE=1` la generación visual con foto base y PDF, con el consumo correspondiente de OpenAI. Crea organizaciones y cuentas temporales de prueba y elimina únicamente esos recursos al terminar. No debe ejecutarse concurrentemente con un worker que pueda reclamar sus trabajos de prueba. Los correos se comprueban con el adaptador de pruebas; este script no envía mensajes a terceros.

## Ejecución en servidor

El [`Dockerfile`](Dockerfile) genera una única imagen con la aplicación, el worker y Chromium. [`render.yaml`](render.yaml) la describe como un solo servicio de Render, que se despliega desde `main` cuando pasa el CI. `/health` indica que el servidor responde; no comprueba Supabase ni los proveedores.

```sh
docker build -t ing-tubo .
docker run --env-file .env.local -p 3000:3000 ing-tubo
```

La imagen activa `ING_TUBO_WORKER=1` para procesar la cola dentro del servidor web. Para separar los procesos, deja esa variable vacía y ejecuta `pnpm worker` aparte. Todas las variables se leen al arrancar, por lo que la misma imagen sirve para cualquier entorno. No se requiere disco persistente para expedientes. Configura HTTPS, las variables de entorno y las redirecciones de Auth antes de habilitar un dominio público.

## Arquitectura y alcance

[`ADR-001-stack-y-marca.md`](ADR-001-stack-y-marca.md) describe las decisiones. [`docs/implementation-status.md`](docs/implementation-status.md) recoge los flujos y límites operativos, y [`docs/operations.md`](docs/operations.md) explica la operación del servicio.

La aplicación organiza y redacta documentación: no sustituye los cálculos, las inspecciones ni la aprobación del profesional responsable. Los datos ausentes se señalan para revisión. La publicación exige completar los apartados requeridos, resolver sus pendientes e indicar al técnico responsable.

## Procedencia y licencia

Desarrollado por Doscientos para ING-TUBO, a partir de la base de [Andamio Studio](https://github.com/doscientos-es/andamio-studio). El repositorio es público para consulta; no se concede una licencia de uso o redistribución por el mero hecho de estar publicado. Los paquetes compartidos conservan sus propias condiciones.

La tipografía Geist se sirve desde la propia aplicación. Su licencia SIL Open Font License está en [`docs/GEIST-LICENSE.txt`](docs/GEIST-LICENSE.txt).

## Novedades de producto

La vista editorial lee `src/features/product-updates/updates.json`. Mantiene separado el historial técnico de Git. Edita el JSON mediante una PR siguiendo la [skill de changelog](https://github.com/doscientos-es/skills/tree/main/skills/product-changelog); incluye solo notas verificadas para todos los usuarios. Las capturas aprobadas se guardan en `public/novedades/`. El estado de lectura es una preferencia local por usuario, sin datos de negocio.

Valida el contenido con `node scripts/validate-product-updates.mjs src/features/product-updates/updates.json`.
