import { saveAs } from 'file-saver';
import type { Project } from '@/types/project';
import { libraryTitle } from '@/types/project';
import { makeProjectFile } from './projectFile';

export const desktop = document.querySelector('meta[name="literactiva-desktop"]') !== null;

export const safeName = (title: string) => title.replace(/[^\p{L}\p{N}._-]+/gu,'_').slice(0,120).replace(/^[._]+|[._]+$/g, '') || 'Librojuego';

interface FilePicker {
  showSaveFilePicker: (options: { suggestedName: string; types: { description: string; accept: Record<string, string[]> }[] }) => Promise<FileSystemFileHandle>;
}

// Always ask the writer for the destination. Never overwrite an earlier backup silently.
export async function saveBookFile(book: Project) {
  const name = safeName(libraryTitle(book)) + '.literactiva';
  const picker = window as Window & Partial<FilePicker>;
  const handle = desktop && picker.showSaveFilePicker && await picker.showSaveFilePicker({
    suggestedName: name, types: [{ description: 'Proyecto de Literactiva Studio', accept: { 'application/octet-stream': ['.literactiva'] } }],
  });
  const blob = new Blob([await makeProjectFile(book)], { type: 'application/octet-stream' });
  if (!handle) { saveAs(blob, name); return false; }
  const stream = await handle.createWritable();
  await stream.write(blob);
  await stream.close();
  return true;
}
