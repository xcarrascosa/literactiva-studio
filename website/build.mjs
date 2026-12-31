import { readFile, mkdir, writeFile, cp } from 'node:fs/promises';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import * as icons from 'lucide-react';
import { makeExample } from './example.mjs';

const out = 'dist-site';
const repo = 'https://github.com/xcarrascosa/literactiva-studio';
const {version: release} = JSON.parse(await readFile('package.json', 'utf8'));
const source = path => readFile('website/' + path, 'utf8');
const layout = await source('layout.html');
async function page(path, body, title, description) {
  const html = layout
    .replace('{{title}}', title)
    .replaceAll('{{description}}', description)
    .replace('{{body}}', await source(body))
    .replaceAll('{{root}}', path ? '../' : './')
    .replaceAll('{{repo}}', repo)
    .replaceAll('{{version}}', release)
    .replace(/{{icon:(\w+)}}/g, (_, name) => {
      if (!icons[name]) throw Error('Icono desconocido '+name);
      return renderToStaticMarkup(createElement(icons[name], { size: 20, strokeWidth: 1.65, 'aria-hidden': true }));
    });
  await mkdir(out + '/' + path, {recursive:true});
  await writeFile(out + '/' + path + 'index.html', html);
}

await cp('website/assets', out+'/assets', {recursive:true});
await writeFile(out+'/.nojekyll', '');
await page('', 'inicio.html', 'Literactiva Studio · Editor de librojuegos',
  'Escribe y publica librojuegos en español. Conecta escenas en un mapa, juega tus historias y expórtalas a HTML, EPUB, PDF y Word.');
await page('manual/', 'manual.html', 'Manual de Literactiva Studio · Cómo escribir un librojuego',
  'Juega al tutorial y abre el proyecto. Aprende a conectar escenas, añadir pistas, barajar la numeración y publicar tu librojuego en HTML, EPUB, PDF y Word.');
await makeExample(out+'/ejemplo');
