# Literactiva Studio 0.9.0 Beta · Guía para Windows y Linux

[Manual del editor](https://xcarrascosa.github.io/literactiva-studio/manual/) · [Tutorial jugable](https://xcarrascosa.github.io/literactiva-studio/manual/faro/) · [Proyecto del tutorial](https://xcarrascosa.github.io/literactiva-studio/manual/El-ultimo-faro.literactiva)

## Actualizar una instalación anterior

1. Abre tu libro actual y usa **Exportar → Proyecto con imágenes (.literactiva)**. Conserva esa copia fuera de la carpeta de instalación.
2. Cierra Literactiva, espera unos segundos e instala la versión 0.9.0 sobre la anterior con la misma cuenta del sistema. El instalador de prueba aún no tiene firma digital.
3. En **Mi biblioteca**, abre tu libro por el título. Se mantienen el perfil, la biblioteca y el historial. Si trabajas con seudónimo, comprueba el campo **Autor del libro** en **Portada** antes de publicar.

Si vienes de la **prueba portátil**, exporta cada libro desde la prueba e impórtalo en la aplicación instalada. La biblioteca y las instantáneas de la prueba siguen en su perfil independiente. Evita abrir y volver a guardar libros nuevos con la beta anterior.

## ¿Dónde se guarda el libro?

- **Guardar** o **Ctrl+S**. La primera vez escribe el nombre de la carpeta y elige su ubicación. Por ejemplo, si eliges Documentos y escribes «El faro», se creará Documentos → El faro. Elige un nombre que todavía no exista.
- El archivo **El faro.literactiva** contiene el proyecto con imágenes integradas. Las carpetas **Imágenes** y **Portadas** aparecen cuando hay material para ellas. Los nombres de las imágenes se generan a partir de su contenido para reutilizar las repetidas. Puedes copiar estas imágenes para otros usos. Editarlas fuera del programa no cambia las que ya están dentro del libro. Las imágenes antiguas se conservan en disco.
- Con permiso de escritura, el autoguardado actualiza el archivo de la carpeta. Espera la marca de verificación junto a **Guardar** antes de cerrar. La copia local y el historial permanecen en la biblioteca de ese ordenador. Los documentos Word, HTML, EPUB y PDF se generan aparte mediante **Exportar**.
- Si aparece **Pendiente**, pulsa **Guardar** y revisa el permiso de Windows. Si el archivo cambió externamente, usa **Guardar como…** con otro nombre y compara ambas versiones. Si alguna imagen remota impide el guardado, incorpórala desde un archivo local.
- **Guardar como…** crea otra carpeta y dirige allí los siguientes cambios. La anterior queda intacta. Para descargar una copia puntual sin cambiar la carpeta activa, usa **Exportar → Proyecto con imágenes**.
- El botón con forma de carpeta abre el selector de archivos en la ubicación del proyecto. Puedes consultar su contenido y cerrar con Cancelar.
- **Abrir carpeta…** en la biblioteca permite elegir la carpeta que contiene un único .literactiva. Si está vinculada, retoma la entrada existente. **Importar** crea un libro independiente, también al importar un Word editado.
- El trabajo por carpetas requiere el selector de directorios de Edge o Chrome en la aplicación de escritorio. En el navegador web, la biblioteca y la descarga de copias siguen disponibles.

## Escribir y revisar

- En ventanas desde 768 píxeles de ancho, arrastra el separador del mapa. El editor puede ocupar hasta el 60 %. En ventanas menores, pulsa **Editar escena**. Usa la barra inferior para desplazarte, la rueda para acercar o alejar y el botón de encuadre para ver el conjunto.
- Arrastra desde un punto relleno a uno hueco. Los cuatro lados permiten conectar escenas. Las escenas finales solo tienen entradas. El azul señala un final, el rojo una muerte y el ámbar un checkpoint. El checkpoint destaca la escena y permite continuar. Activar **Fin** corta la ruta.
- Si en **Validación** aparece un bucle con salida, el lector puede repetir una parte y también avanzar hacia un desenlace. Por ejemplo, puede volver al vestíbulo para explorar otras salas y después salir. Revisa los bucles sin salida.
- El icono de imagen en la barra del texto abre la galería. Coloca el cursor, elige una imagen y pulsa **Insertar en el texto**. Repite en los puntos que quieras. Los números de la galería indican en qué escenas se usa cada ilustración. La ilustración de escena mantiene sus tres posiciones especiales.
- En **Portada**, elige una edición antes de cambiar la imagen, el texto o el encuadre. Las demás seguirán usando la general. Para PDF guarda primero el tamaño del papel en el maquetador. El tamaño indicado corresponde al frontal a 300 ppp. Comprueba el lomo y el sangrado en la cubierta completa.
- En **Exportar → Numeración de escenas**, prueba «Opción» o deja el campo vacío. El cambio afecta a los rótulos automáticos de las exportaciones. Los títulos provisionales como «Escena 2» se omiten en la exportación. Si quieres conservar literalmente «Escena 2» en un libro antiguo, vuelve a escribir ese título. El texto de las decisiones se conserva.

## Numerar y ofrecer pistas

1. Crea una instantánea en Historial. En un párrafo, escribe un espacio y pulsa **@** para buscar una escena. En una decisión, elige el destino y escribe «Ir a la sección {n}». En ambos casos se actualiza el número visible al barajar.
2. En **Pistas y presentación** puedes marcar un prólogo como página sin número. Enlázalo con la primera escena de la historia. Las páginas sin número permanecen en su sitio al barajar. En este panel puedes añadir un icono a las opciones y una pista para los lectores. Las pistas se despliegan en HTML e itch.io y tienen referencias de ida y vuelta en EPUB y PDF.
3. En **Numeración**, reserva los números que quieras fijar. Usa **Barajar** o **Renumerar en orden** y comprueba la tabla antes de pulsar **Hecho**. Revisa las posibles referencias escritas a mano y convierte solo los saltos reales.
4. Filtra el mapa por una rama o una zona y marca como revisadas las escenas que hayas corregido. Las notas del autor quedan fuera de las ediciones de lectura y de Word. Se incluyen en el proyecto .literactiva y JSON.

## Antes de publicar

- Comprueba **Autor del libro** y **Autor en esta portada**. El primero se usa en los datos del libro y puede aparecer aunque la portada tenga el texto oculto. Cambiar el título o la firma del libro actualiza las portadas que aún usaban el texto anterior. Revisa las portadas que hayas personalizado.
- Espera a que se vea la nueva portada antes de cerrar el libro. Si cambias de proyecto durante la carga, vuelve a seleccionarla en el libro original.
- Al importar desde Word, revisa los avisos antes de aceptar. Cuando el número escrito y el hipervínculo no coinciden, se conserva el destino del enlace. Corrige el texto o el enlace en Word, o edita la decisión después de importar.
- En **Validación**, abre una escena con número repetido y pulsa **Asignar el número…** para cambiarla. Se conservan las conexiones. Revisa las referencias que escribiste a mano.
