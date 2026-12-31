import fontkit from '@pdf-lib/fontkit';
import {
  PDFDocument, PDFFont, PDFName, PDFPage, PDFRef, beginText, endText, setFontAndSize,
  setTextMatrix, showText, drawImage, degrees, grayscale, setFillingGrayscaleColor,
} from 'pdf-lib';
import { type Manuscript } from './epub/content';
import { layout, type Sheet } from './print/layout';
import { printInk, settings, mm, type PrintSettings } from './print/settings';
import { wrap, type Face, type Measure } from './print/text';
import { decode, embedPicture, makeTransform, type Transform } from './print/ink';

const files = { normal: 'NotoSerif-Regular', bold: 'NotoSerif-Bold', italic: 'NotoSerif-Italic',
  boldItalic: 'NotoSerif-BoldItalic', sans: 'NotoSans-Bold' };
const bytes = new Map<string, ArrayBuffer>();

async function documentFonts(doc: PDFDocument) {
  doc.registerFontkit(fontkit);
  const fonts = {} as Record<Face, PDFFont>;
  await Promise.all((Object.keys(files) as Face[]).map(async face => {
    const file = files[face];
    if (!bytes.has(file)) {
      const source = await fetch(import.meta.env.BASE_URL + 'fonts/print/' + file + '.ttf');
      if (!source.ok) throw new Error('No se pudo cargar la tipografía ' + file);
      bytes.set(file, await source.arrayBuffer());
    }
    fonts[face] = await doc.embedFont(bytes.get(file), { subset: true, features: { liga: false, clig: false } });
  }));
  const widths = new Map<string, number>();
  const measure: Measure = (value, face, size) => {
    const key = face + ':' + value;
    if (!widths.has(key)) widths.set(key, fonts[face].widthOfTextAtSize(value, 1));
    return widths.get(key) * size;
  };
  return { fonts, measure };
}

function addPage(doc: PDFDocument, w: number, h: number, bleed: number) {
  const page = doc.addPage([w + bleed * 2, h + bleed * 2]);
  page.setTrimBox(bleed, bleed, w, h);
  page.setBleedBox(0, 0, w + bleed * 2, h + bleed * 2);
  return page;
}

function place(page: PDFPage, image: PDFRef, x: number, y: number, width: number, height: number) {
  const key = page.node.newXObject('Illustration', image);
  page.pushOperators(...drawImage(key, { x, y, width, height, rotate: degrees(0), xSkew: degrees(0), ySkew: degrees(0) }));
}

async function jacket(book: Manuscript, width: number, height: number, spine: number, bleed: number,
  warnings: string[], gray: boolean, transform?: Transform) {
  const doc = await PDFDocument.create({ updateMetadata: false });
  const { fonts, measure } = await documentFonts(doc);
  transform?.attach(doc);
  const page = addPage(doc, width * 2 + spine, height, bleed);
  const total = page.getSize();
  const pad = 9 * mm;
  page.drawRectangle({ width: total.width, height: total.height, color: grayscale(0.11) });
  const cover = book.cover;
  const scale = Math.min((width - pad * 2) / cover.width, (height - pad * 2) / cover.height);
  const w = cover.width * scale, h = cover.height * scale;
  const dpi = Math.floor(72 / scale);
  if (dpi < 300) warnings.push('Cubierta · ' + dpi + ' ppp efectivos. Usa una imagen de al menos ' +
    Math.ceil(w / 72 * 300) + ' × ' + Math.ceil(h / 72 * 300) + ' px para este encuadre.');
  const image = embedPicture(doc, await decode(cover.data), gray, transform);
  place(page, image, bleed + width + spine + (width - w) / 2, bleed + (height - h) / 2, w, h);
  const inset = Math.min(51, width * 0.12);
  let y = height + bleed - 68;
  function paragraph(value: string, pt: number, face: Face) {
    for (const row of wrap([{ text: value, face }], pt, measure, width - inset * 2)) {
      if (y < bleed + 110) return false;
      page.drawText(row.fragments.map(f => f.text).join(''), { font: fonts[face], size: pt,
        x: bleed + inset, y, color: grayscale(1) });
      y -= pt * 1.48;
    }
    y -= 13;
    return true;
  }
  paragraph('L I B R O J U E G O', 9, 'sans');
  if (!paragraph(book.project.title, 19, 'normal') || !paragraph(book.project.author, 11, 'italic')
    || !paragraph(book.project.description, 11, 'normal')) {
    warnings.push('Cubierta · El texto de contraportada no cabe. Acorta la descripción antes de descargar la cubierta.');
    return;
  }
  const spineSize = Math.min(spine - 10, 12);
  if (spineSize >= 8 && measure(book.project.title, 'sans', spineSize) <= height - 90) {
    page.drawText(book.project.title, { font: fonts.sans, size: spineSize, rotate: degrees(-90),
      x: bleed + width + spine / 2 - spineSize * 0.36, y: height + bleed - 45, color: grayscale(1) });
  }
  // Leave the bottom of the back cover free for the printer's barcode.
  return doc.save({ useObjectStreams: false });
}

export async function exportToPDF(book: Manuscript, options: PrintSettings, icc?: File, signal?: AbortSignal) {
  const s = settings.parse(options);
  const doc = await PDFDocument.create({ updateMetadata: false });
  doc.setTitle(book.project.title);
  doc.setAuthor(book.project.author);
  doc.setCreator('Literactiva Studio');
  doc.setLanguage('es');
  const { fonts, measure } = await documentFonts(doc);
  const assets = new Map<string, HTMLImageElement>();
  for (const item of book.images) {
    signal?.throwIfAborted();
    assets.set(item.path, await decode(item.data));
  }
  if (s.mode === 'digital') assets.set('cover', await decode(book.cover.data));
  signal?.throwIfAborted();
  const result = layout(book, s, measure, assets);
  const { sheets, width, height, warnings, spine } = result;
  const bleed = s.mode === 'press' ? s.bleed * mm : 0;
  const pages = sheets.map(() => addPage(doc, width, height, bleed));
  const ink = printInk(s);
  const transform = ink === 'cmyk' ? await makeTransform(icc) : undefined;
  const images = new Map<string, PDFRef>();
  const glyphs = new Map<Face, Set<number>>();
  const missing = new Set<string>();
  function paint(sheet: Sheet, page: PDFPage) {
    const names = new Map<Face, PDFName>();
    page.pushOperators(setFillingGrayscaleColor(0));
    for (const item of sheet.items) {
      const x = item.x + bleed, y = height + bleed - item.y;
      if (item.kind === 'text') {
        const font = fonts[item.face];
        if (!names.has(item.face)) names.set(item.face, page.node.newFontDictionary('F', font.ref));
        if (!glyphs.has(item.face)) glyphs.set(item.face, new Set(font.getCharacterSet()));
        for (const c of item.text) if (!glyphs.get(item.face).has(c.codePointAt(0))) missing.add(c);
        page.pushOperators(beginText(), setFontAndSize(names.get(item.face), item.size), setTextMatrix(1, 0, 0, 1, x, y),
          showText(font.encodeText(item.text)), endText());
      } else if (item.kind === 'rule') {
        page.drawLine({ start: { x, y }, end: { x: item.end + bleed, y }, color: grayscale(item.gray), thickness: 0.9 });
      } else if (item.kind === 'link') {
        const target = pages[result.destinations.get(item.target) - 1];
        const annotation = doc.context.obj({ Type: 'Annot', Subtype: 'Link', Rect: [x, y - item.h, x + item.w, y],
          Border: [0, 0, 0], Dest: [target.ref, 'Fit'] });
        page.node.addAnnot(doc.context.register(annotation));
      } else {
        if (!images.has(item.path)) images.set(item.path, embedPicture(doc, assets.get(item.path), ink === 'gray', transform));
        place(page, images.get(item.path), x, y - item.h, item.w, item.h);
      }
    }
  }
  try {
    transform?.attach(doc);
    for (const [i, sheet] of sheets.entries()) {
      if (i % 8 === 0) await new Promise(resolve => setTimeout(resolve, 0));
      signal?.throwIfAborted();
      paint(sheet, pages[i]);
    }
    if (missing.size) warnings.push('Caracteres sin glifo. Sustitúyelos antes de imprimir: ' + [...missing].slice(0, 16).join(' '));
    const interior = await doc.save({ useObjectStreams: false });
    if (s.mode === 'kdp' && interior.length > 650000000) warnings.push('El interior supera el límite de 650 MB de KDP.');
    signal?.throwIfAborted();
    const cover = s.mode !== 'digital' && spine > 0
      ? await jacket(book, width, height, spine, s.mode === 'kdp' ? 9 : bleed, warnings,
        s.mode === 'press' && ink === 'gray', transform) : undefined;
    return { interior, cover, warnings, width, height, spine, inner: result.inner, labels: sheets.map(sheet => sheet.label) };
  } finally { transform?.close(); }
}
