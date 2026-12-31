import { JSDOM } from 'jsdom';
import { readFile, stat } from 'node:fs/promises';
import { strict as assert } from 'node:assert';

// Use a nested base to catch absolute paths that break on GitHub project pages.
const root = 'https://example.org/literactiva-studio/';
const output = 'dist-site/';
const pages = new Map();
for (const path of ['', 'manual/', 'manual/faro/', 'manual/cuaderno/', 'editor/', 'ejemplo/']) {
  const html = await readFile(output + path + 'index.html', 'utf8');
  assert(!html.includes('{{root}}') && !html.includes('{{icon:'), 'Unresolved placeholder');
  pages.set(root + path, new JSDOM(html, {url: root + path}).window.document);
}
for (const [url, document] of pages) {
  for (const element of document.querySelectorAll('[href], [src], [data-view]')) {
    const link = element.dataset.view ? 'assets/' + element.dataset.view + '.webp' :
      element.getAttribute('href') ?? element.getAttribute('src');
    const target = new URL(link, url);
    if (target.origin === 'https://github.com') continue;
    assert(target.href.startsWith(root), 'URL outside site ' + link);
    const anchor = target.hash.slice(1);
    target.hash = '';
    if (anchor) assert(pages.get(target.href)?.getElementById(anchor), 'Missing anchor ' + link);
    const info = await stat(output + target.href.slice(root.length));
    assert(info.isDirectory() || info.size > 0);
  }
}
for (const [path, count] of [['manual/El-ultimo-faro', 3], ['manual/El-cuaderno-del-farero', 8], ['ejemplo/La-Cueva-del-Destino', 10]]) {
  const { project } = JSON.parse(await readFile(output + path + '.literactiva', 'utf8'));
  const ids = new Set(project.pages.map(page => page.id));
  assert.equal(ids.size, count);
  for (const page of project.pages) {
    for (const choice of page.choices) assert(ids.has(choice.targetPageId));
  }
}
const tutorial = pages.get(root + 'manual/faro/');
assert(tutorial.querySelector('details.hint'));
assert.deepEqual([...tutorial.querySelectorAll('.choice')].map(button => button.dataset.go), ['scene-1', 'scene-2']);
assert(!tutorial.body.textContent.includes('{n}'));
const exercise = pages.get(root + 'manual/cuaderno/');
assert.equal(exercise.querySelectorAll('[data-scene]').length, 8);
assert.equal(exercise.querySelectorAll('[data-scene] > .label').length, 6);
assert.equal(exercise.querySelectorAll('[data-go="scene-5"]').length, 2);
assert(exercise.querySelector('#scene-4 a[data-go="scene-5"]'));
assert(exercise.querySelector('#scene-5 details.hint'));
assert(!exercise.body.textContent.includes('{n}'));
assert(!exercise.body.textContent.includes('Saltas del bote'));
const guide = pages.get(root + 'manual/');
for (const section of guide.querySelectorAll('.guide section')) {
  assert(guide.querySelector('aside a[href="#' + section.id + '"]'), 'Falta en el índice ' + section.id);
}
console.log('Web verificada · 6 páginas y 3 proyectos');
