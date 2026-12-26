# Publicar un librojuego en EPUB

En **Exportar** hay dos opciones para libros electrónicos. Ambas generan texto ajustable, con enlaces normales entre escenas y sin JavaScript. El lector controla la paginación. Para retomar una partida se pueden usar los marcadores del dispositivo.

| Destino | Opción | Características |
| --- | --- | --- |
| Kobo y aplicaciones actuales | EPUB para lectores electrónicos → EPUB 3 | Cubierta integrada, índice visible, navegación EPUB y NCX |
| Sony Reader y otros dispositivos antiguos | EPUB para lectores electrónicos → EPUB 2 | XHTML compatible con EPUB 2, guía e índice NCX |
| Amazon KDP | Amazon KDP · Kindle | EPUB 3 ajustable, interlineado del lector, índice inicial, NCX y cubierta interna sin página de cubierta duplicada |

## Revisar el libro

1. Revisa la primera escena y todos los finales en **Validación**. Las decisiones sin texto o destino válido impiden generar el archivo. Evita dejar escenas sin salida. Para volver a jugar hay un enlace desde cada final.
2. En las imágenes que aportan información, escribe una descripción breve en **Texto alternativo**. Las imágenes decorativas pueden dejarse sin descripción. Comprueba los permisos de descarga de imágenes externas o súbelas desde el dispositivo.
3. En la vista previa selecciona cubierta, portadilla, índice o cualquier escena. Sigue varios caminos y prueba el botón de ampliar letra. La vista es orientativa. Cada lector decide los saltos de página, puede sustituir las fuentes y permite ajustes propios.
4. Si tienes una cubierta terminada con texto, desactiva la superposición en **Portada**. Sin imagen de fondo se crea una cubierta tipográfica. Para KDP usa un original con título y autor, de preferencia de 1600 × 2560 píxeles. En el diálogo de Kindle puedes descargar el JPG para la ficha de venta. Revisa título y autor también en los metadatos de publicación.
5. Comprueba el EPUB con [EPUBCheck](https://www.w3.org/publishing/epubcheck/). En KDP prueba además [Kindle Previewer](https://www.amazon.com/KindlePreviewer) y el previsualizador de la tienda. Para otros lectores prueba el modelo o aplicación de destino.

## Personalizar la edición

Selecciona una de las cuatro plantillas y abre **Personalizar**. **Aplicar diseño** o descargar el EPUB guarda el estilo del libro en el proyecto. El archivo de copia `.literactiva` también lo conserva. Puedes compartir el diseño mediante **JSON** e **Importar plantilla**. Las plantillas de eBook son independientes de las plantillas web.

Prueba [Norte](norte-epub.json). Está pensada para presentar las decisiones en recuadros. Usa **Solo escenas** si los títulos del índice revelan la trama.

| Campo | Valores |
| --- | --- |
| version, name | Versión 1 y nombre de hasta 40 caracteres |
| heading, align | serif o sans-serif. left o center |
| paragraph | indent para sangría, space para separar párrafos |
| choices | rules para separadores, frame para recuadros, plain para lista sencilla |
| ornament | stars, line o none |
| titleSize | Entre 1,2 y 2,4 em |
| spacing | Entre 1,2 y 1,8. Kindle usa sus propios ajustes |
| index | numbers muestra los números de escena. titles añade los títulos |

Utiliza JSON de hasta 16 KB y punto decimal. No añadas otros campos.

## Referencias de Amazon

- [Formatos de manuscrito admitidos](https://kdp.amazon.com/es_ES/help/topic/G200634390)
- [Retirada de MOBI](https://kdp.amazon.com/es_ES/help/topic/GULSQMHU5MNH4EZM)
- [Navegación](https://kdp.amazon.com/es_ES/help/topic/GY3AD8C6C6GAG42N)
- [Cubierta interna y portada de venta](https://kdp.amazon.com/es_ES/help/topic/G6GTK3T3NUHKLEFX)
- [Texto ajustable](https://kdp.amazon.com/es_ES/help/topic/GH4DRT75GWWAGBTU)
