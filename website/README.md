# Web de Literactiva Studio

La portada, el manual y los ejemplos se generan como páginas estáticas. El editor utiliza su compilación web con rutas relativas. El proceso de escritorio sigue utilizando npm run build y conserva su dirección local.

## Preparar y probar

Con Node 24 LTS (24.15 o posterior), desde la raíz del repositorio ejecuta

```sh
npm ci
npm run build:site
npm run preview:site
```

Abre la dirección indicada por Vite. Hay que servir la carpeta dist-site por HTTP para usar los módulos JavaScript del editor. La compilación incluye fuentes locales Newsreader y DM Sans con sus licencias OFL. La ilustración de portada se generó para este sitio y las capturas proceden de la versión web del editor.

Cada ruta funciona tanto en la raíz de un dominio como bajo /literactiva-studio/. La versión del sitio y sus enlaces de descarga proceden de package.json. Antes de desplegar, el flujo comprueba que la publicación de GitHub ofrece ambos paquetes y SHA256SUMS.txt.

- La portada incluye las descargas, el recorrido del editor y los enlaces a la comunidad.
- En /manual/ se descargan los proyectos El último faro y El cuaderno del farero. Sus correspondientes ediciones jugables en /manual/faro/ y /manual/cuaderno/ utilizan los mismos manuscritos.
- En /ejemplo/ el exportador HTML genera La Cueva del Destino y el archivo editable a partir de la demo del editor.
- En /editor/ la biblioteca se almacena en IndexedDB, en el navegador de cada visitante. No hay servidor de manuscritos. Antes de cambiar el dominio, avisa de que se debe exportar una copia local.

Al cambiar la guía, actualiza también `website/assets/Literactiva-manual.pdf`. Imprime la versión web a tamaño A4, revisa los saltos y comprueba que los enlaces usan la dirección pública de GitHub Pages.

## Publicación manual

El flujo Web de Literactiva solo publica desde main cuando el repositorio es público. Un envío de código no activa el despliegue. Antes de publicarlo, revisa los derechos de distribución de las imágenes de ejemplo y comprueba que las descargas de la beta estén disponibles para visitantes sin sesión.

1. En Settings → Pages del repositorio público, selecciona GitHub Actions como origen.
2. En Actions → Web de Literactiva → Run workflow, selecciona main. El flujo prueba y compila el sitio, y publica únicamente dist-site.
3. Comprueba las páginas, el editor y las descargas en la dirección que indique Pages. Antes de difundirla, conviene configurar el dominio definitivo para evitar bibliotecas separadas.
4. Verifica la propiedad de literactiva.com en GitHub con el TXT que indique la cuenta. Configura el dominio en Settings → Pages y sigue la [guía de dominios de GitHub Pages](https://docs.github.com/es/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site). En Webempresa sustituye la antigua redirección y ajusta solo los registros web de literactiva.com y www. Conserva los servicios de correo y los registros de la web personal.
5. Cuando esté emitido el certificado, activa HTTPS y comprueba ambas variantes. Para una visita de prueba, importa los tres proyectos descargables y exporta una copia desde el editor.
