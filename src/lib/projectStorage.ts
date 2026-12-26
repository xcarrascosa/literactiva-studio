import { openDB, type DBSchema } from 'idb';
import type { Project } from '@/types/project';
import { parseProject } from './projectFile';
import { plainText } from './sceneSearch';

export const MAX_SNAPSHOTS = 20;
export interface Snapshot {
  id: string;
  timestamp: string;
  title: string;
  pageCount: number;
  wordCount: number;
  auto: boolean;
}

interface Library extends DBSchema {
  books: { key: string; value: { project: Project; revision: number } };
  flags: { key: string; value: boolean };
  histories: { key: string; value: Snapshot[] };
  versions: { key: [string, string]; value: Project };
}

export class RevisionConflict extends Error {}

export function legacyData() {
  return localStorage.getItem('literactiva-projects') ?? localStorage.getItem('librojuego-projects');
}

function describe(project: Project, auto: boolean): Snapshot {
  return {
    id: crypto.randomUUID?.() || Date.now() + '-' + Math.random(),
    timestamp: new Date().toISOString(), title: project.title, pageCount: project.pages.length, auto,
    wordCount: project.pages.reduce((sum, page) => sum + (plainText(page.content).match(/\S+/g)?.length ?? 0), 0),
  };
}

export async function openLibrary(blocked?: () => void) {
  const db = await openDB<Library>('literactiva', 2, {
    upgrade(database, oldVersion) {
      if (oldVersion < 1) {
        database.createObjectStore('books', { keyPath: 'project.id' });
        database.createObjectStore('flags');
      }
      database.createObjectStore('histories');
      database.createObjectStore('versions');
    },
    blocked,
    blocking() { db.close(); },
  });

  // Copy older localStorage versions on demand. An empty index is also a
  // migration marker, so deleting a version never resurrects it on reload.
  async function history(id: string) {
    const saved = await db.get('histories', id);
    if (saved) return saved;
    const prefix = 'literactiva-snapshots-' + id;
    const raw = localStorage.getItem(prefix);
    if (!raw) return [];
    const snapshots: Snapshot[] = JSON.parse(raw);
    const entries = snapshots.slice(0, MAX_SNAPSHOTS).flatMap(s => {
      const data = localStorage.getItem(prefix + '-data-' + s.id);
      if (!data) return [];
      const project = parseProject(JSON.parse(data));
      return [{ snapshot: { ...describe(project, !!s.auto), id: s.id, timestamp: s.timestamp }, project }];
    });
    const tx = db.transaction(['histories', 'versions'], 'readwrite');
    const previous = await tx.objectStore('histories').get(id);
    if (previous) { await tx.done; return previous; }
    const list = entries.map(e => e.snapshot);
    await Promise.all([
      ...entries.map(e => tx.objectStore('versions').put(e.project, [id, e.snapshot.id])),
      tx.objectStore('histories').put(list, id), tx.done,
    ]);
    return list;
  }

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
      history,
      async latest(id: string) {
        const row = await db.get('books', id);
        if (!row) throw new RevisionConflict();
        revisions.set(id, row.revision);
        return row.project;
      },
      async snapshot(project: Project, auto = false) {
        const { id } = project;
        await history(id);
        const snapshot = describe(project, auto);
        const tx = db.transaction(['books', 'histories', 'versions'], 'readwrite');
        const index = tx.objectStore('histories');
        const versions = tx.objectStore('versions');
        const row = await tx.objectStore('books').get(id);
        if (!row || row.revision !== revisions.get(id)) {
          await tx.done;
          throw new RevisionConflict();
        }
        const list = [snapshot, ...(await index.get(id) ?? [])];
        const kept = list.slice(0, MAX_SNAPSHOTS);
        await Promise.all([
          ...list.slice(MAX_SNAPSHOTS).map(s => versions.delete([id, s.id])),
          versions.add(project, [id, snapshot.id]), index.put(kept, id), tx.done,
        ]);
        return kept;
      },
      async version(id: string, versionId: string) {
        const project = parseProject(await db.get('versions', [id, versionId]));
        if (project.id !== id) throw new Error('La versión pertenece a otro proyecto.');
        return project;
      },
      async deleteVersion(id: string, versionId: string) {
        const tx = db.transaction(['histories', 'versions'], 'readwrite');
        const index = tx.objectStore('histories');
        const kept = (await index.get(id) ?? []).filter(s => s.id !== versionId);
        await Promise.all([tx.objectStore('versions').delete([id, versionId]), index.put(kept, id), tx.done]);
        return kept;
      },
      async write(id: string, project: Project | null) {
        if (project && id !== project.id) throw new Error('Identificador de libro incorrecto.');
        const tx = db.transaction(['books', 'histories', 'versions'], 'readwrite');
        const books = tx.objectStore('books');
        const row = await books.get(id);
        if (row?.revision !== revisions.get(id)) {
          await tx.done;
          throw new RevisionConflict();
        }
        if (project) {
          const revision = (row?.revision ?? 0) + 1;
          await Promise.all([books.put({ project, revision }), tx.done]);
          revisions.set(id, revision);
        } else {
          const index = tx.objectStore('histories');
          const list = await index.get(id) ?? [];
          await Promise.all([books.delete(id), index.delete(id),
            ...list.map(s => tx.objectStore('versions').delete([id, s.id])), tx.done]);
          revisions.delete(id);
        }
      },
    };
  } catch (error) {
    db.close();
    throw error;
  }
}
