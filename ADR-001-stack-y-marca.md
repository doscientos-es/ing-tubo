# ADR-001: documento estructurado, web y servicios

Estado: aceptado.

## Documento como fuente

El informe se representa con datos tipados y validados: datos de obra, plantilla, apartados, párrafos, listas, tablas y archivos. La IA devuelve datos estructurados, nunca HTML o CSS. Un renderer propio escapa el texto y compone tanto la web como el PDF. Corregir un apartado no exige reconstruir un PDF almacenado.

Cada guardado incrementa la revisión con comparación de versión en Postgres. La publicación crea una instantánea independiente: los cambios posteriores del borrador permanecen privados hasta volver a publicar. Los archivos internos no se incorporan a esa instantánea. Los enlaces se pueden revocar.

## Aplicación

TanStack Start sobre Node mantiene en un solo proyecto el frontend React y las API. TanStack Query gestiona las consultas y Router la navegación. Vite compila la aplicación; Vitest ejecuta las pruebas de dominio. Son herramientas complementarias.

Se reutilizan los paquetes UI, Auth, Files y Configs de Doscientos. La interfaz se compone con un shell de trabajo, navegación agrupada, búsqueda global, tablas, formularios y diálogos accesibles. La identidad visual combina superficies neutras y verde sobrio, con una composición editorial para el documento.

## Servicios

Supabase gestiona autenticación, filas por organización y originales en Storage privado. Las políticas RLS aplican el acceso por pertenencia y rol. Las operaciones privilegiadas se ejecutan en servidor; los secretos no pasan al navegador. No existe persistencia documental local alternativa.

La generación utiliza OpenAI mediante AI SDK. Un worker separado reclama trabajos en Postgres y conserva extracción y resultados parciales. La revisión de versión protege frente a sobrescrituras cuando alguien edita durante una generación.

Playwright y Chromium producen el PDF desde el mismo modelo documental. Esto requiere un entorno Node con las dependencias del navegador y permite controlar el formato A4 sin usar el PDF como base de edición.

## Alcance inicial

Una plantilla configurable y versionada, sin catálogo masivo ni editor libre de maquetación. Los informes existentes conservan su propia estructura. No se incorporan cálculos resistentes, firma, visado ni una fuente normativa automática. La revisión técnica sigue siendo explícita.
