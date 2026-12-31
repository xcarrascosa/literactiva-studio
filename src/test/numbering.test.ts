import { writtenReferences } from '@/lib/writtenReferences';
import { describe, it, expect } from 'vitest';
import { createDefaultPage, createDefaultProject } from '@/types/project';
import { distribute, numberingError, renumber, setOpening } from '@/lib/numbering';
import { edition } from '@/lib/edition';
import { makeProjectFile, readProjectFile } from '@/lib/projectFile';
import { references, refreshReferences, sceneIndex } from '@/lib/sceneReferences';
import { validateProject, routes } from '@/lib/validation';
import { prepareWebBook } from '@/lib/exportHTML';
import { previewText, renderText, WebAssets } from '@/lib/web/assets';
import { xhtmlFragment } from '@/lib/epub/content';

function adventure() {
  const book = createDefaultProject('La llave', 'Ana', '', 'Aventura');
  book.pages.push(createDefaultPage(2, 20, 40), createDefaultPage(3, 10, 40), createDefaultPage(9, 60, 40));
  const [a,b,c,d] = book.pages;
  d.pinned = true;
  b.title = 'Escena 2';
  b.titleEdited = true;
  b.reviewed = true;
  b.zone = 'Bosque';
  b.notes = 'Nota privada de prueba';
  a.content = '<p>En 1947, ve al <span data-scene-ref="' + b.id + '">2</span>.</p>';
  b.choices = [{id:'a', text:'Escena 3', targetPageId:c.id, automaticLabel:true}];
  c.choices = [{id:'b', text:'Camina 3 días', targetPageId:d.id}];
  d.isEnding = true;
  return book;
}

describe('Numeración y referencias', () => {
  it('moves complete scenes, preserves pins, authored text and stable targets, without changing the original', () => {
    const book = adventure();
    const [a,b,c,d] = book.pages;
    const updated = renumber(book, distribute(book.pages, true, () => 0));
    expect(updated.pages.map(p => p.id)).toEqual([a.id, c.id, b.id, d.id]);
    expect(updated.pages.map(p => p.number)).toEqual([1, 2, 3, 9]);
    expect(updated.pages.map(p => p.title)).toEqual(['Inicio', 'Escena 2', 'Escena 2', 'Escena 9']);
    expect(updated.pages[0].content).toContain('>3</span>');
    expect(updated.pages[0].content).toContain('1947');
    expect(updated.pages[2].choices[0]).toMatchObject({text:'Escena 2',targetPageId:c.id});
    expect(updated.pages[1].choices[0].text).toBe('Camina 3 días');
    expect(book.pages[0].content).toContain('>2</span>');
    expect(updated.pages[2].position).toEqual(b.position);
    expect(edition(updated,'pdf').pages[2].title).toBe('Escena 2');
    expect(edition(updated,'pdf').pages[1].title).toBe('');
  });

  it('selects a new opening and refuses repeated, negative or fractional numbers', () => {
    const book = adventure();
    const plan = setOpening(book.pages, book.pages[1].id);
    expect(renumber(book, plan).pages[0]).toMatchObject({ id: book.pages[1].id, number: 1 });
    expect(setOpening(plan, book.pages[3].id)).toBe(plan);
    for (const n of [1, -3, 0, 3.2, NaN]) expect(numberingError([plan[0], { ...plan[1], number:n }])).toBeTruthy();
    expect(() => renumber(book, plan.slice(1))).toThrow();
  });

  it('saves editorial information in the project only', async () => {
    const book = adventure();
    const copy = readProjectFile(await makeProjectFile(book));
    expect(copy.pages[1]).toMatchObject({reviewed:true, zone:'Bosque', notes:book.pages[1].notes});
    expect(copy.pages[3].pinned).toBe(true);
    for (const format of ['html','itch','word','epub','kdp','pdf'] as const) {
      expect(JSON.stringify(edition(copy,format))).not.toContain('Nota privada de prueba');
    }
  });

  it('includes inline-only routes and flags broken links without redirecting to a reused number', async () => {
    const book = adventure();
    expect(routes(book.pages).reachable.size).toBe(4);
    expect(validateProject(book).filter(i => i.type === 'error')).toEqual([]);
    const lost = book.pages[1].id;
    book.pages.splice(1,1);
    book.pages[1].number = 2;
    book.pages = refreshReferences(book.pages);
    expect(references(book.pages[0].content)).toEqual([lost]);
    expect(book.pages[0].content).toContain('>?</span>');
    expect(validateProject(book).some(i => i.message.includes('referencia sin destino'))).toBe(true);
    await expect(prepareWebBook(book)).rejects.toThrow('Referencia sin destino');
  });

  it('uses actual destinations in the preview, standalone web reader and XHTML, even with gaps', async () => {
    const book = adventure();
    book.pages[1].number = 47;
    const scenes = sceneIndex(book.pages);
    const html = book.pages[0].content;
    expect(previewText(html, '', scenes)).toContain('>47</a>');
    const web = await prepareWebBook(book);
    expect(web.markup).toContain('data-go="scene-1" href="#scene-1">47</a>');
    const ebook = await renderText(html, new WebAssets(), 'inicio', '', {scenes,format:'ebook'});
    expect(xhtmlFragment(ebook, [])).toContain('href="scene-2.xhtml">47</a>');
  });
});

it('only converts individually approved prose references and skips unrelated numbers, links and duplicates', () => {
  const book = adventure();
  const first = book.pages[0];
  first.content = '<p>En 1947 ve al 2, pasa al 3, ve al 9. <a href="https://example.org">Escena 2</a></p>';
  const { suggestions } = writtenReferences(book.pages);
  expect(suggestions.map(s => s.target.number)).toEqual([2,3,9]);
  const { pages } = writtenReferences(book.pages, new Set([suggestions[0].key, suggestions[2].key]));
  expect(references(pages[0].content)).toEqual([pages[1].id, pages[3].id]);
  expect(pages[0].content).toContain('1947');
  expect(pages[0].content).toContain('pasa al 3');
  expect(first.content).not.toContain('data-scene-ref');
  book.pages[2].number = 2;
  expect(writtenReferences(book.pages).suggestions.map(s => s.target.number)).toEqual([9]);
});

it('preserves unnumbered introductions and resolves choice numbers only in the reader', async () => {
  const book = adventure();
  const intro = createDefaultPage(4, 0, 0);
  intro.title = 'Preámbulo';
  intro.unnumbered = true;
  intro.hint = { label: 'Ayuda', text: 'Mira <aquí>' };
  intro.choiceIcon = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==';
  intro.choices = [{id:'go', text:'Ir a {n}', targetPageId:book.pages[1].id}];
  const slots = distribute(book.pages, true, () => 0);
  book.pages.unshift(intro);
  const updated = renumber(readProjectFile(await makeProjectFile(book)), slots);
  expect(updated.pages[0]).toMatchObject(intro);
  const reader = edition(updated, 'html');
  expect(reader.pages[0].choices[0].text).toBe('Ir a 3');
  expect(updated.pages[0].choices[0].text).toBe('Ir a {n}');
  const {markup} = await prepareWebBook(reader);
  expect(markup).toContain('<details class="hint"><summary>Ayuda</summary><p>Mira &lt;aquí&gt;</p>');
  expect(markup).not.toContain('Escena 4');
});
