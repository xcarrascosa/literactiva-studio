import { describe, expect, it } from 'vitest';
import JSZip from 'jszip';
import { createDefaultPage, createDefaultProject } from '@/types/project';
import { exportToEPub } from '@/lib/exportEPub';
import { chapters, checkStory, xhtmlFragment, type Manuscript } from '@/lib/epub/content';
import { ebookTheme, editions, stylesheet } from '@/lib/epub/theme';
import { makeProjectFile, readProjectFile } from '@/lib/projectFile';

function fixture(): Manuscript {
  const project = createDefaultProject('Viaje & regreso', 'Mar <Río>', 'Un bosque', 'Aventura');
  const end = createDefaultPage(99, 100, 100);
  end.title = 'El tesoro';
  end.isEnding = true;
  project.pages[0].choices = [{ id: 'a', text: 'Pasar <ahora>', targetPageId: end.id }];
  project.pages.push(end);
  return {
    project, cover: { data: 'data:image/jpeg;base64,/9j/2Q==', width: 600, height: 900 }, images: [],
    credits: '<p>Créditos</p>', scenes: project.pages.map(page => ({
      page, image: '', content: xhtmlFragment('<p>El árbol &amp; el río&nbsp;azul.<br>Fin</p>', []),
    })),
  };
}

const parse = (text: string) => new DOMParser().parseFromString(text, 'application/xml');

describe('EPUB and KDP', () => {
  it.each(['epub2', 'epub3', 'kdp'] as const)('builds a self-contained %s package with ordered navigation', async profile => {
    const blob = await exportToEPub(fixture(), editions[0], profile);
    const zip = await JSZip.loadAsync(blob);
    const read = (file: string) => zip.file('OEBPS/' + file).async('string');
    expect(Object.keys(zip.files)[0]).toBe('mimetype');
    expect(await zip.file('mimetype').async('string')).toBe('application/epub+zip');
    for (const file of Object.keys(zip.files).filter(f => /\.(xml|opf|ncx|xhtml)$/.test(f))) {
      const doc = parse(await zip.file(file).async('string'));
      expect(doc.querySelector('parsererror'), file).toBeNull();
      for (const node of doc.querySelectorAll('[href], [src]')) {
        const path = node.getAttribute('href') || node.getAttribute('src');
        expect(zip.file('OEBPS/' + path), file + ': ' + path).toBeTruthy();
      }
    }
    const opf = parse(await read('content.opf'));
    expect(opf.documentElement.getAttribute('version')).toBe(profile === 'epub2' ? '2.0' : '3.0');
    expect(!!zip.file('OEBPS/nav.xhtml')).toBe(profile !== 'epub2');
    expect(!!zip.file('OEBPS/cover.xhtml')).toBe(profile !== 'kdp');
    expect(await read('toc.ncx')).not.toContain('El tesoro');
    expect(await read('contents.xhtml')).toContain('Escena 99');
    expect(await read('scene-1.xhtml')).toContain('href="scene-2.xhtml"');
    expect(await read('scene-2.xhtml')).toContain('href="scene-1.xhtml"');
    expect(await read('scene-1.xhtml')).toContain('Pasar &lt;ahora&gt;');
    const order = Array.from(opf.querySelectorAll('itemref'), item => item.getAttribute('idref'));
    expect(order.indexOf('contents')).toBeLessThan(order.indexOf('scene-1'));
  });

  it('respects Kindle line spacing and template preferences', () => {
    for (const t of editions) {
      expect(stylesheet(t, 'kdp')).not.toContain('line-height');
      expect(stylesheet(t, 'epub3')).toContain('line-height: ' + t.spacing);
    }
    expect(chapters(fixture(), editions[3], 'kdp').toc).toContain('El tesoro');
  });

  it('rejects broken choices and empty stories', () => {
    const { project } = fixture();
    project.pages.pop();
    expect(() => checkStory(project)).toThrow('#1');
    project.pages.pop();
    expect(() => checkStory(project)).toThrow('escena');
  });

  it('rewrites embedded images and old formatting to portable XHTML', () => {
    const value = xhtmlFragment('<img data-asset="0" alt="Luz &amp; sombra"><p><u>Hola</u><s>adiós</s></p>',
      [{ data: '', path: 'images/img-1.png' }]);
    expect(parse(value).querySelector('parsererror')).toBeNull();
    expect(value).toContain('src="images/img-1.png"');
    expect(value).not.toContain('data-asset');
    expect(value).toContain('class="strike"');
  });

  it('validates and saves a custom ebook theme and alt text independently of web themes', async () => {
    const { project } = fixture();
    const custom = ebookTheme.parse({ ...editions[1], name: 'Mi edición', titleSize: 1.8 });
    project.settings.ebookTheme = custom;
    project.pages[0].image = { alt: 'Fuente', url: 'data:image/png;base64,AAAA', position: 'before-title' };
    const restored = readProjectFile(await makeProjectFile(project));
    expect(restored.settings.ebookTheme).toEqual(custom);
    expect(restored.pages[0].image.alt).toBe('Fuente');
    expect(() => ebookTheme.parse({ ...custom, heading: 'url(foo)' })).toThrow();
  });
});

it('links optional hints to their exact source and keeps the intro out of numbering', () => {
  const book = fixture();
  const { page } = book.scenes[0];
  Object.assign(page, { unnumbered:true, title:'Reglas', hint:{ label:'Pista', text:'A & B' } });
  const { spine } = chapters(book, editions[0], 'epub3');
  const first = spine.find(c => c.id === 'scene-1');
  expect(first.label).toBe('Reglas');
  expect(first.body).not.toContain('Escena 1');
  expect(first.body).toContain('epub:type="noteref" href="hints.xhtml#hint-1"');
  const hints = spine.find(c => c.id === 'hints');
  expect(hints.body).toContain('A &amp; B');
  expect(hints.body).toContain('href="scene-1.xhtml#call"');
});
