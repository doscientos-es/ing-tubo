# ING-TUBO

Aplicación documental autorizada por el equipo de Doscientos. Conservar React, TanStack Start sobre Node, Supabase y los paquetes compartidos UI/Auth/Files/Configs. Un informe es contenido estructurado versionado; HTML y PDF son representaciones de ese contenido. No generar HTML arbitrario con IA.

Una plantilla inicial configurable. Los textos iniciales y ejemplos son propuestas sintéticas, no instrucciones técnicas aprobadas. Revisión profesional antes de publicar. No completar cifras, cálculos, inspecciones ni normas por inferencia.

Persistencia exclusivamente en Supabase, sin fallback a archivos locales. El adaptador en memoria solo se permite con NODE_ENV=test e ING_TUBO_TEST_ADAPTER=1. No subir documentos reales al repositorio ni reutilizar credenciales de otro cliente.

Leer README y docs/implementation-status.md. Ejecutar pnpm quality, pnpm build y las pruebas de navegador al cerrar. Las integraciones sin credenciales se reportan como pendientes de validación, no como probadas.

usa el mcp de supabase Backup09 para conectarte al proyecto