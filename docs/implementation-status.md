# Flujos y alcance del producto

## Flujo documental

1. Crear el expediente con descripción y datos de la obra.
2. Subir archivos o generar imágenes de la obra con una indicación opcional, foto base y planos de referencia. Asignar las imágenes a sus apartados.
3. Generar el contenido completo o un único apartado con OpenAI.
4. Editar párrafos, listas y tablas; resolver los pendientes y marcar cada apartado revisado.
5. Publicar una instantánea, compartir su enlace por correo o copiarlo y exportar PDF desde la app o la página compartida.
6. Continuar editando el borrador sin alterar la versión compartida. Volver a publicar o revocar cuando corresponda.

## Persistencia y acceso

Postgres guarda organizaciones, pertenencias, informes, plantillas, publicaciones y trabajos de generación. Storage conserva los originales en un bucket privado. El cliente utiliza sesiones de Supabase Auth y las operaciones ordinarias respetan RLS. El worker y la lectura de publicaciones emplean la clave de servidor con validación explícita de alcance.

Los envíos se registran en `report_deliveries`, accesible solo a propietarios y revisores. Resend se activa con su clave y una dirección remitente verificada. Las imágenes generadas se guardan como archivos nuevos y privados; deben seleccionarse expresamente para compartirlas.

Los roles son propietario, editor, revisor y lector. La publicación corresponde a propietario o revisor; la edición, a propietario, editor o revisor. No hay registro público ni pantalla de administración de usuarios: las altas se provisionan desde la operación del servicio.

## Límites operativos actuales

- Una organización activa por usuario y una plantilla vigente por organización, conservando las versiones anteriores.
- Hasta 30 apartados y 40 archivos por informe; 20 MB por archivo y 60 MB en total.
- Imágenes JPG, PNG y WebP, PDF, TXT y CSV. Los planos deben aportarse como PDF o imagen; no se interpreta CAD nativo.
- La biblioteca carga los 200 informes más recientes. La búsqueda y las métricas se calculan sobre ese conjunto; ampliar a paginación y búsqueda de servidor antes de superar ese volumen.
- El PDF compone el texto, las tablas y las imágenes seleccionadas. No fusiona las páginas originales de los PDF adjuntos como anexos.
- La extracción depende de la legibilidad y del modelo seleccionado. No verifica mediciones ni resultados técnicos.
- La generación visual admite hasta ocho referencias y una foto base, con un máximo conjunto de 20 MB. Las vistas son orientativas y requieren revisión; no constituyen una comprobación dimensional o estructural.
- El envío admite hasta cinco destinatarios por solicitud y diez solicitudes por organización cada quince minutos. La interfaz prepara un destinatario por envío. La aceptación del proveedor se registra como enviado; no se incluyen eventos de lectura ni confirmación de entrega.
- El worker debe permanecer activo. Los cambios concurrentes producen un conflicto de revisión y conservan los resultados parciales para diagnóstico, evitando sobrescrituras.
- Se conserva el borrador actual y la instantánea publicada; no existe restauración libre de todas las revisiones históricas.
- Un enlace compartido da acceso a quien lo posea hasta su revocación. Una URL firmada de archivo ya emitida puede seguir siendo válida hasta diez minutos.

La configuración definitiva de apartados, textos técnicos, identidad y documentos de referencia debe acordarse con la persona responsable de ING-TUBO desde la plantilla editable.
