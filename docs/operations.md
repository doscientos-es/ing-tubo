# Operación

## Procesos

La aplicación Node sirve la interfaz y las API. El proceso `pnpm worker` atiende la cola de generación. Ambos deben usar la misma base de datos, claves y modelo. Reiniciar un proceso tras cambiar secretos: no basta con actualizar el archivo de entorno de un proceso ya iniciado.

La exportación de PDF requiere Chromium instalado mediante Playwright. Los archivos del informe se recuperan desde Storage durante la exportación y no necesitan volumen persistente local.

## Supabase

Aplica las migraciones SQL en orden y mantenlas versionadas. El bucket `report-files` es privado. No desactives RLS ni expongas la clave secreta en variables públicas. Revisa las políticas después de cualquier cambio de esquema.

Configura Supabase Auth con la URL externa, la redirección `/recuperar` y el servicio de correo. El usuario solicita recuperación desde el formulario de acceso y define su contraseña desde el enlace recibido. Provisionar una cuenta mediante el script no envía un correo automáticamente.

Para preparar un propietario en una organización ya existente:

```sh
node --env-file=.env.local --import tsx scripts/bootstrap-owner.ts persona@example.com
```

El script utiliza variables de servidor, busca una única organización con el nombre `Ing-Tubo` y evita duplicar el usuario o su pertenencia. No introduce contraseñas en archivos ni en el repositorio.

## Generación

Los trabajos se reclaman de forma atómica. Un trabajo interrumpido puede recuperarse después del umbral de inactividad configurado en la función SQL. El worker conserva extracción y apartados finalizados. Si cambia la revisión del informe durante la generación, no sobrescribe la edición posterior.

Los errores públicos son genéricos. Los registros de generación incluyen únicamente operación, nombre de error, estado y código del proveedor, sin contenido documental, encabezados ni claves. Ante un fallo, comprueba disponibilidad del modelo, permisos, cuota y estado de la cola.

## Publicaciones y archivos

Publicar requiere apartados revisados, pendientes resueltos, contenido requerido y técnico responsable. Solo se exponen archivos seleccionados expresamente. Al revocar se invalida el acceso al informe; las URLs de Storage ya emitidas caducan por sí mismas.

Una descarga PDF ya realizada no puede revocarse. Las políticas de copia de seguridad, retención y eliminación de documentos deben establecerse en el entorno de alojamiento y Supabase según las necesidades del servicio.

## Imágenes

Configura ambos modelos visuales del ejemplo de entorno. El worker envía los archivos seleccionados y los datos de obra a OpenAI. Utiliza Responses en segundo plano con `store: false`, conserva el ID de respuesta en Postgres y consulta su estado. El proveedor mantiene temporalmente los datos necesarios para completar y recuperar la respuesta. No se usan URLs externas aportadas por usuarios como fuentes de generación.

La foto original permanece intacta. El resultado se incorpora como otro archivo privado, con su apartado y procedencia de IA. La generación de texto y la visual comparten la cola y la exclusión de un trabajo activo por informe.

## Correo

Añade `RESEND_API_KEY` y `RESEND_FROM_EMAIL` en el servidor. El remitente debe pertenecer a un dominio verificado en Resend. Desde Compartir se envía el enlace publicado y un acceso directo al PDF; no se adjuntan documentos pesados.

El backend exige permiso de publicación y genera las URLs a partir de `APP_ORIGIN`. Guarda el envío en Supabase antes de llamar al proveedor y utiliza una clave de idempotencia estable. Reintentar el mismo envío conserva esa clave. Un fallo sin confirmación se registra como desconocido; no se interpreta como entrega fallida ni se reenvía automáticamente. Después de 23 horas se exige revisar el estado antes de iniciar otro intento.

## Previsualización de enlaces

Cada publicación sirve título, referencia, descripción y etiquetas Open Graph/Twitter en el HTML inicial, sin depender de JavaScript. La imagen PNG se genera a 1200 × 630 con Geist, la revisión publicada y una fotografía compartida o la portada del documento. Los archivos internos no se usan como portada.

Las imágenes se almacenan por publicación y revisión en una ruta privada de Supabase Storage. El endpoint comprueba primero que el enlace siga activo, incluso si la imagen ya está generada. Cambiar la revisión actualiza la URL de imagen y revocar invalida su endpoint. Los servicios externos pueden conservar las previsualizaciones que ya hayan descargado.

## Antes de habilitar un dominio

Configura HTTPS, `APP_ORIGIN`, las redirecciones de Auth, el correo, los dos procesos y Chromium. Ejecuta las comprobaciones del README en un entorno de prueba con las mismas características. Mantén separados los secretos de desarrollo y producción.
