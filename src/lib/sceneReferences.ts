import type { BookPage } from '@/types/project';

// Only the id is authoritative. The visible number is a readable fallback in
// old versions and is refreshed after a change of numbering or a deletion.
const cached = new WeakMap<BookPage, { html: string; links: string[] }>();
export function pageReferences(page: BookPage) {
  const prior = cached.get(page);
  if (prior?.html === page.content) return prior.links;
  const links = references(page.content);
  cached.set(page, { html: page.content, links });
  return links;
}

export function references(html: string) {
  if (!html.includes('data-scene-ref')) return [];
  const root = document.createElement('template');
  root.innerHTML = html;
  return Array.from(root.content.querySelectorAll('span[data-scene-ref]'), el => el.getAttribute('data-scene-ref'));
}

export function refreshReferences(pages: BookPage[], resolve = (id: string) => id) {
  const numbers = new Map(pages.map(page => [page.id, page.number]));
  return pages.map(page => {
    if (!page.content.includes('data-scene-ref')) return page;
    const root = document.createElement('template');
    root.innerHTML = page.content;
    for (const ref of root.content.querySelectorAll('span[data-scene-ref]')) {
      const id = resolve(ref.getAttribute('data-scene-ref'));
      ref.setAttribute('data-scene-ref', id);
      ref.textContent = String(numbers.get(id) ?? '?');
    }
    return { ...page, content: root.innerHTML };
  });
}

export function sceneIndex(pages: BookPage[]) {
  return new Map(pages.map((page, index) => [page.id, { number: page.number, index }]));
}

export function outgoing(page: BookPage) {
  const choices = page.isEnding ? [] : page.choices.map(c => c.targetPageId);
  return [...choices, ...pageReferences(page)].filter(Boolean);
}
