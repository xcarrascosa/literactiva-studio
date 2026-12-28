import type {Edition,Project} from '@/types/project';
export function edition(book:Project,format:Edition) {
  return {...book,cover:book.settings.covers?.[format]??book.cover};
}
export function sceneLabel(book:Project,n:number) {
  return [(book.settings.prefix??'Escena').trim(),String(n)].filter(Boolean).join(' ');
}
