# Compilar los instaladores

Ejecuta `npm ci` y `./desktop/package.sh` desde la raíz en Linux con Node 24 LTS (24.15 o posterior), Go 1.22 o posterior, NSIS 3 con las traducciones españolas y dpkg-deb. La carpeta generada desktop/release contiene los paquetes. La compilación ejecuta las pruebas del servidor estático. Para el resto del proyecto ejecuta `npm test`, `npm run lint` y `npx tsc -p tsconfig.app.json --noEmit`.

El lanzador incrusta la compilación de Vite en el ejecutable y solo sirve archivos estáticos desde 127.0.0.1 en el puerto fijo 46971. Se rechazan peticiones con otro Host o métodos de escritura. No hay un servidor de proyectos ni acceso HTTP al disco del escritor. El puerto y el perfil dedicado mantienen el origen de IndexedDB entre versiones. Cambiarlos sin migración haría que la biblioteca anterior dejara de ser visible. Solo se inicia una instancia a la vez.

El perfil se almacena en %LOCALAPPDATA%/LiteractivaStudio/Profile en Windows o en $XDG_CONFIG_HOME/LiteractivaStudio/Profile en Linux, normalmente ~/.config/LiteractivaStudio/Profile. La ventana se inicia en modo aplicación de Chromium. Cada ventana mantiene una conexión local con el lanzador. Al cerrar la última ventana hay tres segundos de margen para recargar. El lanzador admite que Edge transfiera la ventana a otro proceso. La opción de pruebas `--serve` inicia solamente el servidor estático. Usa un perfil de pruebas aislado para las comprobaciones.

Los instaladores locales no tienen firma de distribución. Antes de publicar una versión estable, firma el ejecutable y el instalador de Windows y prueba instalación, actualización, recuperación de la biblioteca y desinstalación en un equipo Windows real. Consulta las [instrucciones para el escritor](../docs/word-y-escritorio.md).

## Prueba independiente del editor

Después de ejecutar `npm ci`, usa `./desktop/trial.sh` para generar los ejecutables portátiles de Windows y Linux x64 en `desktop/release/trial`. Incluye Avisos.txt al distribuirlos. Estas compilaciones usan el perfil LiteractivaStudioTrial y el puerto local 46972. La biblioteca de la aplicación instalada se mantiene separada. Importa una copia del proyecto y evita elegir la misma carpeta de trabajo que en la aplicación habitual.
