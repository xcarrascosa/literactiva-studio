import { it, expect } from 'vitest';
import JSZip from 'jszip';
import { createDefaultProject, createDefaultPage } from '@/types/project';
import { exportWord } from '@/lib/word/export';
import { importWord } from '@/lib/word/import';

function arrayBuffer(blob: Blob) {
  return new Promise<ArrayBuffer>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.onerror = reject;
    reader.readAsArrayBuffer(blob);
  });
}

it('reads edits made directly in Word, internal links, lists, credits and external hyperlinks', async () => {
  const book = createDefaultProject('Viaje & regreso', 'María', 'Prueba', 'Misterio');
  const first = book.pages[0];
  const end = createDefaultPage(99, 0, 0);
  end.isEnding = true;
  end.category = 'death';
  end.content = '<blockquote><p>El final</p></blockquote>';
  book.pages.push(end);
  first.content = '<p>La <strong>isla</strong> <em>roja</em> <a href="https://example.org/a?x=1&amp;y=2">mapa</a></p><ol><li>Uno</li><li>Dos</li></ol><ul><li>Pista</li></ul>';
  first.choices = [{id:'a',text:'Adelante',targetPageId:end.id}];
  book.credits = '<p>Gracias a <u>Mar</u></p>';
  const {blob, unfinished} = await exportWord(book);
  expect(unfinished).toBe(0);
  const pkg = await JSZip.loadAsync(await arrayBuffer(blob));
  for (const path of Object.keys(pkg.files).filter(p => /\.(xml|rels)$/.test(p))) {
    const raw = await pkg.file(path).async('string');
    expect(new DOMParser().parseFromString(raw,'application/xml').querySelector('parsererror'),path).toBeNull();
  }
  const doc = await pkg.file('word/document.xml').async('string');
  expect(doc).toContain('w:anchor="LS_2_death"');
  pkg.file('word/document.xml',doc.replace('isla','luna').replace('Adelante','Avanzar'));
  const {project} = await importWord(await pkg.generateAsync({type:'arraybuffer'}), 'prueba.docx');
  expect(project.title).toBe(book.title);
  expect(project.author).toBe(book.author);
  expect(project.credits).toContain('<u>Mar</u>');
  expect(project.pages).toHaveLength(2);
  expect(project.pages[0].choices[0]).toMatchObject({text:'Avanzar',targetPageId:project.pages[1].id});
  expect(project.pages[1]).toMatchObject({number:99,isEnding:true,category:'death',choices:[]});
  const html = project.pages[0].content;
  for (const part of ['<strong>luna</strong>', '<em>roja</em>', '<ol>', '<ul>', 'href="https://example.org/a?x=1&amp;y=2"']) expect(html).toContain(part);
});

it('preserves unfinished decisions without inventing a destination', async () => {
  const book = createDefaultProject('Sin terminar','','','Otro');
  book.pages[0].choices = [{id:'a',text:'',targetPageId:null}];
  const {blob, unfinished} = await exportWord(book);
  expect(unfinished).toBe(1);
  const {project,warnings} = await importWord(await arrayBuffer(blob), 'obra.docx');
  expect(project.pages[0].choices).toMatchObject([{text:'',targetPageId:null}]);
  expect(warnings.join(' ')).toContain('sin destino');
});

it('imports a conventional manuscript with and without heading styles', async () => {
  const pkg = new JSZip();
  const paragraph = (label: string, style = '') => '<w:p><w:pPr><w:pStyle w:val="' + style + '"/></w:pPr><w:r><w:t>' + label + '</w:t></w:r></w:p>';
  const load = async (text: string) => {
    pkg.file('word/document.xml','<w:document xmlns:w="urn:test"><w:body>' + text + '</w:body></w:document>');
    return importWord(await pkg.generateAsync({type:'arraybuffer'}),'El bosque.docx');
  };
  const doc = await load(paragraph('Antes') + paragraph('El viaje','Heading1') + paragraph('Inicio') + paragraph('Fin','Titulo1'));
  expect(doc.project.credits).toContain('Antes');
  expect(doc.project.pages.map(p => p.title)).toEqual(['El viaje','Fin']);
  const plain = await load(paragraph('Borrador'));
  expect(plain.project.pages[0].content).toContain('Borrador');
  expect(plain.project.title).toBe('El bosque');
  expect(plain.project.pages).toHaveLength(1);
});

it('rejects invalid archives and macro-enabled manuscripts', async () => {
  await expect(importWord(new ArrayBuffer(4),'prueba.docx')).rejects.toThrow();
  const zip = new JSZip();
  zip.file('word/vbaProject.bin','');
  zip.file('word/document.xml','<doc/>');
  await expect(importWord(await zip.generateAsync({type:'arraybuffer'}),'archivo.docx')).rejects.toThrow('macros');
});

it.each(['','Opción','Sección especial'])('keeps numbering and decisions with prefix "%s"',async prefix=>{
  const book=createDefaultProject('Viaje','','','Otro');
  book.settings.prefix=prefix;
  const end=createDefaultPage(77,0,0);
  book.pages.push(end);
  book.pages[0].choices.push({id:'c',text:'Cruzar',targetPageId:end.id});
  const result=await exportWord(book);
  const {project}=await importWord(await arrayBuffer(result.blob),'Viaje.docx');
  expect(project.settings.prefix).toBe(prefix);
  expect(project.pages[1].number).toBe(77);
  expect(project.pages[0].choices[0]).toMatchObject({text:'Cruzar',targetPageId:project.pages[1].id});
});

it('warns if the visible scene number disagrees with the Word hyperlink', async () => {
  const book = createDefaultProject('Viaje', 'Ana', '', 'Aventura');
  book.pages.push(createDefaultPage(2, 0, 0), createDefaultPage(3, 0, 0));
  book.pages[0].choices = [{id:'a', text:'Adelante', targetPageId:book.pages[1].id}];
  const pkg = await JSZip.loadAsync(await arrayBuffer((await exportWord(book)).blob));
  const path = 'word/document.xml';
  const doc = await pkg.file(path).async('string');
  pkg.file(path, doc.replace('Adelante → Escena 2', 'Adelante → Escena 3'));
  const { project, warnings } = await importWord(await pkg.generateAsync({type:'arraybuffer'}), 'obra.docx');
  expect(project.pages[0].choices[0].targetPageId).toBe(project.pages[1].id);
  expect(warnings.join(' ')).toContain('indica #3, pero el enlace lleva a #2');
});

it('round trips inline links as references, even when the number is alone in a paragraph', async () => {
  const book = createDefaultProject('Cruce', 'Ana', '', 'Aventura');
  const end = createDefaultPage(47, 0, 200);
  book.pages.push(end);
  const ref = '<span data-scene-ref="' + end.id + '">47</span>';
  book.pages[0].content = '<p>Ve al ' + ref + '.</p><p>' + ref + '</p>';
  const {blob} = await exportWord(book);
  const {project} = await importWord(await arrayBuffer(blob), 'viaje.docx');
  const restored = '<span data-scene-ref="' + project.pages[1].id + '">47</span>';
  expect(project.pages[0].content).toBe('<p>Ve al ' + restored + '.</p><p>' + restored + '</p>');
  expect(project.pages[0].choices).toHaveLength(0);
});
