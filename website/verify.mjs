import { JSDOM } from 'jsdom';
import { readFile, stat } from 'node:fs/promises';
import { strict as assert } from 'node:assert';

// Use a nested base to catch absolute paths that break on GitHub project pages.
const root = 'https://example.org/literactiva-studio/';
const output = 'dist-site/';
const pages = new Map();
for (const path of ['', 'manual/', 'editor/', 'ejemplo/']) {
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
for (const [path, count] of [['manual/El-ultimo-faro', 3], ['ejemplo/La-Cueva-del-Destino', 10]]) {
  const { project } = JSON.parse(await readFile(output + path + '.literactiva', 'utf8'));
  const ids = new Set(project.pages.map(page => page.id));
  assert.equal(ids.size, count);
  for (const page of project.pages) {
    for (const choice of page.choices) assert(ids.has(choice.targetPageId));
  }
}
console.log('Web verificada · 4 páginas y 2 proyectos');
