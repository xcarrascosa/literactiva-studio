import { hyphenateSync } from 'hyphen/es';

export type Face = 'normal' | 'bold' | 'italic' | 'boldItalic' | 'sans';
export type Measure = (s: string, f: Face, size: number) => number;
export type Span = { sceneIndex?: number; text: string; face: Face; line?: 'under' | 'strike' };
export type Block = {
  kind: 'text' | 'heading' | 'quote' | 'rule' | 'image' | 'list';
  spans: Span[];
  align?: string;
  path?: string;
};
type Fragment = Span & { width: number };
export type Row = { fragments: Fragment[]; width: number; final: boolean; offset: number };

export function blocks(html: string): Block[] {
  const template = document.createElement('template');
  template.innerHTML = html;
  const output: Block[] = [];
  let current: Block;
  function flush() {
    if (current?.spans.some(s => s.text.trim())) output.push(current);
    current = undefined;
  }
  function visit(node: Node, kind: Block['kind'], style: Omit<Span, 'text'>, align = '') {
    if (node.nodeType === Node.TEXT_NODE) {
      if (!current && !node.textContent.trim()) return;
      current ??= { kind, spans: [], align };
      current.spans.push({ ...style, text: node.textContent });
      return;
    }
    const el = node as HTMLElement;
    const tag = el.localName;
    if (tag === 'img' || tag === 'hr') {
      flush();
      output.push({ kind: tag === 'img' ? 'image' : 'rule', spans: [], path: el.getAttribute('src') });
      return;
    }
    if (tag === 'br') {
      current?.spans.push({ text: '\n', face: 'normal' });
      return;
    }
    const boundary = /^(p|h[1-6]|li|blockquote|pre|ol|ul)$/.test(tag);
    if (boundary && !(tag === 'p' && kind === 'list')) flush();
    if (tag === 'blockquote') kind = 'quote';
    if (/^h[1-6]$/.test(tag)) kind = 'heading';
    if (tag === 'li') {
      kind = 'list';
      const index = Array.from(el.parentElement.children).indexOf(el) + 1;
      current = { kind, spans: [{ text: el.parentElement.localName === 'ol' ? index + '. ' : '• ', face: 'bold' }] };
    }
    const bold = /^(strong|b)$/.test(tag) || ['bold','boldItalic'].includes(style.face) || kind === 'heading';
    const italic = /^(i|em)$/.test(tag) || ['italic','boldItalic'].includes(style.face) || kind === 'quote';
    const face = bold ? (italic ? 'boldItalic' : 'bold') : italic ? 'italic' : 'normal';
    const line = el.className === 'underline' ? 'under' : el.className === 'strike' ? 'strike' : style.line;
    const link = tag === 'a' && /^scene-(\d+)\.xhtml$/.exec(el.getAttribute('href') || '');
    const sceneIndex = link ? Number(link[1]) - 1 : style.sceneIndex;
    node.childNodes.forEach(child => visit(child, kind, { face, line, sceneIndex }, el.style?.textAlign || align));
    if (boundary) flush();
  }
  template.content.childNodes.forEach(child => visit(child, 'text', { face: 'normal' }));
  flush();
  return output;
}

// Wrap using the actual embedded font's advances. Keep style changes within a word together.
export function wrap(spans: Span[], size: number, measure: Measure, width: number,
  offset: (row: number) => number = () => 0, hyphenate = false) {
  const rows: Row[] = [];
  const space = measure(' ', 'normal', size);
  let row: Fragment[] = [];
  let used = 0;
  let word: Fragment[] = [];
  const fragment = (span: Span, text: string) => ({ ...span, text, width: measure(text, span.face, size) });
  function flush(final: boolean) {
    if (row.length || final) rows.push({ fragments: row, width: used, final, offset: offset(rows.length) });
    row = [];
    used = 0;
  }
  function append() {
    if (!word.length) return;
    let length = word.reduce((sum, f) => sum + f.width, 0);
    const room = () => width - offset(rows.length) - used - (row.length ? space : 0);
    if (length > room() && row.length) {
      const first = word[0];
      if (hyphenate && word.length === 1 && first.text.length >= 6 && first.text.length < 60 && /^\p{L}+$/u.test(first.text)) {
        const parts = (hyphenateSync(first.text) as string).split('\u00ad');
        for (let n = parts.length - 1; n > 0; n--) {
          const left = parts.slice(0, n).join('');
          const right = parts.slice(n).join('');
          const prefix = fragment(first, left + '-');
          if (left.length >= 2 && right.length >= 3 && prefix.width <= room()) {
            row.push({ text: ' ', face: 'normal', width: space }, prefix);
            used += space + prefix.width;
            word = [fragment(first, right)];
            length = word[0].width;
            break;
          }
        }
      }
      flush(false);
    }
    if (row.length) {
      row.push({ text: ' ', face: 'normal', width: space });
      used += space;
    }
    if (length <= width - offset(rows.length) - used) {
      row.push(...word);
      used += length;
    } else {
      for (const piece of word) {
        for (const char of piece.text) {
          const next = fragment(piece, char);
          if (used + next.width > width - offset(rows.length)) flush(false);
          row.push(next);
          used += next.width;
        }
      }
    }
    word = [];
  }
  for (const span of spans) {
    for (const token of span.text.normalize().split(/(\n|[^\S\n]+|\S+)/u)) {
      if (!token) continue;
      if (token.trim()) word.push(fragment(span, token));
      else {
        append();
        if (token === '\n') flush(true);
      }
    }
  }
  append();
  if (row.length) flush(true);
  return rows;
}
