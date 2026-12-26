# Del manuscrito al PDF

Abre **Exportar → PDF · Imprenta, KDP y lectura**. Elige el destino, el tamaño y una plantilla. Para una primera edición en papel prueba **Amazon KDP**, 6 × 9 pulgadas, tinta negra sobre blanco y **Biblioteca**. Comprueba en la vista previa una página con ilustración, una escena larga, un final y el índice. La vista usa el archivo que vas a descargar. El color en pantalla es orientativo.

## Qué archivo entregar

| Destino | Descargas | Qué comprobar |
| --- | --- | --- |
| Amazon KDP de tapa blanda | Interior y cubierta en dos PDF | Elige en KDP el mismo tamaño, papel y tinta. Marca el interior **Sin sangrado**. La cubierta ya incluye el sangrado. |
| Imprenta | Interior y, si indicas el grosor del lomo, cubierta | Confirma con la imprenta las dimensiones de corte, margen interior mínimo, sangre por lado y color. Entrega páginas individuales en orden de lectura. La imprenta hará la imposición. |
| Digital | Un PDF con portada, decisiones e índice enlazados | Prueba los enlaces en tu lector de PDF. Para Kindle con texto ajustable usa **Amazon KDP · Kindle** en el menú de exportación. |

En papel, usa siempre el interior y la cubierta generados con los mismos ajustes y la misma versión del texto. Una corrección puede cambiar las páginas de destino y el ancho del lomo. Evita añadir páginas o redimensionar el PDF una vez descargado.

## Decisiones de diseño

- **Biblioteca** combina títulos centrados, letra capitular y párrafos con sangría. **Atlas** alinea los títulos a la izquierda y separa los párrafos. **Bolsillo** aprovecha más espacio en formatos pequeños.
- En **Personalizar** puedes cambiar el tamaño de letra, interlineado, justificación con división de palabras en español, cabeceras, capitular, sangrías e índice. El índice numérico evita revelar títulos. Prueba [Umbral](umbral-pdf.json) con **Importar plantilla**. Los diseños PDF se intercambian en JSON de hasta 16 KB.
- Cada escena empieza en página nueva. La primera escena comienza en página impar en papel. El editor alterna los márgenes de encuadernación y recalcula los saltos y las referencias después de paginar. Puede añadir un verso en blanco para que el interior tenga un número par de páginas.
- **Diario de ruta** añade una página de anotaciones tras cada escena. Actívalo si la aventura requiere que el lector apunte pistas, objetos o decisiones.
- **Guardar ajustes y cerrar** recuerda las opciones en el proyecto y en su próxima copia .literactiva. El perfil ICC se selecciona cada vez que se abre el maquetador.

## Antes de publicar

1. Revisa **Validación**. Las decisiones incompletas impiden la exportación. Comprueba el orden de las escenas, los finales, los caracteres especiales y cualquier escena sin salida. Revisa los cortes de palabras en nombres propios.
2. La cubierta reúne contraportada, lomo y portada en una sola página. La descripción del proyecto es el texto de contraportada. Deja libre la zona inferior para el código de barras. Si el título no cabe en el lomo se omite. Si la descripción no cabe, acórtala y vuelve a generar la cubierta.
3. Comprueba la resolución. En papel el editor reduce las ilustraciones interiores para mantener al menos 300 ppp. Si una ilustración queda pequeña o aparece un aviso de cubierta, usa un original con más píxeles. Amplía la prueba para revisar los detalles.
4. KDP calcula el lomo según el papel y las páginas. El editor permite obtener una prueba si el recuento queda fuera de rango. Confirma la cubierta con la [calculadora de Amazon](https://kdp.amazon.com/cover-calculator) y revisa ambos PDF en el previsualizador de impresión de KDP. Consulta los [requisitos del interior](https://kdp.amazon.com/es_ES/help/topic/G201857950) y [de la cubierta](https://kdp.amazon.com/es_ES/help/topic/G201953020).
5. Para imprenta, **Interior** es el margen mínimo junto al lomo en milímetros. Con 0 se calcula automáticamente. **Sangre** extiende la página alrededor del corte. El interior mantiene fondo blanco e ilustraciones dentro de los márgenes. La cubierta extiende el fondo hasta el borde. Las cajas de corte y de sangre se incluyen sin marcas de corte.
6. Si la imprenta pide **CMYK**, solicita su perfil ICC de salida para el papel elegido (.icc o .icm, hasta 12 MB). Las imágenes se convierten de sRGB a CMYK con ese perfil y el PDF lo incorpora como condición de salida. El texto negro y las líneas usan grises. Si la imprenta exige **PDF/X**, solicita conversión y validación de preimpresión externas. El archivo generado es PDF 1.7 sin certificación PDF/X.
7. Solicita una prueba física antes de autorizar una tirada. Comprueba legibilidad, encuadernación, contraste y varios recorridos completos.
