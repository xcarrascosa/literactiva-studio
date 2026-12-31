import { cuaderno } from './cuaderno.mjs';
import { createServer as httpServer } from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { JSDOM } from 'jsdom';
import { createServer } from 'vite';

// Use the editor's actual demo and HTML exporter. Give the same scenes
// stable identifiers so a saved game survives a rebuild of the website.
export async function makeExample(out) {
  await mkdir(out, { recursive: true });
  const vite = await createServer({
    configFile: false,
    resolve: { alias: { '@': process.cwd() + '/src' } },
    server: { middlewareMode: true, hmr: {server: httpServer()}, watch: null },
    optimizeDeps: { noDiscovery: true, include: [] },
    mode: 'website',
  });
  const dom = new JSDOM();
  try {
    globalThis.document = dom.window.document;
    globalThis.Node = dom.window.Node;
    const { createDemoProject } = await vite.ssrLoadModule('/src/lib/demoProject.ts');
    const { exportToHTML } = await vite.ssrLoadModule('/src/lib/exportHTML.ts');
    const { edition } = await vite.ssrLoadModule('/src/lib/edition.ts');
    const { makeProjectFile } = await vite.ssrLoadModule('/src/lib/projectFile.ts');
    const { createDefaultProject, createDefaultPage } = await vite.ssrLoadModule('/src/types/project.ts');
    const faro = createDefaultProject('El último faro', 'Literactiva Studio', 'Una señal en plena noche.', 'Aventura');
    const start = faro.pages[0];
    faro.id = 'literactiva-faro-1';
    faro.settings.prefix = 'Sección';
    start.id = 'faro-1';
    start.title = 'La señal';
    start.hint = { label: 'Una pista', text: 'Una luz en lo alto puede verse desde el mar. ¿Quién más podría necesitarla?' };
    start.content = '<p>Hace diez años que nadie vive en el faro. Esta noche, desde tu barca, ves tres destellos. En el bolsillo llevas la llave de la torre y una caja de cerillas.</p>';
    for (const [title, text, choice, x] of [
      ['La torre', 'La puerta se abre. Tu hermana deja la lámpara en el suelo y corre a abrazarte.', 'Remar hasta la torre', 112],
      ['El regreso', 'Enciendes tres cerillas, una tras otra. Un barco vira a tiempo para esquivar las rocas. Desde la cubierta alguien te saluda.', 'Responder con tres destellos', 388],
    ]) {
      const ending = createDefaultPage(faro.pages.length + 1, x, 300);
      Object.assign(ending, {id:'faro-' + ending.number, title, content: '<p>' + text + '</p>', category:'ending', isEnding:true});
      start.choices.push({id:'rumbo-' + ending.number, text:choice + '. Ve a la sección {n}.', targetPageId:ending.id});
      faro.pages.push(ending);
    }
    async function exercise(project, route, filename, origin) {
      const tutorial = out + '/../manual/' + route;
      await mkdir(tutorial, {recursive:true});
      await writeFile(out + '/../manual/' + filename + '.literactiva', await makeProjectFile(project));
      const story = await exportToHTML(edition(project, 'html'));
      const back = '<a href="../#' + origin + '" style="display:inline-block;color:inherit;padding:1rem 5%;font:1rem system-ui">← Volver al manual</a>';
      await writeFile(tutorial + '/index.html', story.replace('<nav id="tools"', back + '<nav id="tools"'));
    }
    await exercise(faro, 'faro', 'El-ultimo-faro', 'primer-libro');
    await exercise(cuaderno(createDefaultProject, createDefaultPage), 'cuaderno', 'El-cuaderno-del-farero', 'mapa');

    const book = createDemoProject();
    book.id = 'literactiva-cueva-1';
    book.title = 'La Cueva del Destino';
    book.description = 'Una antorcha a punto de apagarse, dos caminos y una pregunta. ¿Conseguirás salir de la cueva?';
    const scenes = new Map(book.pages.map(page => [page.id, 'cueva-' + page.number]));
    for (const page of book.pages) {
      page.id = scenes.get(page.id);
      page.choices.forEach((choice, n) => {
        choice.id = page.id + '-' + n;
        choice.targetPageId = scenes.get(choice.targetPageId);
        if (!choice.targetPageId) throw Error('Destino desconocido en la aventura de ejemplo');
      });
    }
    const embed = async (path, type) =>
      'data:image/' + type + ';base64,' + (await readFile(path)).toString('base64');
    book.cover.backgroundImage = await embed('public/images/portada-demo.jpg', 'jpeg');
    book.pages[0].image.url = await embed('src/assets/demo-escena1.png', 'png');
    const html = await exportToHTML(edition(book, 'html'));
    const back = '<a href="../#ejemplo" style="display:inline-block;color:inherit;padding:1rem 5%;font:1rem system-ui">← Literactiva Studio</a>';
    await writeFile(out + '/index.html', html.replace('<nav id="tools"', back + '<nav id="tools"'));
    await writeFile(out + '/La-Cueva-del-Destino.literactiva', await makeProjectFile(book));
  } finally {
    await vite.close();
    dom.window.close();
  }
}
