import sample from '../../docs/atlantico.json';
import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import { createDefaultProject, createDefaultPage } from '@/types/project';
import { exportToHTML, prepareWebBook, renderReader, webDownload } from '@/lib/exportHTML';
import { checkTheme, themes } from '@/lib/web/theme';
import { makeProjectFile, readProjectFile } from '@/lib/projectFile';

const image = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIW2P4//8/AwAI/AL+KDvO/AAAAABJRU5ErkJggg==';

function fixture() {
  const book = createDefaultProject('Isla & mar', 'Nora', 'Viaje', 'Aventura');
  book.cover.backgroundImage = image;
  book.credits = '<p>Créditos</p>';
  const last = createDefaultPage(2, 0, 0);
  last.isEnding = true;
  book.pages.push(last);
  const first = book.pages[0];
  first.content = '<h1>Inicio</h1><p style="text-align: center">¡Hola!</p><img src="' + image + '">';
  first.choices.push({ id: 'a', text: 'Sigue', targetPageId: last.id });
  first.image = { url: image, position: 'before-title' };
  return book;
}

describe('web reader', () => {
  it('creates one autonomous file with deduplicated media and working destinations', async () => {
    const html = await exportToHTML(fixture());
    const document = new DOMParser().parseFromString(html, 'text/html');
    expect(document.title).toBe('Isla & mar');
    expect(document.querySelectorAll('script[src], link, [src]')).toHaveLength(0);
    expect(JSON.parse(document.querySelector('#images').textContent)).toEqual([image]);
    expect(document.querySelectorAll('img[data-asset="0"]')).toHaveLength(3);
    expect(document.querySelectorAll('#scene-0 h1, #scene-0 h2')).toHaveLength(1);
    expect(document.querySelector('.choice').getAttribute('data-go')).toBe('scene-1');
    expect(document.querySelector('#scene-1 .end')).toBeTruthy();
    expect(document.querySelector<HTMLElement>('.prose p[style]').style.textAlign).toBe('center');
  });

  it('makes a ZIP with a root entry point, relative paths and original image bytes', async () => {
    const book = await prepareWebBook(fixture());
    const blob = await webDownload(book, themes[1], 'itch');
    const zip = await JSZip.loadAsync(blob);
    expect(Object.keys(zip.files)).toEqual(['index.html', 'images/img-1.png']);
    const html = await zip.file('index.html').async('text');
    expect(html).toContain('images/img-1.png');
    expect(html).not.toContain('data:image/');
    expect(await zip.file('images/img-1.png').async('base64')).toEqual(image.split(',')[1]);
  });

  it('escapes metadata and rebuilds editor text without active markup or external styles', async () => {
    const book = fixture();
    book.id = 'x" onclick="hello';
    book.title = '</title><script>bad()</script>';
    book.pages[0].content = '<p onclick="bad()" style="background:url(https://example.com)">Bien</p><script>bad()</script><iframe src="x"></iframe>';
    book.pages[0].choices[0].text = '<img src=x>';
    const html = await exportToHTML(book);
    const dom = new DOMParser().parseFromString(html, 'text/html');
    expect(dom.querySelectorAll('script')).toHaveLength(2);
    expect(dom.querySelector('iframe,[onclick],.choice img')).toBeNull();
    expect(html).not.toContain('example.com');
    expect(dom.title).toBe(book.title);
  });

  it('reports the affected scene when an image is unavailable', async () => {
    const book = fixture();
    book.pages[0].image.url = 'data:text/plain;base64,QQ==';
    await expect(prepareWebBook(book)).rejects.toThrow('escena 1');
    book.pages = [];
    await expect(prepareWebBook(book)).rejects.toThrow('al menos una escena');
  });

  it('keeps a custom theme in the project backup and uses it on export', async () => {
    const book = fixture();
    const custom = { ...themes[1], name: 'Mi isla', radius: 11 };
    book.settings.webTheme = custom;
    const restored = readProjectFile(await makeProjectFile(book));
    expect(restored.settings.webTheme).toEqual(custom);
    expect(await exportToHTML(restored)).toContain('--radius:11px');
  });

  it('checks imported designs and makes all built-in templates available in preview', async () => {
    const book = await prepareWebBook(fixture());
    for (const theme of [...themes, checkTheme(sample)]) {
      expect(renderReader(book, theme, 'html', 'scene')).toContain('data-preview="scene"');
    }
    for (const change of [{ text: themes[0].background }, { accent: 'red' }, { css: 'foo' }, { width: 9999 }, { version: 3 }]) {
      expect(() => checkTheme({ ...themes[0], ...change })).toThrow();
    }
  });
});

it('opens only the first scene in preview and keeps playtesting out of saved games', async () => {
  const { JSDOM } = await import('jsdom');
  const book = await prepareWebBook(fixture());
  const html = renderReader(book, themes[0], 'html', 'scene');
  const reader = new JSDOM(html, {
    url: 'https://reader.invalid/', runScripts: 'dangerously',
    beforeParse(window) { window.scrollTo = () => undefined; },
  });
  const doc = reader.window.document;
  expect(doc.querySelectorAll('main section:not([hidden])')).toHaveLength(1);
  expect(doc.getElementById('cover').hidden).toBe(true);
  expect(doc.getElementById('scene-0').hidden).toBe(false);
  doc.querySelector('.choice').click();
  expect(doc.getElementById('scene-1').hidden).toBe(false);
  expect(reader.window.localStorage.length).toBe(0);
  reader.window.close();
});
