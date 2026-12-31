import type { BookPage } from '@/types/project';

// Suggestions only. Never reinterpret an unmarked number without the author's
// approval. Skip ambiguous destinations, existing links and code fragments.
const phrase = /\b(?:(?:ve|pasa|salta|vuelve|dirígete|continúa)\s+al?\s+|(?:escena|sección|apartado|párrafo|opción)\s+)(?:n[º°.]?\s*|#)?([1-9]\d*)\b/giu;
export interface Suggestion { key: string; source: number; context: string; target: BookPage }

export function writtenReferences(pages: BookPage[], selected = new Set<string>()) {
  const targets = new Map<number, BookPage | null>();
  for (const page of pages) if (!page.unnumbered) targets.set(page.number, targets.has(page.number) ? null : page);
  const suggestions: Suggestion[] = [];
  const updated = pages.map((page, i) => {
    if (!page.content.match(phrase)) return page;
    const template = document.createElement('template');
    template.innerHTML = page.content;
    const walker = document.createTreeWalker(template.content, NodeFilter.SHOW_TEXT);
    const texts: Text[] = [];
    while (walker.nextNode()) texts.push(walker.currentNode as Text);
    let changed = false;
    texts.forEach((text, j) => {
      if (text.parentElement?.closest('a,code,pre,script,style,[data-scene-ref]')) return;
      const value = text.data;
      // Replace from right to left so earlier character offsets remain valid.
      const replacements: { start: number; target: BookPage }[] = [];
      for (const match of value.matchAll(phrase)) {
        const target = targets.get(Number(match[1]));
        if (!target) continue;
        const key = [i, j, match.index].join('-');
        const end = match.index + match[0].length;
        suggestions.push({ key, source: page.number, target, context: value.slice(Math.max(0, match.index - 25), end + 20) });
        if (selected.has(key)) replacements.push({ start: end - match[1].length, target });
      }
      for (const { start, target } of replacements.reverse()) {
        const ref = document.createElement('span');
        ref.dataset.sceneRef = target.id;
        ref.textContent = String(target.number);
        const digits = text.splitText(start);
        digits.splitText(ref.textContent.length);
        digits.replaceWith(ref);
        changed = true;
      }
    });
    return changed ? { ...page, content: template.innerHTML } : page;
  });
  return { suggestions, pages: updated };
}
