# Publicar un librojuego en la web

Revisa las conexiones en **Validación**. Abre **Exportar** y elige una salida.

- **HTML autónomo** genera un archivo que contiene el texto, el lector y todas las imágenes. Abre la descarga en un navegador o súbela a un alojamiento que admita HTML y JavaScript. No requiere instalar Literactiva Studio.
- **itch.io** crea un ZIP con `index.html` en la raíz y los recursos gráficos en `images/`. En itch.io crea un proyecto de tipo HTML, sube el ZIP sin descomprimir y marca que se puede ejecutar en el navegador. Activa la compatibilidad con móviles. Prueba el borrador en vertical y horizontal antes de publicarlo.

Las imágenes enlazadas deben estar disponibles al exportar y permitir su descarga desde el editor. Si una falla, guarda la imagen en tu dispositivo y súbela al proyecto. El lector funciona sin fuentes o servicios externos. Los enlaces a otras páginas requieren conexión.

## Diseñar una plantilla

Puedes empezar con [Atlántico](atlantico.json) o descargar cualquier diseño desde el botón **JSON**. Abre **Personalizar** para cambiar los valores o edita el archivo en un editor de texto. Usa **Importar plantilla** dentro de la ventana de exportación. La opción **Importar** de la biblioteca abre libros completos.

| Campo | Valores |
| --- | --- |
| version | 1 |
| name | Nombre de 1 a 40 caracteres |
| background, text, accent | Colores hexadecimales de seis cifras con #. El texto y el acento deben tener un contraste mínimo de 4,5 a 1 con el fondo. |
| font | serif, sans o mono |
| width | Ancho máximo del texto de 480 a 850 píxeles. En pantallas estrechas se ajusta al espacio disponible. |
| radius | Radio de las esquinas de 0 a 28 píxeles |
| choices | outline, solid o lines |
| ornament | star, leaf, diamond o none |

El archivo debe ser JSON de hasta 16 KB con todos los campos de la tabla. El lector mantiene la estructura de navegación y no admite HTML, CSS ni JavaScript personalizados. **Aplicar diseño** o descargar el libro guarda la plantilla en el proyecto y en las copias posteriores de formato `.literactiva`.

## Jugar

Elige una decisión pulsando el botón o una tecla del 1 al 9. Ajusta la letra con A− y A+. La partida se guarda al entrar en una escena. Pulsa **Portada** para continuar, reiniciar o consultar los créditos. La vista previa del exportador es independiente.

El guardado pertenece al libro, al navegador y al origen web. No se sincroniza entre dispositivos ni alojamientos. Algunos navegadores restringen el almacenamiento en páginas incrustadas, privadas o abiertas desde disco. Si no está disponible, se muestra un aviso y la partida se conserva en memoria hasta recargar o cerrar.
