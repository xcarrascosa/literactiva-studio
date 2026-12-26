# Revisión del editor y la biblioteca · 0.6.1

## Resultado

Los problemas de recuperación, navegación y validación descritos abajo se corrigieron en esta rama. La revisión utilizó libros y perfiles de navegador de prueba. Los proyectos personales del escritor no se abrieron ni se modificaron.

| Hallazgo | Cambio | Cómo comprobarlo |
| --- | --- | --- |
| Las versiones automáticas dependían de tener abierto Historial y podían repetir texto antiguo. | El temporizador funciona al editar el libro y toma la versión actual si hay cambios. | Escribe en Escenas, permanece diez minutos fuera de Historial y comprueba la versión automática. |
| Las instantáneas utilizaban el reducido espacio de localStorage. La restauración podía avanzar aunque fallase la copia previa. | Las 20 últimas versiones por libro usan IndexedDB. Se leen los historiales anteriores. Antes de restaurar, se comprueba que la copia de seguridad se haya guardado. | Crea una instantánea, modifica el texto, restaura y pulsa Deshacer. |
| El conflicto entre pestañas dejaba al escritor con cambios pendientes y sin poder cerrar el libro normalmente. | El aviso permite guardar el trabajo en un proyecto independiente. Al abrir el original se consulta la última versión disponible. | Abre un libro en dos pestañas. Guarda textos diferentes, conserva la segunda edición y vuelve a abrir ambos libros. |
| Borrar una escena desconectaba decisiones sin aviso previo. | La confirmación indica cuántas decisiones perderán su destino y si va a cambiar el inicio. | Cancela el borrado, confirma después y comprueba que Deshacer recupera enlaces y selección. |
| La interfaz insinuaba que se podían ordenar las decisiones pero el control no funcionaba. | Las flechas las suben o bajan. Los finales conservan las decisiones desactivadas por si se vuelve a abrir una ruta. | Cambia el orden, prueba la historia y alterna Fin. |
| La validación no encontraba grupos aislados. Algunas rutas de finales seguían apareciendo en el mapa. | Se recorren las decisiones activas desde el inicio y en sentido inverso desde los finales. Se distinguen los bucles con salida, las rutas sin final y las escenas inaccesibles. | Crea un ciclo aislado, conecta el grupo al inicio y luego añade una salida. Pulsa un aviso para editar su escena. |
| El mapa podía solapar tarjetas y ocultar la dirección de las decisiones. | Ordenar mapa redistribuye por distancia al inicio. Solo modifica las posiciones y se puede deshacer. Las flechas indican la dirección y se destacan las salidas de la escena seleccionada. | Ordena la plantilla de ejemplo y alterna Deshacer y Rehacer. |
| El panel lateral fijo dejaba poco espacio en pantallas estrechas. | En pantallas pequeñas el mapa y la escritura disponen del ancho completo. En escritorio se puede ocultar la lista o ampliar el mapa. | Prueba el buscador y salta de Mapa a Escenas y a Vista previa. |
| La previsualización podía quedarse en blanco al seguir una decisión rota. | Se desactivan los destinos inexistentes y se filtra el texto importado. Se puede retroceder o editar la escena que se está leyendo. | Prueba una ruta desde la escena seleccionada y vuelve al editor. |

## Guardado y precauciones

- **Guardar** escribe en este navegador. **Historial** conserva versiones locales. **Exportar → Proyecto con imágenes** crea una copia independiente de la versión actual, sin el historial. Importarla crea otro libro. Si el título coincide con uno existente se añade una etiqueta de copia en la biblioteca, sin cambiar el título publicado.
- Antes de actualizar una instalación con datos importantes, descarga una copia por libro. Durante el cambio de versión de IndexedDB quizá debas cerrar otras pestañas del editor. Una versión anterior del programa puede no abrir la biblioteca actualizada.
- Borrar los datos del navegador o perder el dispositivo puede eliminar la biblioteca y todo el historial local. No hay sincronización entre dispositivos. Las imágenes externas deben estar disponibles para incluirlas en la copia.
- El mapa organiza escenas por distancia al inicio. Las historias con muchas bifurcaciones pueden requerir retoques para despejar cruces. La validación estructural no decide si la narración o la dificultad son adecuadas.

## Alcance de las pruebas

Ejecutar `npm test`, `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit` y `npm run build`. Los casos de regresión incluyen migración, aislamiento entre libros, versiones, restauración con conflicto y recorridos de hasta 12 000 escenas. La última cifra es una prueba del algoritmo de análisis, no una medición de fluidez del mapa visual.

Se utilizaron sesiones de Chromium en Linux, incluidas ventanas estrechas y dos pestañas simultáneas. Para comprobar los diez minutos se adelantó el reloj del navegador de prueba. Quedan pendientes las pruebas de uso con escritores independientes, dispositivos táctiles físicos y otros motores de navegador.
