# Literactiva Studio

**Escribe un librojuego y deja que cada lector elija su camino.** Literactiva Studio reúne el manuscrito y el mapa de decisiones en una misma ventana. Puedes escribir una escena, conectarla con otras y recorrer la historia como lector sin salir del editor.

[Web oficial](https://xcarrascosa.github.io/literactiva-studio/) · [Probar el editor](https://xcarrascosa.github.io/literactiva-studio/editor/) · [Descargar la beta 0.9.0](https://github.com/xcarrascosa/literactiva-studio/releases/tag/v0.9.0) · [Manual](https://xcarrascosa.github.io/literactiva-studio/manual/) · [Manual en PDF](https://xcarrascosa.github.io/literactiva-studio/assets/Literactiva-manual.pdf) · [Comunicar un problema](https://github.com/xcarrascosa/literactiva-studio/issues)

Puedes [jugar a La Cueva del Destino](https://xcarrascosa.github.io/literactiva-studio/ejemplo/) y [descargar el proyecto editable](https://xcarrascosa.github.io/literactiva-studio/ejemplo/La-Cueva-del-Destino.literactiva) para explorar cómo se conectan sus diez escenas. El editor online guarda tus libros en el navegador. Exporta una copia con imágenes para conservarla en tu equipo.

## Herramientas para escribir

- **Escritura y mapa.** Filtra por zona, rama o estado de revisión. Deja notas privadas en cada escena y busca el destino de un salto desde el propio párrafo con `@`.
- **Numeración.** Fija secciones, baraja las demás y revisa los cambios antes de aplicarlos. En una decisión, escribe «Ve a la sección {n}» para mostrar siempre el número del destino.
- **Prólogos y pistas.** Reserva páginas sin numerar para reglas e introducciones. Añade un icono a las opciones y una pista que el lector pueda consultar en la web, EPUB o PDF.
- **Manual práctico.** [Juega a El último faro](https://xcarrascosa.github.io/literactiva-studio/manual/faro/), [descarga el proyecto](https://xcarrascosa.github.io/literactiva-studio/manual/El-ultimo-faro.literactiva) o [sigue el tutorial paso a paso](https://xcarrascosa.github.io/literactiva-studio/manual/#primer-libro).

## Instalar

Consulta la [guía de instalación y uso](docs/beta-0.9.md) para empezar con la aplicación de escritorio.

| Sistema | Descarga | Requisitos |
| --- | --- | --- |
| Windows de 64 bits | [Instalador .exe](https://github.com/xcarrascosa/literactiva-studio/releases/download/v0.9.0/Literactiva-Studio-0.9.0-Windows-x64.exe) | Microsoft Edge o Google Chrome |
| Linux de 64 bits, Debian y compatibles | [Paquete .deb](https://github.com/xcarrascosa/literactiva-studio/releases/download/v0.9.0/Literactiva-Studio-0.9.0-Linux-amd64.deb) | Chromium, Chrome o Edge instalado de forma nativa |

En **Windows**, ejecuta el instalador y abre Literactiva Studio desde el escritorio o el menú Inicio. En **Linux**, abre el paquete con el instalador de software de tu distribución. El programa utiliza el navegador del equipo para mostrar su propia ventana. Puedes trabajar sin conexión con las imágenes incorporadas al proyecto.

> Esta versión está en pruebas. El instalador de Windows aún no tiene firma digital. Descarga los archivos desde la [página de la versión](https://github.com/xcarrascosa/literactiva-studio/releases/tag/v0.9.0) y, si lo deseas, comprueba sus [sumas SHA-256](https://github.com/xcarrascosa/literactiva-studio/releases/download/v0.9.0/SHA256SUMS.txt). El botón **Code → Download ZIP** descarga el código fuente.

Para trasladar una historia del navegador a la aplicación, usa **Exportar → Proyecto con imágenes** y abre la copia con **Importar** en la biblioteca de destino.

## Tu primera aventura

En el [segundo ejercicio del manual](https://xcarrascosa.github.io/literactiva-studio/manual/#mapa) puedes jugar a *El cuaderno del farero* y descargar el manuscrito para seguir dos caminos que se encuentran en una misma escena.

En **Mi biblioteca**, pulsa **Cargar plantilla de ejemplo**. Tendrás tu propia copia de *La Cueva del Destino*, un librojuego de diez escenas con varios finales.

![Mapa de La Cueva del Destino con la escena El despertar abierta en el editor](docs/mapa.png)

1. **Explora el mapa.** Selecciona una escena y arrastra el separador para darle más espacio al texto. Los puntos rellenos son salidas y los huecos, entradas.
2. **Cambia la historia.** Añade una escena y conecta una salida con su entrada. Escribe la decisión que verá el lector e inserta una ilustración desde la galería.
3. **Juega tu recorrido.** En **Vista previa**, sigue la nueva ruta. Abre **Validación** para localizar decisiones sin destino, escenas inaccesibles y bucles sin salida.
4. **Guarda el libro.** Pulsa **Guardar** y elige dónde crear la carpeta del proyecto. Para empezar otro libro, vuelve a la biblioteca y pulsa **Nuevo Proyecto**.

## Dónde están tus libros

Cada proyecto tiene su propio archivo **.literactiva** con el texto, las decisiones, el mapa, las imágenes y los ajustes de edición. La carpeta incluye también las ilustraciones y portadas por separado. Mientras tenga permiso de escritura, Literactiva mantendrá al día el archivo al editar.

| Quiero… | Acción |
| --- | --- |
| Retomar un libro | Ábrelo por su título en la biblioteca o usa **Abrir carpeta…**. |
| Seguir trabajando en otra ubicación | **Guardar como…** cambia la carpeta activa y conserva la anterior. |
| Hacer una copia o cambiar de ordenador | **Exportar → Proyecto con imágenes** y después **Importar** en el equipo de destino. |
| Recuperar un borrador | Abre **Historial** en el equipo donde escribiste. |
| Partir de un manuscrito de Word | **Importar** crea un libro independiente. Usa el estilo **Título 1** para separar las escenas. |

La biblioteca y el historial se guardan en el dispositivo. Conserva copias fuera del equipo. Las bibliotecas de la aplicación de escritorio y de la versión web son independientes.

## Publicar una misma historia en varios formatos

| Destino | Qué obtienes |
| --- | --- |
| [Web e itch.io](docs/exportacion-web.md) | Un HTML autónomo o un ZIP listo para subir a itch.io. |
| [EPUB y Kindle](docs/exportacion-epub.md) | Un libro electrónico con decisiones enlazadas y perfiles para distintos lectores y Amazon KDP. |
| [PDF de lectura o impresión](docs/exportacion-pdf.md) | Maquetación, índice y referencias de página para lectura, imprenta o KDP. |
| [Word](docs/word-y-escritorio.md) | Un .docx editable con estilos, ilustraciones y enlaces entre escenas. |

En **Portada** puedes personalizar la cubierta de cada edición. En **Exportar → Numeración de escenas**, prueba «Opción» o deja el campo vacío para mostrar solo el número.

## Desarrollo

El código integrado vive en la rama `main`. La etiqueta `v0.9.0` identifica esta beta. Para ejecutar el editor web desde la raíz del repositorio usa Node.js 24 LTS (24.15 o posterior) y npm.

```sh
npm ci
npm run dev
```

Abre la dirección que indique Vite en la terminal. Para verificar los cambios y generar la compilación web ejecuta lo siguiente.

```sh
npm test
npm run lint
npx tsc -p tsconfig.app.json --noEmit
npm run build
```

La [guía de escritorio](desktop/README.md) explica cómo compilar los instaladores de Windows y Linux. Si detectas un problema, incluye la versión, el sistema operativo, los pasos para reproducirlo y lo que esperabas ver. Evita adjuntar manuscritos privados.

## Comunidad y licencia

Puedes proponer mejoras en [Issues](https://github.com/xcarrascosa/literactiva-studio/issues) o enviar una solicitud de cambios. Describe qué problema resuelve tu propuesta y cómo podemos probarla. Para cambios de interfaz, una captura con un proyecto de ejemplo resulta especialmente útil.

El código propio y la documentación de Literactiva Studio se distribuyen bajo la [licencia MIT](LICENSE). Puedes utilizarlos, modificarlos y redistribuirlos, incluso comercialmente, conservando el aviso de autoría y la licencia en las copias o partes sustanciales.

La portada y la ilustración de *La Cueva del Destino* se distribuyen con autorización como parte de la aventura de ejemplo.

Las dependencias, las [fuentes](public/fonts/print/LICENSE.txt) y los recursos de terceros conservan sus respectivas licencias. La licencia del editor no obliga a publicar bajo MIT los textos ni las ilustraciones que crees con él.

## Web oficial

La portada, el manual, las aventuras de ejemplo y el editor online se preparan con `npm run build:site`. Consulta la [guía de la web y de GitHub Pages](website/README.md).
