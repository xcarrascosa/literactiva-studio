import { refreshReferences } from '../sceneReferences';
import JSZip from 'jszip';
import { xml } from '../epub/content';
import { arrangeScenes } from '../validation';
import { createDefaultPage, createDefaultProject, type BookPage, type PageCategory, type PageImage } from '@/types/project';

const all = (node: Element | Document, name: string) => Array.from(node.getElementsByTagNameNS('*', name));
const first = (node: Element | Document, name: string) => node?.getElementsByTagNameNS('*', name)[0];
const attr = (node: Element, name = 'val') => node && Array.from(node.attributes).find(a => a.localName === name)?.value || '';
const norm = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f\s_-]/g, '').toLowerCase();
const textOf = (p: Element) => all(p, 't').map(t => t.textContent).join('').trim();
const tooLarge = 'El documento es demasiado grande para importarlo de una vez. Divídelo en archivos más pequeños.';

// Limit actual decompressed bytes, including archives whose declared lengths are incorrect.
function reader(zip: JSZip) {
  let remaining = 128 * 1024 * 1024;
  function bytes(file: JSZip.JSZipObject, limit: number) {
    return new Promise<Uint8Array>((resolve, reject) => {
      const entry = file as JSZip.JSZipObject & { internalStream(type: 'uint8array'): JSZip.JSZipStreamHelper<Uint8Array> };
      const stream = entry.internalStream('uint8array');
      const chunks: Uint8Array[] = [];
      let size = 0;
      stream.on('data', chunk => {
        remaining -= chunk.length;
        size += chunk.length;
        if (remaining < 0 || size > limit) { stream.pause(); reject(new Error(tooLarge)); return; }
        chunks.push(chunk);
      }).on('error', reject).on('end', () => {
        const result = new Uint8Array(size);
        let offset = 0;
        for (const chunk of chunks) { result.set(chunk, offset); offset += chunk.length; }
        resolve(result);
      }).resume();
    });
  }
  async function part(path: string) {
    const file = zip.file(path);
    const raw = file ? new TextDecoder().decode(await bytes(file, 24 * 1024 * 1024)) : '<empty/>';
    if (/<!DOCTYPE/i.test(raw)) throw new Error('El documento contiene definiciones XML no admitidas.');
    const doc = new DOMParser().parseFromString(raw, 'application/xml');
    if (first(doc, 'parsererror')) throw new Error('El documento de Word está dañado.');
    return doc;
  }
  return { bytes, part };
}

export async function importWord(buffer: ArrayBuffer, fileName: string) {
  if (buffer.byteLength > 80 * 1024 * 1024) throw new Error(tooLarge);
  const zip = await JSZip.loadAsync(buffer).catch(() => { throw new Error('Abre el archivo en Word y guárdalo como .docx sin contraseña.'); });
  if (!zip.file('word/document.xml') || zip.file('word/vbaProject.bin')) throw new Error('Selecciona un documento .docx sin macros.');
  const { bytes, part } = reader(zip);
  const doc = await part('word/document.xml');
  const styles = await part('word/styles.xml');
  const numbering = await part('word/numbering.xml');
  const rels = await part('word/_rels/document.xml.rels');
  const relations = new Map(all(rels, 'Relationship').map(el => [attr(el,'Id'), el]));
  const names = new Map(all(styles, 'style').map(el => [attr(el, 'styleId'), norm(attr(first(el, 'name')))]));
  const warnings = new Set<string>();
  if (first(doc, 'tbl')) warnings.add('Las tablas se han convertido en párrafos.');
  if (first(doc, 'del') || first(doc, 'ins')) warnings.add('Se ha tomado la versión con los cambios aceptados.');
  if (zip.file('word/footnotes.xml') && first(doc, 'footnoteReference')) warnings.add('Las notas al pie no se han importado.');
  const formats = new Map(all(numbering, 'abstractNum').map(el => [attr(el, 'abstractNumId'), attr(first(el, 'numFmt'))]));
  const lists = new Map(all(numbering, 'num').map(el => [attr(el, 'numId'), formats.get(attr(first(el, 'abstractNumId')))]));
  const media = new Map<string, string>();
  async function image(el: Element) {
    const rid = attr(first(el, 'blip'), 'embed') || attr(first(el, 'imagedata'), 'id');
    const relation = relations.get(rid);
    const path = attr(relation, 'Target').replace(/^\/?word\//, '');
    const ext = path.split('.').pop().toLowerCase().replace(/^jpg$/, 'jpeg');
    const entry = zip.file('word/' + path);
    if (!entry || !/^media\/[^/\\]+$/i.test(path) || !['jpeg','png','gif','webp','avif'].includes(ext) || attr(relation,'TargetMode') === 'External') {
      warnings.add('Alguna imagen vinculada o en formato no admitido se ha omitido. Incrústala en Word como PNG o JPG.');
      return;
    }
    if (!media.has(path)) {
      const data = await bytes(entry, 24 * 1024 * 1024);
      let value = '';
      for (let i = 0; i < data.length; i += 8192) value += String.fromCharCode(...data.subarray(i,i+8192));
      media.set(path, 'data:image/' + ext + ';base64,' + btoa(value));
    }
    return { url: media.get(path), alt: attr(first(el,'docPr'), 'descr') };
  }

  const paragraphs = all(doc, 'p').filter(p => !p.closest('del,txbxContent')).map(p => {
    const raw = attr(first(p, 'pStyle'));
    const style = names.get(raw) || norm(raw);
    const title = textOf(p);
    const anchors = all(p, 'bookmarkStart').map(el => attr(el, 'name'));
    const marker = anchors.find(a => /^LS_\d+_/i.test(a));
    const level = /^(?:heading|titulo)([1-9])$/.exec(style)?.[1];
    const scene = !!marker || level === '1' || attr(first(p, 'outlineLvl')) === '0';
    return { p, style, title, scene, anchors, marker, level };
  });
  const split = paragraphs.some(p => p.scene);
  const project = createDefaultProject(fileName.replace(/\.docx$/i, '') || 'Manuscrito', '', '', 'Otro');
  project.pages = [];
  let current: BookPage;
  const targets = new Map<string, string>();
  const numbers = new Map<number, string>();
  const referenceNumbers = new Map<string, Set<number>>();
  const pending: { page: BookPage; label: string; anchor: string; number?: number }[] = [];
  let priorImage: PageImage;
  let previousList = '';
  let expanded = 0;
  let decisions = 0;
  let images = 0;
  let credits = false;
  function start(title: string, marker = '') {
    const own = marker && /^(.*?)#?(\d+)\s*(?:[—–:-]\s*(.*))?$/.exec(title);
    if(own && project.settings.prefix===undefined) project.settings.prefix=own[1].trim();
    const match = own ? [title,own[2],own[3]] : /^(?:(?:escena|opción)\s+)?#?(\d+)\s*(?:[—–:-]\s*(.*))?$/i.exec(title);
    let num = match ? Number(match[1]) : project.pages.length + 1;
    if (numbers.has(num) || !Number.isSafeInteger(num)) {
      warnings.add('Se han renumerado escenas con números repetidos o no válidos.');
      num = project.pages.length + 1;
      while (numbers.has(num)) num++;
    }
    current = createDefaultPage(num, 0, 0);
    current.id = project.id + '-scene-' + project.pages.length;
    current.title = match ? match[2] || '' : title || current.title;
    if (current.title) current.titleEdited = true;
    const category = marker.split('_')[2]?.toLowerCase();
    if (['ending','death','checkpoint'].includes(category)) current.category = category as PageCategory;
    if (priorImage) { current.image = priorImage; priorImage = undefined; }
    project.pages.push(current);
    numbers.set(num, current.id);
    previousList = '';
  }

  for (let i = 0; i < paragraphs.length; i++) {
    const { p, style, title, scene, anchors, marker, level } = paragraphs[i];
    if (scene) {
      start(title, marker);
      for (const a of anchors) targets.set(a, current.id);
      if (!first(p, 'drawing')) continue;
    }
    if (!current && !credits) {
      if (['title','titulo'].includes(style) && title) {
        project.title = title;
        if (anchors.includes('LSCoverText')) project.cover.showTextOverlay = true;
        continue;
      }
      if (['covertitle','titulodeportada'].includes(style)) { project.cover.titleText = title; continue; }
      if (['coverauthor','autordeportada'].includes(style)) { project.cover.authorText = title; continue; }
      if (['coversubtitle','subtitulodeportada'].includes(style)) { project.cover.subtitleText = title; continue; }
      if (['author','autor'].includes(style)) { project.author = title; continue; }
      if (['description','sinopsis'].includes(style)) { project.description = [project.description, title].filter(Boolean).join('\n'); continue; }
      if (['credits','creditos'].includes(style)) { credits = true; continue; }
    }
    const anchor = attr(first(p, 'hyperlink'), 'anchor');
    const inlineRef = attr(first(p, 'hyperlink'), 'tooltip') === 'Referencia de escena'
      || (anchor && /^\d+$/.test(title));
    const choice = /^(.*?)\s*→\s*(?:(?:(?:Escena|Opción)\s+)?(\d+)|\[Sin destino\])$/i.exec(title)
      || (style==='decision' && /^(.*?)\s*→\s*.*?(\d+)$/.exec(title));
    if (current && ['restart','reiniciar'].includes(style)) continue;
    if (current && ['ending','desenlace'].includes(style)) {
      current.isEnding = true;
      if (current.category === 'normal') current.category = title === 'Has muerto' ? 'death' : 'ending';
      continue;
    }
    if (current && (style === 'decision' || (!inlineRef && (choice || (anchor && title === textOf(first(p, 'hyperlink'))))))) {
      const label = choice ? choice[1] : title;
      pending.push({ page: current, anchor, label: label === '[Sin texto]' ? '' : label, number: choice?.[2] ? Number(choice[2]) : undefined });
      previousList = '';
      continue;
    }
    const parts: string[] = [];
    for (const run of all(p, 'r')) {
      if (run.closest('del,moveFrom')) continue;
      const props = first(run, 'rPr');
      const enabled = (key: string) => !!first(props,key) && !['false','0','none','off'].includes(attr(first(props,key)));
      const inline: string[] = [];
      for (const child of run.children) {
        const tag = child.localName;
        if (tag === 't' && !scene) inline.push(xml(child.textContent));
        if (tag === 'br' && attr(child,'type') !== 'page') inline.push('<br>');
        if (tag === 'tab') inline.push('    ');
        if (tag !== 'drawing' && tag !== 'pict') continue;
        const pic = await image(child);
        if (!pic) continue;
        expanded += pic.url.length;
        if (expanded > 180 * 1024 * 1024) throw new Error(tooLarge);
        images++;
        if (!current && ['coverart','portada'].includes(style)) {
          project.cover.backgroundImage = pic.url;
          project.cover.showTextOverlay = false;
        } else if (['sceneart','ilustracion'].includes(style) && !title) {
          if (first(p, 'pageBreakBefore') && paragraphs[i+1]?.scene) priorImage = { ...pic, position: 'before-title' };
          else if (current && !current.image) current.image = { ...pic, position: current.content ? 'end-of-text' : 'after-title' };
          else inline.push(`<img src="${pic.url}" alt="${xml(pic.alt)}">`);
        } else inline.push(`<img src="${pic.url}" alt="${xml(pic.alt)}">`);
      }
      let value = inline.join('');
      if (!value) continue;
      const charStyle = norm(attr(first(props, 'rStyle')));
      if (enabled('b') || charStyle === 'strong') value = '<strong>' + value + '</strong>';
      if (enabled('i') || charStyle === 'emphasis') value = '<em>' + value + '</em>';
      if (enabled('u')) value = '<u>' + value + '</u>';
      if (enabled('strike')) value = '<s>' + value + '</s>';
      if (enabled('highlight')) value = '<mark>' + value + '</mark>';
      const link = run.closest('hyperlink');
      const internal = attr(link, 'anchor');
      if (current && internal && /^\d+$/.test(textOf(link))) {
        if (!referenceNumbers.has(internal)) referenceNumbers.set(internal, new Set());
        referenceNumbers.get(internal).add(Number(textOf(link)));
        if (first(link, 'r') === run) parts.push('<span data-scene-ref="' + xml(internal) + '">' + textOf(link) + '</span>');
        continue;
      }
      const href = attr(relations.get(attr(link,'id')), 'Target');
      if (/^(https?:\/\/|mailto:)/i.test(href)) value = '<a href="' + xml(href) + '">' + value + '</a>';
      parts.push(value);
    }
    if (!parts.length) continue;
    if (!split && !current) start('Inicio');
    const list = attr(first(p, 'numId'));
    const align = attr(first(p, 'jc'));
    const css = ['left','right','center','both'].includes(align) ? ' style="text-align: ' + (align === 'both' ? 'justify' : align) + '"' : '';
    const tag = level ? 'h' + Math.min(3,Number(level)-1) : 'p';
    let value = '<' + tag + css + '>' + parts.join('') + '</' + tag + '>';
    if (style === 'quote' || style === 'cita') value = '<blockquote>' + value + '</blockquote>';
    if (['separator','separador'].includes(style)) value = '<hr>';
    let prior = current ? current.content : project.credits;
    if (list && list !== '0') {
      const kind = lists.get(list) === 'bullet' ? 'ul' : 'ol';
      const closing = '</' + kind + '>';
      if (list === previousList && prior.endsWith(closing)) prior = prior.slice(0, -closing.length);
      else prior += '<' + kind + '>';
      value = '<li>' + value + '</li>' + closing;
    }
    previousList = list;
    if (current) current.content = prior + value;
    else project.credits = prior + value;
  }
  if (!project.pages.length) throw new Error('No se encontró texto ni escenas para importar.');
  const byId = new Map(project.pages.map(page => [page.id, page.number]));
  for (const { page, anchor, label, number } of pending) {
    const linked = targets.get(anchor);
    if (linked && number !== undefined && byId.get(linked) !== number) {
      warnings.add(`En la escena #${page.number}, «${label}» indica #${number}, pero el enlace lleva a #${byId.get(linked)}. Se conserva el enlace. Revisa la decisión en el editor.`);
    }
    const targetPageId = linked || numbers.get(number) || null;
    if (!targetPageId) warnings.add('Hay decisiones sin destino. Revísalas en Validación.');
    page.choices.push({ id: 'decision-' + (++decisions), text: label, targetPageId });
  }
  if (!split) warnings.add('Sin encabezados de nivel 1, todo el texto se reunirá en una escena.');
  if (!decisions && !referenceNumbers.size) warnings.add('No se han identificado decisiones. Puedes añadirlas en el editor.');
  if (!project.cover.titleText || project.cover.titleText === fileName.replace(/\.docx$/i, '')) project.cover.titleText = project.title;
  project.cover.authorText ||= project.author;
  project.pages = arrangeScenes(refreshReferences(project.pages, anchor => {
    const target = targets.get(anchor);
    if (!target) warnings.add('Hay referencias del texto sin destino. Revísalas en Validación.');
    else if ([...referenceNumbers.get(anchor)].some(number => number !== byId.get(target)))
      warnings.add('El número de una referencia del texto no coincide con su enlace. Se conserva el enlace a #' + byId.get(target) + '.');
    return target || 'missing-' + anchor;
  }));
  return { project, decisions, images, warnings: [...warnings] };
}
