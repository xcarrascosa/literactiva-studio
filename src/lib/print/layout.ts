import {sceneLabel} from '@/lib/edition';
import { kdpLimits, margins, mm, trim, type PrintSettings } from './settings';
import { blocks, wrap, type Block, type Face, type Measure, type Row } from './text';
import type { Manuscript } from '../epub/content';

type Text = { kind: 'text'; x: number; y: number; size: number; text: string; face: Face; target?: string };
type Rule = { kind: 'rule'; x: number; end: number; y: number; gray: number };
type Picture = { kind: 'picture'; x: number; y: number; w: number; h: number; path: string };
type Link = { kind: 'link'; x: number; y: number; w: number; h: number; target: string };
export type Item = Text | Rule | Picture | Link;
export type Sheet = { label: string; items: Item[] };
export type Dimensions = Map<string, { width: number; height: number }>;

export function layout(book: Manuscript, s: PrintSettings, measure: Measure, images: Dimensions) {
  const { project } = book;
  const scenes = book.scenes.map(({ page, content, imagePath, iconPath }) => ({ page, body: blocks(content), imagePath, iconPath }));
  let count = 0;
  for (;;) {
    const result = compose(count);
    const total = result.sheets.length;
    if (margins(s, total).inner <= result.inner) return result;
    count = total;
  }

  function compose(estimate: number) {
    const { width, height } = trim(s);
    const { inner, outer, measure: column } = margins(s, estimate);
    const { theme } = s;
    const size = theme.size;
    const lh = theme.leading * size;
    const top = 56;
    const bottom = height - 52;
    const depth = bottom - top;
    const classic = theme.style === 'classic';
    const modern = theme.style === 'modern';
    const heading: Face = modern ? 'sans' : 'normal';
    const digital = s.mode === 'digital';
    const sheets: Sheet[] = [];
    const destinations = new Map<string, number>();
    const warnings = new Set<string>();
    const hints: { title: string; text: string; back: string; id: string; label: string }[] = [];
    // Reserve destinations separately from imported scene ids.
    const reserved = new Set(scenes.map(s => s.page.id));
    function extraId(id: string) {
      while (reserved.has(id)) id += '_';
      reserved.add(id);
      return id;
    }
    let sheet: Sheet;
    let left = 0;
    let y = top;
    let running = '';
    function text(value: string, x: number, baseline: number, pt: number, face: Face = 'normal', target?: string) {
      sheet.items.push({ kind: 'text', text: value, x, y: baseline, size: pt, face, target });
    }
    function center(value: string, baseline: number, pt: number, face: Face = 'normal') {
      text(value, left + (column - measure(value, face, pt)) / 2, baseline, pt, face);
    }
    function rule(at: number, x = left, end = left + column, gray = 0.55) {
      sheet.items.push({ kind: 'rule', x, end, y: at, gray });
    }
    function shorten(value: string, pt: number, font: Face, max: number) {
      if (measure(value, font, pt) <= max) return value;
      let part = value.slice(0, 100);
      while (part && measure(part + '…', font, pt) > max) part = part.slice(0, -1);
      return part + '…';
    }
    function page(label: string, folio = true, header = false) {
      sheet = { label, items: [] };
      sheets.push(sheet);
      left = sheets.length % 2 ? inner : outer;
      y = top;
      if (!folio) return;
      const number = String(sheets.length);
      const odd = sheets.length % 2;
      text(number, odd ? left + column - measure(number, 'sans', 9) : left, height - 29, 9, 'sans');
      if (header && theme.headers) {
        const name = shorten(odd ? label : project.title, 8.5, 'italic', column);
        text(name, odd ? left + column - measure(name, 'italic', 8.5) : left, 32, 8.5, 'italic');
        rule(39);
      }
    }
    const next = () => page(running, true, true);
    function ensure(space: number) {
      if (y + space > bottom && y > top) next();
    }
    function drawRow(row: Row, pt: number, x: number, span: number, alignment: string) {
      const gap = span - row.offset - row.width;
      const spaces = row.fragments.filter(f => f.text === ' ').length;
      const extra = alignment === 'justify' && !row.final && spaces && gap / spaces < pt * 0.36 ? gap / spaces : 0;
      let start = x + row.offset + (alignment === 'center' ? gap / 2 : alignment === 'right' ? gap : 0);
      for (const f of row.fragments) {
        if (f.text !== ' ') {
          text(f.text, start, y + pt, pt, f.face);
          if (digital && f.sceneIndex !== undefined && scenes[f.sceneIndex]) {
            sheet.items.push({ kind: 'link', x: start, y, w: f.width, h: pt * 1.25, target: scenes[f.sceneIndex].page.id });
            rule(y + pt * 1.12, start, start + f.width, 0);
          }
          if (f.line) rule(y + pt * (f.line === 'under' ? 1.12 : 0.7), start, start + f.width, 0);
        }
        start += f.width + (f.text === ' ' ? extra : 0);
      }
    }
    function title(value: string, pt: number, align = classic ? 'center' : 'left', face = heading) {
      const lines = wrap([{ text: value, face }], pt, measure, column);
      for (const line of lines) {
        ensure(pt * 1.3);
        drawRow(line, pt, left, column, align);
        y += pt * 1.28;
      }
    }
    function picture(path: string, before = false) {
      const img = images.get(path);
      if (!img) throw new Error('Falta una ilustración en ' + running);
      const available = bottom - y - (before ? 98 : 2 * lh + 12);
      const maxHeight = digital ? Math.min(depth * 0.72, available > depth * 0.4 ? available : depth) : depth * 0.46;
      const ratio = Math.min(column / img.width, maxHeight / img.height, digital ? 0.82 : 72 / 300);
      const w = img.width * ratio;
      const h = img.height * ratio;
      ensure(h + (before ? 98 : 2 * lh + 12));
      sheet.items.push({ kind: 'picture', path, x: left + (column - w) / 2, y, w, h });
      if (!digital && w < column * 0.45 && h < depth * 0.18) {
        warnings.add(running + ' · Ilustración pequeña. Se ha reducido para conservar 300 ppp.');
      }
      y += h + lh * 0.8;
    }
    function body(content: Block[], scene = false) {
      let opening = scene;
      let previous = '';
      for (const block of content) {
        if (block.kind === 'image') { picture(block.path); previous = ''; continue; }
        if (block.kind === 'rule') { ensure(2 * lh); rule(y + lh / 2); y += lh; continue; }
        const isHeading = block.kind === 'heading';
        const pt = isHeading ? size * 1.22 : size;
        const step = pt * theme.leading;
        const inset = ['list', 'quote'].includes(block.kind) ? size * 1.3 : 0;
        const available = column - 2 * inset;
        const spans = block.spans.map(f => ({ ...f }));
        const alignment = block.align || (theme.justify && block.kind === 'text' ? 'justify' : 'left');
        const indented = previous === 'text' && block.kind === 'text' && theme.indent && !['center', 'right'].includes(alignment);
        const first = spans[0].text.trimStart();
        const initial = opening && theme.initial && block.kind === 'text' && /^[A-ZÁÉÍÓÚÜÑ]\p{L}/u.test(first)
          && !['center','right'].includes(alignment) && spans.reduce((sum, f) => sum + f.text.length, 0) > 85 ? first[0] : '';
        const dropSize = (step + pt * 0.72) / 0.714;
        const dropWidth = initial ? measure(initial, heading, dropSize) + 1.5 : 0;
        if (initial) spans[0].text = first.slice(1);
        const rows = wrap(spans, pt, measure, available, i => initial && i < 2 ? dropWidth : indented && i === 0 ? pt * 1.35 : 0, alignment === 'justify');
        if (isHeading) y += step * 0.5;
        ensure((initial ? Math.min(rows.length, 3) : isHeading ? rows.length + 2 : Math.min(rows.length, 2)) * step);
        if (initial) text(initial, left, y + step + pt, dropSize, heading);
        let from = 0;
        while (from < rows.length) {
          const capacity = Math.floor((bottom - y) / step);
          const remaining = rows.length - from;
          if (capacity < Math.min(2, remaining) || (capacity === 2 && remaining === 3)) {
            next();
            continue;
          }
          const take = capacity === remaining - 1 ? capacity - 1 : Math.min(remaining, capacity);
          for (const row of rows.slice(from, from + take)) {
            drawRow(row, pt, left + inset, available, alignment);
            y += step;
          }
          from += take;
        }
        if (!theme.indent || block.kind !== 'text') y += step * 0.42;
        opening = false;
        previous = block.kind;
      }
    }
    function referenceLayout(label: string, index: boolean, icon?: string) {
      const pt = index ? 10 : Math.max(10, size - 0.5);
      const step = pt * 1.38;
      const reserve = 52;
      const inset = icon ? 30 : 0;
      const span = column - reserve - inset;
      const lines = wrap([{ text: label, face: index ? 'normal' : 'bold' }], pt, measure, span);
      return { pt, step, inset, span, lines, height: lines.length * step + 18 };
    }
    function reference(label: string, target: string, index = false, icon?: string) {
      const { pt, step, inset, span, lines, height } = referenceLayout(label, index, icon);
      if (!lines.length) return;
      ensure(Math.min(depth, height));
      let i = 0;
      while (i < lines.length) {
        ensure(step + 18);
        const start = y;
        rule(y, left, left + column, index ? 0.78 : 0.48);
        y += 7;
        if (icon) {
          const image = images.get(icon);
          const scale = Math.min(20 / image.width, 20 / image.height);
          sheet.items.push({kind:'picture', path: icon, x: left, y: start + 4, w: image.width * scale, h: image.height * scale});
        }
        const take = Math.max(1, Math.floor((bottom - y - 6) / step));
        const chunk = lines.slice(i, i + take);
        for (const line of chunk) {
          drawRow(line, pt, left + inset, span, 'left');
          y += step;
        }
        text('', left + column, y - step + pt, 9, 'sans', target);
        y += 6;
        if (digital) sheet.items.push({ kind: 'link', x: left, y: start, w: column, h: y - start, target });
        i += chunk.length;
      }
    }

    if (digital) {
      page('Cubierta', false);
      const scale = Math.min(width / book.cover.width, height / book.cover.height);
      const w = book.cover.width * scale, h = book.cover.height * scale;
      sheet.items.push({ kind: 'picture', path: 'cover', x: (width - w) / 2, y: (height - h) / 2, w, h });
    }
    running = 'Portadilla';
    page(running, false);
    y = height * 0.24;
    center('L I B R O J U E G O', y, 9, 'sans');
    y += 26;
    title(project.title, Math.min(32, column / 9), 'center');
    y += 16;
    rule(y, left + column * 0.4, left + column * 0.6, 0);
    y += 18;
    title(project.author, 14, 'center', 'italic');
    if (digital && project.description) {
      y += lh * 1.5;
      body([{kind:'text', spans:[{ text: project.description, face:'normal' }]}]);
    }
    running = 'Créditos';
    page(running, false);
    if (book.credits) {
      title('Créditos', 17);
      y += lh;
      body(blocks(book.credits));
    }
    running = 'Cómo jugar';
    const instructions = [{ text: 'Elige una opción al final de cada escena y ve a la página indicada. Puedes marcar tu recorrido para probar otros caminos en la próxima partida.', face: 'normal' as const }];
    const lines = wrap(instructions, size, measure, column, undefined, theme.justify).length;
    const required = 50 + (lines + (theme.indent ? 2 : 2.5)) * lh;
    y = Math.max(y + lh, bottom - Math.max(9 * lh, required));
    ensure(required);
    title(running, 16);
    y += 8;
    body([{ kind: 'text', spans: instructions }]);
    y += lh;
    reference('Empezar la aventura', scenes[0].page.id);
    if (!digital && sheets.length % 2) page('Verso de cortesía', false);

    for (const { page: scene, body: story, imagePath, iconPath } of scenes) {
      running = scene.unnumbered ? scene.title : sceneLabel(project,scene.number) + (scene.title ? ' · ' + scene.title : '');
      page(running);
      destinations.set(scene.id, sheets.length);
      if (scene.image?.position === 'before-title') picture(imagePath, true);
      const label = project.settings.prefix===undefined ? 'ESCENA  /  ' + String(scene.number).padStart(2, '0') : sceneLabel(project,scene.number);
      if (!scene.unnumbered) {
        if (classic) center(label, y + 11, 12, 'sans');
        else text(label, left, y + 11, 12, 'sans');
        y += 17;
      }
      title(scene.title, modern ? 22 : classic ? 24 : 18);
      y += lh;
      if (scene.image?.position === 'after-title') picture(imagePath);
      body(story, true);
      if (scene.image?.position === 'end-of-text') picture(imagePath);
      y += lh * 0.85;
      if (scene.isEnding) {
        ensure(76);
        center(scene.category === 'death' ? 'Has muerto' : scene.category === 'checkpoint' ? 'Continuará' : 'Fin', y + 15, 16, 'italic');
        y += 32;
        reference('Volver a empezar', scenes[0].page.id);
      } else {
        if (!scene.choices.length && !story.some(b => b.spans.some(span => span.sceneIndex !== undefined))) warnings.add(running + ' · No tiene decisiones ni está marcada como final.');
        if (scene.choices.length > 1 || scene.hint?.text.trim()) {
          const hintHeight = scene.hint?.text.trim() ? referenceLayout(scene.hint.label || 'Pista', false).height : 0;
          const group = scene.choices.reduce((h, c) => h + referenceLayout(c.text, false, iconPath).height, hintHeight);
          ensure(group <= depth ? group : 2 * (lh + 16));
        }
        for (const choice of scene.choices) reference(choice.text, choice.targetPageId, false, iconPath);
      }
      if (scene.hint?.text.trim()) {
        const id = extraId('hint-' + hints.length);
        const back = extraId('back-' + hints.length);
        const title = scene.hint.label || 'Pista';
        reference(title, id);
        destinations.set(back, sheets.length);
        hints.push({ title, text: scene.hint.text, id, back, label: running });
      }
      if (s.journal) {
        page('Cuaderno · ' + running);
        title('Diario de ruta', 19);
        y += 8;
        center(sceneLabel(project,scene.number), y + 10, 9, 'sans');
        y += 32;
        for (const field of ['Pistas y personajes', 'Objetos y recursos', 'Mi decisión y la página de destino']) {
          text(field, left, y + 10, 10, 'bold');
          y += 12;
          const rows = Math.floor((depth - 160) / 60);
          for (let k = 0; k < rows; k++) { y += 20; rule(y, left, left + column, 0.68); }
          y += 19;
        }
      }
    }
    if (hints.length) {
      running = 'Pistas';
      page(running);
      title(running, 20);
      y += lh;
      for (const hint of hints) {
        const lines = wrap([{text:hint.text, face:'normal'}], size, measure, column).length;
        ensure((lines + 5) * lh);
        destinations.set(hint.id, sheets.length);
        title(hint.title, 13, 'left', 'bold');
        y += 5;
        body([{kind:'text', spans:[{text:hint.text, face:'normal'}]}]);
        y += 6;
        reference('Volver a ' + hint.label, hint.back, true);
        y += lh;
      }
    }
    if (theme.index !== 'none') {
      running = 'Índice de escenas';
      page(running);
      title(running, 20);
      y += 16;
      for (const { page: scene } of scenes) {
        reference(scene.unnumbered ? scene.title : sceneLabel(project,scene.number) + (theme.index === 'titles' && scene.title ? '   ·   ' + scene.title : ''), scene.id, true);
      }
    }
    if (!digital && sheets.length % 2) page('Verso de cortesía', false);
    for (const sheet of sheets) {
      for (const item of sheet.items) {
        if (item.kind !== 'text' || !item.target) continue;
        const n = destinations.get(item.target);
        if (!n) throw new Error('Destino desconocido en ' + sheet.label);
        item.text = 'p. ' + n;
        item.x -= measure(item.text, item.face, item.size);
      }
    }
    const { minimum, maximum, spine } = kdpLimits(s.paper, sheets.length);
    if (s.mode === 'kdp' && (sheets.length < minimum || sheets.length > maximum)) {
      warnings.add('Este interior tiene ' + sheets.length + ' páginas. KDP admite de ' + minimum + ' a ' + maximum + ' para este papel. Descarga una prueba o revisa el contenido.');
    }
    return { sheets, width, height, inner, outer, destinations, warnings: [...warnings], spine: s.mode === 'kdp' ? spine : s.spine * mm };
  }
}
