import { openDB, type DBSchema } from 'idb';
import type { Project } from '@/types/project';
import { parseProject } from './projectFile';

interface Library extends DBSchema {
  books: { key: string; value: { project: Project; revision: number } };
  flags: { key: string; value: boolean };
}

export class RevisionConflict extends Error {}

export function legacyData() {
  return localStorage.getItem('literactiva-projects') ?? localStorage.getItem('librojuego-projects');
}

export async function openLibrary() {
  const db = await openDB<Library>('literactiva', 1, {
    upgrade(database) {
      database.createObjectStore('books', { keyPath: 'project.id' });
      database.createObjectStore('flags');
    },
  });
  // Commit the migration marker and every book together, even across simultaneous launches.
  try {
    if (!await db.get('flags', 'migrated')) {
      const raw = legacyData();
      const projects: Project[] = raw ? JSON.parse(raw).map(parseProject) : [];
      const tx = db.transaction(['books', 'flags'], 'readwrite');
      if (!await tx.objectStore('flags').get('migrated')) {
        await Promise.all([
          ...projects.map(project => tx.objectStore('books').add({ project, revision: 1 })),
          tx.objectStore('flags').put(true, 'migrated'),
          tx.done,
        ]);
      } else await tx.done;
    }
    const records = await db.getAll('books');
    const revisions = new Map(records.map(row => [row.project.id, row.revision]));
    return {
      projects: records.map(row => row.project),
      close: () => db.close(),
      async write(id: string, project: Project | null) {
        const tx = db.transaction('books', 'readwrite');
        const row = await tx.store.get(id);
        if (row?.revision !== revisions.get(id)) {
          await tx.done;
          throw new RevisionConflict();
        }
        const revision = (row?.revision ?? 0) + 1;
        await Promise.all([project ? tx.store.put({ project, revision }) : tx.store.delete(id), tx.done]);
        if (project) revisions.set(id, revision);
        else revisions.delete(id);
      },
    };
  } catch (error) {
    db.close();
    throw error;
  }
}
