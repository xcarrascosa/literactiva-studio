import type { BookPage } from '@/types/project';

export function plainText(html: string) {
  const template = document.createElement('template');
  template.innerHTML = html.replace(/<\/(p|li|h[1-6])>|<br\s*\/?>/gi, ' ');
  return template.content.textContent?.trim() ?? '';
}

function normalize(text: string) {
  return text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

export function searchScenes(pages: BookPage[], query: string) {
  const term = normalize(query.trim());
  if (!term) return pages;
  if (/^#?\d+$/.test(term)) return pages.filter(page => page.number === Number(term.replace('#', '')));
  return pages.filter(page => normalize(page.title).includes(term) || normalize(page.zone || '').includes(term)
    || page.choices.some(choice => normalize(choice.text).includes(term))
    || normalize(plainText(page.content)).includes(term));
}
