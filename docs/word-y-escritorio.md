# Literactiva Studio 0.9

## Instalar y empezar

La aplicación incluye el editor, los exportadores y la plantilla de ejemplo. Utiliza el motor del navegador instalado para abrir su propia ventana. La biblioteca de la aplicación es independiente de las bibliotecas de los sitios web.

- **Windows x64**. Instala el archivo .exe para tu usuario y abre Literactiva Studio desde Inicio o el escritorio. Requiere Microsoft Edge o Google Chrome. El instalador de prueba no lleva firma digital. Verifica la procedencia antes de ejecutarlo.
- **Linux amd64**. Abre el paquete .deb con el instalador de software de Debian o de una distribución compatible. Requiere Chromium, Chrome o Edge instalado de forma nativa. Si el navegador está aislado en Snap o Flatpak pueden aplicarse restricciones a los archivos. Abre Literactiva Studio desde el menú de aplicaciones.
- **Web**. El editor sigue funcionando en el navegador. Los sitios tienen almacenamiento independiente. Puedes cambiar de tema desde el icono del sol o de la luna. El tema claro se usa de entrada si no hay una preferencia guardada.

Puedes usar el editor de escritorio sin conexión. Las imágenes enlazadas a sitios de Internet necesitan acceso a esos sitios. Para trabajar sin red, incorpora las imágenes al proyecto. Una imagen remota puede impedir descargar una copia completa si el servidor no permite leerla.

## Guardar y trasladar libros

1. Si ya escribías en la versión web, abre tu libro en ella. Elige **Exportar → Proyecto con imágenes (.literactiva)**.
2. En la biblioteca de la aplicación pulsa **Importar** y selecciona esa copia. Comprueba el mapa, el texto y las imágenes. Conserva el archivo original.
3. La primera vez que pulses **Guardar**, elige una ubicación y un nombre de carpeta. Con permiso de escritura, el autoguardado mantendrá al día el archivo .literactiva de esa carpeta. **Guardar como…** cambia la carpeta activa. Para retomar el libro usa **Abrir carpeta…** o selecciona su título en la biblioteca. Consulta la [guía de proyectos](beta-0.9.md).
4. Guarda copias periódicas fuera del dispositivo. El historial y los cambios sin exportar no se sincronizan entre equipos. La desinstalación conserva el perfil de la aplicación. Si eliminas ese perfil, también eliminas los proyectos locales.

## Continuar en Word

Usa **Exportar → Word editable (.docx)**. Este manuscrito reúne portada, datos del libro, créditos, ilustraciones y escenas en el orden del proyecto. Cada escena empieza en página nueva. La numeración se refiere a escenas, no a las páginas de Word. Puedes escribir, corregir, mover párrafos e insertar imágenes. Para seguir un enlace, usa Ctrl y clic si tu editor lo requiere.

Los estilos de Word permiten cambiar el formato de todas las escenas y decisiones desde el panel de estilos. La portada usa la ilustración original y texto editable por separado. Los enlaces a otras escenas apuntan a marcadores y los finales incluyen un enlace para volver a empezar. El exportador admite borradores y señala las decisiones incompletas.

Para volver a Literactiva, guarda el documento como .docx. Mantén los marcadores y los estilos de los encabezados, las decisiones y los finales. Si cambias un destino, modifica también el destino del hipervínculo. Al regresar se da prioridad al enlace sobre el número escrito. Comprueba el resumen antes de importar y revisa **Validación** después. La importación siempre crea un proyecto independiente.

## Partir de un manuscrito externo

- Usa el estilo **Título** para el libro y **Título 1** para cada escena. Los títulos de niveles inferiores se conservan dentro del texto. El contenido anterior a la primera escena pasa a créditos. Sin encabezados de nivel 1 se crea una sola escena.
- Puedes escribir **Escena 1 — El bosque** y **Escena 2 — El castillo** como encabezados. En un párrafo independiente al final de la primera, escribe **Cruzar el puente → Escena 2**. También se reconocen párrafos formados por un enlace interno a un marcador del encabezado.
- Inserta las imágenes dentro del documento. Los formatos recomendados son PNG y JPEG. La importación conserva los estilos básicos, listas sencillas, citas, enlaces web e imágenes compatibles. Las tablas pasan a texto y el formato se adapta al editor. El mapa se vuelve a organizar.
- El intercambio no conserva diseños de impresión, posiciones manuales del mapa, historial, opciones de exportación, pistas, páginas sin número, notas privadas, decisiones desactivadas de finales, notas al pie, comentarios ni todos los estilos personalizados. Acepta o rechaza los cambios controlados antes de importar. Guarda el .docx original y una copia .literactiva.
- Límite de entrada de 80 MB por archivo, 24 MB por parte y 128 MB de contenido descomprimido procesado. Los archivos .doc antiguos deben convertirse en .docx. No se admiten macros ni documentos cifrados.
