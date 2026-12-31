import type {BookPage, CoverConfig, Edition, Project} from '@/types/project';
// Older projects stored a generated heading literally, e.g. "Escena 2".
// Keep it editable in the manuscript but do not print the number twice.
export function provisionalTitle(page: BookPage) {
  return !page.titleEdited && page.title === 'Escena ' + page.number;
}

export function choiceLabel(text: string, target?: BookPage) {
  return text.replace(/\{n\}/g, () => target ? (target.unnumbered ? target.title : String(target.number)) : '?');
}

export function edition(book: Project, format: Edition): Project {
  const targets = new Map(book.pages.map(page => [page.id, page]));
  const pages = book.pages.map(page => {
    const copy = { ...page };
    copy.choices = page.choices.map(choice => ({
      ...choice, text: choiceLabel(choice.text, targets.get(choice.targetPageId)),
    }));
    if (provisionalTitle(page) && !page.unnumbered) copy.title = '';
    delete copy.notes;
    delete copy.reviewed;
    delete copy.zone;
    delete copy.pinned;
    return copy;
  });
  return {...book, pages, cover: book.settings.covers?.[format] ?? book.cover};
}
export function sceneLabel(book:Project,n:number) {
  return [(book.settings.prefix??'Escena').trim(),String(n)].filter(Boolean).join(' ');
}

// Follow changes to the book while keeping deliberately different cover text.
export function updateBookDetails(book: Project, changes: Partial<Pick<Project, 'title' | 'author'>>) {
  const sync = (c: CoverConfig): CoverConfig => ({
    ...c,
    titleText: c.titleText === book.title ? changes.title ?? c.titleText : c.titleText,
    authorText: c.authorText === book.author ? changes.author ?? c.authorText : c.authorText,
  });
  const settings = { ...book.settings };
  if (settings.covers) {
    settings.covers = Object.fromEntries(
      Object.entries(settings.covers).map(([format, cover]) => [format, sync(cover)]),
    );
  }
  return { ...book, ...changes, cover: sync(book.cover), settings };
}
