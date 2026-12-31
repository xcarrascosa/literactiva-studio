import type { BookPage, Project } from '@/types/project';
import { provisionalTitle } from './edition';
import { refreshReferences } from './sceneReferences';

export type Slot = Pick<BookPage, 'id' | 'number' | 'pinned'>;

export function numberingError(slots: Slot[]) {
  if (!slots.length) return 'Añade una escena para numerar el libro.';
  if (slots.some(s => !Number.isSafeInteger(s.number) || s.number < 1))
    return 'Usa números enteros positivos.';
  if (new Set(slots.map(s => s.number)).size !== slots.length)
    return 'Hay números repetidos. Asigna un número libre o vuelve a numerar.';
  if (slots[0].number !== 1) return 'La escena inicial debe tener el número 1.';
  return '';
}

// Keep the opening scene first. Reserve locked numbers even across gaps.
export function distribute(slots: Slot[], shuffle = false, random = Math.random) {
  const fixed = new Set([1]);
  const free: number[] = [];
  let n = 2;
  for (const slot of slots.slice(1)) {
    if (slot.pinned) fixed.add(slot.number);
  }
  for (const slot of slots.slice(1)) {
    if (!slot.pinned) {
      while (fixed.has(n)) n++;
      free.push(n++);
    }
  }
  if (shuffle) {
    for (let i = free.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [free[i], free[j]] = [free[j], free[i]];
    }
    const movable = slots.slice(1).filter(s => !s.pinned);
    if (free.length > 1 && movable.every((s, i) => s.number === free[i])) {
      [free[0], free[1]] = [free[1], free[0]];
    }
  }
  let index = 0;
  return slots.map((s, i) => ({ ...s, number: !i ? 1 : s.pinned ? s.number : free[index++] }));
}

export function setOpening(slots: Slot[], id: string) {
  const chosen = slots.find(s => s.id === id);
  if (!chosen || chosen.pinned || chosen === slots[0]) return slots;
  return [{ ...chosen, number: 1 }, ...slots.filter(s => s !== chosen).map(s =>
    s === slots[0] ? { ...s, number: chosen.number, pinned: false } : s)];
}

export function renumber(book: Project, slots: Slot[]) {
  const numbered = book.pages.filter(page => !page.unnumbered);
  const plan = new Map(slots.map(s => [s.id, s]));
  if (numberingError(slots) || slots.length !== numbered.length || numbered.some(p => !plan.has(p.id)))
    throw new Error('Revisa la numeración de las escenas.');
  const pages = numbered.map(page => {
    const { number, pinned } = plan.get(page.id);
    return {
      ...page, number,
      choices: page.choices.map(choice => {
        const target = plan.get(choice.targetPageId);
        return choice.automaticLabel && target ? { ...choice, text: 'Escena ' + target.number } : choice;
      }),
      pinned: pinned || undefined,
      title: provisionalTitle(page) ? 'Escena ' + number : page.title,
    };
  }).sort((a, b) => a.number - b.number);
  // Keep the front matter and interludes in place, outside the shuffle.
  const used = new Set(slots.map(s => s.number));
  let i = 0, spare = 1;
  const ordered = book.pages.map(page => {
    if (!page.unnumbered) return pages[i++];
    if (!used.has(page.number)) { used.add(page.number); return page; }
    while (used.has(spare)) spare++;
    used.add(spare);
    return { ...page, number: spare++ };
  });
  return { ...book, pages: refreshReferences(ordered) };
}
