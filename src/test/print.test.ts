import { describe, expect, it } from 'vitest';
import { createDefaultPage, createDefaultProject } from '@/types/project';
import type { Manuscript } from '@/lib/epub/content';
import { layout } from '@/lib/print/layout';
import { defaults, editions, kdpLimits, margins, mm, printInk, settings, trim } from '@/lib/print/settings';
import { blocks, wrap, type Measure } from '@/lib/print/text';
import { makeProjectFile, readProjectFile } from '@/lib/projectFile';

const measure: Measure = (text, _face, pt) => [...text].length * pt * 0.53;

function adventure(n = 10): Manuscript {
  const project = createDefaultProject('Viaje', 'Ana', 'Un viaje', 'Aventura');
  project.pages = Array.from({ length: n }, (_, i) => createDefaultPage(10 + i, 0, 0));
  const scenes = project.pages.map((page, i) => {
    page.isEnding = i + 1 === n;
    if (!page.isEnding) page.choices = [{ id: 'a', text: 'Avanzar', targetPageId: project.pages[i + 1].id }];
    return { page, content: '<p>Se abre una puerta.</p>', image: '' };
  });
  return { project, scenes, cover: { data: '', width: 600, height: 900 }, images: [], credits: '<p>Edición de prueba</p>' };
}

describe('PDF editorial', () => {
  it('uses KDP trim, limits, gutters and paper thickness in points', () => {
    expect(trim(defaults).width).toBeCloseTo(432);
    expect(trim(defaults).height).toBeCloseTo(648);
    expect([150,151,300,301,500,501,700,701].map(n => kdpLimits('white', n).gutter))
      .toEqual([27,36,36,45,45,54,54,63]);
    expect(kdpLimits('standard', 72)).toMatchObject({ minimum: 72, maximum: 600 });
    expect(kdpLimits('cream', 776).maximum).toBe(776);
    expect(kdpLimits('white', 24).spine).toBeCloseTo(24 * 72 * 0.002252);
    expect(kdpLimits('premium', 96).spine).toBeCloseTo(96 * 72 * 0.002347);
    expect(printInk(defaults)).toBe('gray');
    expect(printInk({ ...defaults, paper: 'standard' })).toBe('rgb');
    expect(printInk({ ...defaults, mode: 'press', ink: 'cmyk' })).toBe('cmyk');
  });

  it('resolves destinations after pagination and adds writable pages only by request', () => {
    const book = adventure();
    const proof = layout(book, defaults, measure, new Map());
    expect(proof.sheets).toHaveLength(14);
    expect(proof.warnings.join(' ')).toContain('24');
    const result = layout(book, { ...defaults, journal: true }, measure, new Map());
    expect(result.sheets).toHaveLength(24);
    expect(result.warnings).toEqual([]);
    expect(result.destinations.get(book.scenes[1].page.id)).toBe(5);
    expect(result.sheets[2].items).toContainEqual(expect.objectContaining({ text: 'p. 5' }));
    expect(result.sheets[21].label).toContain('Cuaderno');
    expect(result.sheets[22].items).toContainEqual(expect.objectContaining({ text: 'p. 21' }));
    expect(result.sheets.every(sheet => sheet.items.every(item => item.kind !== 'link'))).toBe(true);
  });

  it('includes a cover and links matching the printed references in digital mode', () => {
    const result = layout(adventure(3), { ...defaults, mode: 'digital' }, measure, new Map());
    expect(result.sheets[0].label).toBe('Cubierta');
    const links = result.sheets.flatMap(s => s.items.filter(i => i.kind === 'link'));
    const references = result.sheets.flatMap(s => s.items.filter(i => i.kind === 'text' && i.target));
    expect(links).toHaveLength(7);
    expect(links.map(i => 'p. ' + result.destinations.get(i.target))).toEqual(references.map(i => i.kind === 'text' && i.text));
  });

  it('reflows a long book when the required gutter grows', () => {
    const options = { ...defaults, format: 'pocket' as const };
    const result = layout(adventure(510), options, measure, new Map());
    expect(result.inner).toBe(margins(options, result.sheets.length).inner);
    expect(result.inner).toBeGreaterThan(margins(options, 0).inner);
    expect(result.sheets.length % 2).toBe(0);
  });

  it.each(editions)('keeps multiline scenes inside a small trim with $name', theme => {
    const book = adventure(2);
    book.scenes[0].content = '<p>' + 'El dragón cruzó el bosque cerca del río azul. '.repeat(60) + 'Cierre</p>';
    const options = { ...defaults, mode: 'press' as const, format: 'custom' as const, width: 110, height: 170, binding: 35,
      spine: 5, bleed: 3, theme: { ...theme, size: 14, leading: 1.7 } };
    const result = layout(book, options, measure, new Map());
    expect(result.spine).toBeCloseTo(5 * mm);
    expect(result.inner).toBeCloseTo(35 * mm);
    expect(result.destinations.get(book.scenes[1].page.id)).toBeGreaterThan(7);
    const items = result.sheets.flatMap(s => s.items);
    expect(items.filter(i => i.kind === 'text' && i.text === 'Cierre')).toHaveLength(1);
    expect(items.every(i => i.x >= 0 && i.y > 0 && i.y < result.height &&
      (i.kind !== 'text' || i.x + measure(i.text, i.face, i.size) <= result.width))).toBe(true);
  });

  it('keeps styles and splits long strings without losing characters', () => {
    const [paragraph] = blocks('<p>¡Hola <em><strong>mundo</strong></em>!</p>');
    expect(paragraph.spans[1].face).toBe('boldItalic');
    const token = 'árbol'.repeat(80);
    const rows = wrap([{ text: token, face: 'normal' }], 11, measure, 82);
    expect(rows.every(r => r.width <= 82)).toBe(true);
    expect(rows.flatMap(r => r.fragments.map(f => f.text)).join('')).toBe(token);
  });

  it('round-trips print settings and rejects malformed templates', async () => {
    const { project } = adventure(2);
    project.settings.print = { ...defaults, journal: true, theme: editions[1] };
    expect(readProjectFile(await makeProjectFile(project)).settings.print).toEqual(project.settings.print);
    expect(settings.safeParse({ ...defaults, theme: { ...editions[1], size: 0 } }).success).toBe(false);
  });
});

it('prints inline scene numbers and makes the number clickable only in digital PDFs', () => {
  const book = adventure(2);
  book.scenes[0].content = '<p>Ve al <a href="scene-2.xhtml">11</a>.</p>';
  book.scenes[0].page.choices = [];
  for (const mode of ['press','digital'] as const) {
    const result = layout(book, {...defaults,mode}, measure, new Map());
    const items = result.sheets[result.destinations.get(book.scenes[0].page.id)-1].items;
    expect(items.some(i => i.kind === 'text' && i.text === '11')).toBe(true);
    expect(items.some(i => i.kind === 'link' && i.target === book.scenes[1].page.id)).toBe(mode === 'digital');
    expect(result.warnings.join(' ')).not.toContain('No tiene decisiones');
  }
});

it('returns from a digital hint to the page with the decisions, even across a page break', () => {
  const book = adventure(2);
  const scene = book.scenes[0];
  scene.page.id = 'hint-0';
  scene.page.hint = { label:'Ayuda', text:'Observa el cielo.' };
  scene.content = '<p>La noche cae.</p>'.repeat(48);
  const {sheets, destinations} = layout(book, {...defaults, mode:'digital'}, measure, new Map());
  const links = sheets.flatMap((s, i) => s.items.flatMap(item => item.kind === 'link' ?
    [{from:i+1,to:destinations.get(item.target)}] : []));
  const decision = links.find(l => l.to === destinations.get(book.scenes[1].page.id));
  const hints = sheets.findIndex(s => s.label === 'Pistas') + 1;
  expect(decision.from).toBeGreaterThan(destinations.get('hint-0'));
  expect(links).toContainEqual({from:decision.from, to:hints});
  expect(links).toContainEqual({from:hints, to:decision.from});
});
