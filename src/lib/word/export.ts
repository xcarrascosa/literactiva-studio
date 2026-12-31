import { sceneIndex } from '@/lib/sceneReferences';
import {sceneLabel} from '@/lib/edition';
import JSZip from 'jszip';
import type { Project } from '@/types/project';
import { renderText, WebAssets } from '../web/assets';
import { compatibleImage } from '../epub/images';
import { xml } from '../epub/content';

export const docxType = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const w = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const r = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const decl = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const rels = (content: string) => decl + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + content + '</Relationships>';
const rel = (id: string, type: string, path: string, external = false) =>
  `<Relationship Id="${id}" Type="${r}/${type}" Target="${xml(path)}"${external ? ' TargetMode="External"' : ''}/>`;
const run = (text: string, props = '') => '<w:r><w:rPr>' + props + '</w:rPr><w:t xml:space="preserve">' + xml(text) + '</w:t></w:r>';
const para = (style: string, body: string, props = '') =>
  `<w:p><w:pPr><w:pStyle w:val="${style}"/>${props}</w:pPr>${body}</w:p>`;
const page = '<w:pageBreakBefore/>';
const center = '<w:jc w:val="center"/>';
const linkStyle = '<w:rStyle w:val="Hyperlink"/>';
const styles = [
  ['Title', 'Title', 40], ['Author', 'Autor', 26], ['Description', 'Sinopsis', 23],
  ['Credits', 'Créditos', 34], ['Heading1', 'heading 1', 34], ['Heading2', 'heading 2', 30],
  ['Heading3', 'heading 3', 27], ['Heading4', 'heading 4', 25],
  ['Quote', 'Quote', 24], ['CoverArt', 'Portada', 22], ['SceneArt', 'Ilustración', 22],
  ['Decision', 'Decisión', 24], ['Ending', 'Desenlace', 26], ['Restart', 'Reiniciar', 23],
  ['Separator', 'Separador', 24], ['CoverTitle', 'Título de portada', 32],
  ['CoverAuthor', 'Autor de portada', 24], ['CoverSubtitle', 'Subtítulo de portada', 24],
] as const;
function stylesPart() {
  const values = styles.map(([id, name, size]) => {
    const heading = id.startsWith('Heading');
    const title = heading || id === 'Title' || id === 'Credits';
    const align = id.startsWith('Cover') || ['Title','Author','Description','Ending','Restart','Separator','CoverArt','SceneArt'].includes(id) ? center : '';
    return `<w:style w:type="paragraph" w:styleId="${id}"><w:name w:val="${name}"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/>
      <w:pPr>${title || id === 'Ending' ? '<w:keepNext/>' : ''}<w:spacing w:before="${title ? 200 : 80}" w:after="140"/>
      ${id === 'Quote' ? '<w:ind w:left="540" w:right="360"/>' : ''}${align}
      ${heading ? '<w:outlineLvl w:val="' + (Number(id.slice(-1)) - 1) + '"/>' : ''}</w:pPr>
      <w:rPr>${title ? '<w:b/>' : ''}${['Quote','Author','Ending'].includes(id) ? '<w:i/>' : ''}<w:sz w:val="${size}"/></w:rPr></w:style>`;
  }).join('');
  return decl + `<w:styles xmlns:w="${w}"><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/>
    <w:pPr><w:widowControl/><w:spacing w:after="150" w:line="300" w:lineRule="auto"/></w:pPr>
    <w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:sz w:val="24"/><w:lang w:val="es-ES"/></w:rPr></w:style>
    <w:style w:type="character" w:styleId="Hyperlink"><w:name w:val="Hyperlink"/><w:rPr><w:color w:val="116838"/><w:u w:val="single"/></w:rPr></w:style>
    ${values}</w:styles>`;
}

export async function exportWord(book: Project) {
  if (!book.pages.length) throw new Error('Añade al menos una escena.');
  const zip = new JSZip();
  const assets = new WebAssets();
  const links = [rel('Styles', 'styles', 'styles.xml'), rel('Lists', 'numbering', 'numbering.xml')];
  const lists: string[] = [];
  const pictures = new Map<number, { width: number; height: number }>();
  let drawing = 0;
  let unfinished = 0;
  const destinationsById = sceneIndex(book.pages);
  const scenes = new Map(book.pages.map((p, i) => [p.id, { anchor: 'LS_' + (i + 1) + '_' + p.category, number: p.number }]));
  const jump = (id: string, label: string) =>
    `<w:hyperlink w:anchor="${scenes.get(id).anchor}">${run(label, linkStyle)}</w:hyperlink>`;

  async function picture(index: number, alt: string, cover = false) {
    if (!pictures.has(index)) {
      const source = await compatibleImage(assets.images[index]);
      const img = new Image();
      img.src = source.data;
      await img.decode();
      pictures.set(index, { width: img.naturalWidth, height: img.naturalHeight });
      const path = 'media/' + source.path.split('/').pop();
      links.push(rel('Image' + index, 'image', path));
      zip.file('word/' + path, source.data.split(',')[1], { base64: true });
    }
    const { width, height } = pictures.get(index);
    const scale = Math.min(6.1 / width, (cover ? 5.3 : 4.7) / height, 1 / 96) * 914400;
    const size = `cx="${Math.round(width * scale)}" cy="${Math.round(height * scale)}"`;
    const id = ++drawing;
    return `<w:r><w:drawing><wp:inline><wp:extent ${size}/><wp:docPr id="${id}" name="Imagen ${id}" descr="${xml(alt)}"/>
      <a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">
        <pic:pic><pic:nvPicPr><pic:cNvPr id="${id}" name="Imagen ${id}"/><pic:cNvPicPr/></pic:nvPicPr>
        <pic:blipFill><a:blip r:embed="Image${index}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>
        <pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext ${size}/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic>
      </a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;
  }

  // Build real runs, hyperlinks, paragraphs and lists. No flattened HTML or hidden manuscript.
  async function rich(html: string, context: string, title?: string) {
    const root = document.createElement('template');
    root.innerHTML = await renderText(html, assets, context, title, { scenes: destinationsById, format: 'word' });
    let output = '', line = '', style = 'Normal', props = '';
    function flush() {
      if (line) output += para(style, line, props);
      line = ''; props = ''; style = 'Normal';
    }
    async function visit(node: Node, format = '', list = 0, quote = false, href = '') {
      if (node.nodeType === Node.TEXT_NODE) {
        if (!line && !node.textContent.trim()) return;
        const text = run(node.textContent, (href ? linkStyle : '') + format);
        line += href ? `<w:hyperlink r:id="${href}">${text}</w:hyperlink>` : text;
        return;
      }
      const el = node as HTMLElement;
      const tag = el.localName;
      if (tag === 'a' && el.hasAttribute('data-scene-ref')) {
        const target = scenes.get(el.getAttribute('data-scene-ref'));
        line += `<w:hyperlink w:anchor="${target.anchor}" w:tooltip="Referencia de escena">${run(String(target.number), linkStyle + format)}</w:hyperlink>`;
        return;
      }
      if (tag === 'br') { line += '<w:r><w:br/></w:r>'; return; }
      if (tag === 'hr') { flush(); output += para('Separator', run('⁂')); return; }
      if (tag === 'img') {
        line += await picture(Number(el.dataset.asset), el.getAttribute('alt') || '');
        return;
      }
      const block = /^(p|li|ol|ul|blockquote|pre|h[1-6])$/.test(tag);
      if (block) {
        flush();
        if (tag === 'blockquote') quote = true;
        if (tag === 'ul' || tag === 'ol') {
          list = lists.length + 1;
          const start = Number(el.getAttribute('start')) || 1;
          lists.push(`<w:num w:numId="${list}"><w:abstractNumId w:val="${tag === 'ul' ? 0 : 1}"/><w:lvlOverride w:ilvl="0"><w:startOverride w:val="${start}"/></w:lvlOverride></w:num>`);
        }
        style = /^h[1-6]$/.test(tag) ? 'Heading' + Math.min(Number(tag[1]) + 1, 4) : quote ? 'Quote' : 'Normal';
        if (list) props += `<w:numPr><w:ilvl w:val="0"/><w:numId w:val="${list}"/></w:numPr>`;
        const align = el.style.textAlign;
        if (align) props += `<w:jc w:val="${align === 'justify' ? 'both' : align}"/>`;
      }
      if (tag === 'a') {
        href = 'Link' + links.length;
        links.push(rel(href, 'hyperlink', el.getAttribute('href'), true));
      }
      if (['b','strong'].includes(tag)) format += '<w:b/>';
      if (['em','i'].includes(tag)) format += '<w:i/>';
      if (['s','del'].includes(tag)) format += '<w:strike/>';
      if (tag === 'u') format += '<w:u w:val="single"/>';
      if (tag === 'mark') format += '<w:highlight w:val="yellow"/>';
      for (const child of el.childNodes) await visit(child, format, list, quote, href);
      if (block) flush();
    }
    for (const child of root.content.childNodes) await visit(child);
    flush();
    return output;
  }

  let body = '';
  const cover = book.cover;
  if (cover.backgroundImage) {
    const index = await assets.add(cover.backgroundImage, 'la portada');
    body += para('CoverArt', await picture(index, book.title, true));
  }
  body += para('Title', cover.showTextOverlay && cover.backgroundImage
    ? '<w:bookmarkStart w:id="0" w:name="LSCoverText"/>' + run(book.title) + '<w:bookmarkEnd w:id="0"/>' : run(book.title));
  if (cover.showTextOverlay) {
    if (cover.titleText && cover.titleText !== book.title) body += para('CoverTitle', run(cover.titleText));
    if (cover.subtitleText && cover.subtitleText !== book.description) body += para('CoverSubtitle', run(cover.subtitleText));
    if (cover.authorText && cover.authorText !== book.author) body += para('CoverAuthor', run(cover.authorText));
  }
  if (book.author) body += para('Author', run(book.author));
  if (book.description) body += para('Description', run(book.description));
  const credits = await rich(book.credits, 'los créditos');
  if (credits) body += para('Credits', run('Créditos'), page) + credits;

  for (const [i, scene] of book.pages.entries()) {
    const label = sceneLabel(book,scene.number);
    const image = scene.image && await picture(await assets.add(scene.image.url, label), scene.image.alt || '');
    const before = scene.image?.position === 'before-title';
    if (before) body += para('SceneArt', image, '<w:keepNext/>' + page);
    body += para('Heading1', `<w:bookmarkStart w:id="${i+1}" w:name="${scenes.get(scene.id).anchor}"/>` +
      run(label + (scene.title ? ' — ' + scene.title : '')) + `<w:bookmarkEnd w:id="${i+1}"/>`, before ? '' : page);
    if (scene.image?.position === 'after-title') body += para('SceneArt', image);
    body += await rich(scene.content, label, scene.title);
    if (scene.image?.position === 'end-of-text') body += para('SceneArt', image);
    if (scene.isEnding) {
      body += para('Ending', run(scene.category === 'death' ? 'Has muerto' : scene.category === 'checkpoint' ? 'Continuará' : 'Fin'));
      body += para('Restart', jump(book.pages[0].id, 'Volver a empezar'));
    } else for (const choice of scene.choices) {
      const dest = scenes.get(choice.targetPageId);
      if (!dest || !choice.text.trim()) unfinished++;
      const text = choice.text || '[Sin texto]';
      body += para('Decision', dest ? jump(choice.targetPageId, text + ' → ' + sceneLabel(book,dest.number)) : run(text + ' → [Sin destino]'));
    }
  }

  const numbering = ['bullet', 'decimal'].map((type, i) => `<w:abstractNum w:abstractNumId="${i}"><w:lvl w:ilvl="0"><w:start w:val="1"/>
    <w:numFmt w:val="${type}"/><w:lvlText w:val="${i ? '%1.' : '•'}"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="720" w:hanging="360"/></w:pPr></w:lvl></w:abstractNum>`).join('');
  const types = ['document','styles','numbering'].map(name =>
    `<Override PartName="/word/${name}.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.${name === 'document' ? 'document.main' : name}+xml"/>`).join('');
  zip.file('[Content_Types].xml', decl + `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
    <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
    <Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/>
    <Default Extension="jpg" ContentType="image/jpeg"/><Default Extension="gif" ContentType="image/gif"/>${types}</Types>`);
  zip.file('_rels/.rels', rels(rel('Document', 'officeDocument', 'word/document.xml')));
  zip.file('word/_rels/document.xml.rels', rels(links.join('')));
  zip.file('word/styles.xml', stylesPart());
  zip.file('word/numbering.xml', decl + `<w:numbering xmlns:w="${w}">${numbering}${lists.join('')}</w:numbering>`);
  zip.file('word/document.xml', decl + `<w:document xmlns:w="${w}" xmlns:r="${r}" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><w:body>${body}
    <w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="720" w:footer="720" w:gutter="0"/></w:sectPr></w:body></w:document>`);
  return { blob: await zip.generateAsync({ type: 'blob', mimeType: docxType, compression: 'DEFLATE' }), unfinished };
}
