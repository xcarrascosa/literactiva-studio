import { updateBookDetails } from '@/lib/edition';
import 'fake-indexeddb/auto';
import { deleteDB, openDB } from 'idb';
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, it, expect, vi } from 'vitest';
import { createDefaultProject, createDefaultPage } from '@/types/project';
import { openLibrary, RevisionConflict } from '@/lib/projectStorage';
import { arrangeScenes, validateProject, routes, getProjectStats } from '@/lib/validation';
import { previewText } from '@/lib/web/assets';
import { useProjectStore, ProjectProvider } from '@/stores/ProjectProvider';

const book = () => createDefaultProject('Viaje', 'Ana', '', 'Aventura');
beforeEach(async () => {
  localStorage.clear();
  await deleteDB('literactiva');
});

it('upgrades a v1 library and imports old snapshots only once', async () => {
  const project = book();
  const id = project.id;
  const db = await openDB('literactiva', 1, { upgrade(db) {
    db.createObjectStore('books', { keyPath: 'project.id' });
    db.createObjectStore('flags');
  } });
  await db.put('books', { project, revision: 3 });
  await db.put('flags', true, 'migrated');
  db.close();
  const prefix = 'literactiva-snapshots-' + id;
  localStorage.setItem(prefix, JSON.stringify([{ id: 'old', timestamp: '2025-01-01' }]));
  localStorage.setItem(prefix + '-data-old', JSON.stringify({ ...project, title: 'Original' }));
  const library = await openLibrary();
  expect(await library.latest(id)).toEqual(project);
  expect(await library.history(id)).toHaveLength(1);
  expect((await library.version(id, 'old')).title).toBe('Original');
  await library.deleteVersion(id, 'old');
  expect(await library.history(id)).toEqual([]);
  expect(localStorage.getItem(prefix + '-data-old')).toBeTruthy();
  library.close();
});

it('caps histories independently and deletes version data with its project', async () => {
  const a = book(), b = book();
  const db = await openLibrary();
  await db.write(a.id, a);
  await db.write(b.id, b);
  const [first] = await db.snapshot(a);
  for (let i = 0; i < 20; i++) await db.snapshot(a);
  const [last] = await db.snapshot(b);
  expect(await db.history(a.id)).toHaveLength(20);
  await expect(db.version(a.id, first.id)).rejects.toThrow();
  expect(await db.history(b.id)).toHaveLength(1);
  await db.write(b.id, null);
  await expect(db.version(b.id, last.id)).rejects.toThrow();
  await expect(db.snapshot(b)).rejects.toBeInstanceOf(RevisionConflict);
  expect(await db.history(b.id)).toHaveLength(0);
  db.close();
});

it('records the latest text while the history panel is closed and protects restore with a backup', async () => {
  const { result, unmount } = renderHook(useProjectStore, { wrapper: ProjectProvider });
  await waitFor(() => expect(result.current).toBeTruthy());
  const interval = vi.spyOn(window, 'setInterval');
  try {
    await act(async () => {
      result.current.createProject('Original', '', '', 'Aventura');
      await result.current.saveNow();
    });
    const scene = result.current.selectedPageId;
    act(() => result.current.updatePage(scene, { content: '<p>La torre</p><p>azul</p>' }));
    const tick = interval.mock.calls.find(([, ms]) => ms === 600000)?.[0] as () => Promise<void>;
    await act(async () => { await tick(); });
    expect(result.current.snapshots).toHaveLength(1);
    expect(result.current.snapshots[0]).toMatchObject({ auto: true, wordCount: 3 });
    await act(async () => { await tick(); });
    expect(result.current.snapshots).toHaveLength(1);
    act(() => result.current.updatePage(scene, { content: 'Otro texto' }));
    await act(async () => result.current.restoreSnapshot(result.current.snapshots[0].id));
    expect(result.current.snapshots).toHaveLength(2);
    expect(result.current.currentProject.pages[0].content).toContain('torre');
    act(() => result.current.undo());
    expect(result.current.currentProject.pages[0].content).toBe('Otro texto');
    await act(async () => { await result.current.closeProject(); });
  } finally { unmount(); interval.mockRestore(); }
});

it('stops restoring when another tab has changed the book', async () => {
  const { result, unmount } = renderHook(useProjectStore, { wrapper: ProjectProvider });
  await waitFor(() => expect(result.current).toBeTruthy());
  await act(async () => {
    result.current.createProject('Original', '', '', 'Aventura');
    await result.current.createSnapshot();
    result.current.updateProjectTitle('Mi texto');
    await result.current.saveNow();
  });
  const external = await openLibrary();
  const [p] = external.projects;
  await external.write(p.id, { ...p, title: 'Otra pestaña' });
  await act(async () => result.current.restoreSnapshot(result.current.snapshots[0].id));
  expect(result.current.currentProject.title).toBe('Mi texto');
  expect((await external.latest(p.id)).title).toBe('Otra pestaña');
  external.close();
  unmount();
});

it('ignores dormant choices on endings and identifies unreachable islands and loops without exits', () => {
  const project = book();
  const [start, end, a, b] = [1,2,3,4].map(n => createDefaultPage(n, 0, 0));
  project.pages = [start, end, a, b];
  const go = (targetPageId: string) => ({ id: targetPageId, text: 'Avanzar', targetPageId });
  start.choices = [go(end.id)];
  end.isEnding = true;
  end.choices = [go(a.id), { id: 'unused', text: '', targetPageId: null }];
  a.choices = [go(b.id)];
  b.choices = [go(a.id)];
  const arranged = arrangeScenes(project.pages);
  expect(arranged.map(p => p.id)).toEqual(project.pages.map(p => p.id));
  expect(arranged[2].position.y).toBeGreaterThan(arranged[1].position.y);
  expect(arranged[2].position.x).not.toEqual(arranged[3].position.x);
  expect(arranged[0].choices).toBe(start.choices);
  const issues = validateProject(project);
  expect(issues.filter(i => i.category === 'orphan')).toHaveLength(2);
  expect(issues.filter(i => i.type === 'error')).toHaveLength(0);
  expect(getProjectStats(project)).toMatchObject({ reachable: 2, totalChoices: 3 });
  start.choices.push(go(a.id));
  expect(validateProject(project).some(i => i.category === 'loop' && i.type === 'warning')).toBe(true);
  b.choices.push(go(end.id));
  expect(validateProject(project).some(i => i.category === 'loop' && i.type === 'info')).toBe(true);
});

it('checks very long chains without recursive traversal', () => {
  const pages = Array.from({ length: 12000 }, (_, i) => ({ ...createDefaultPage(i + 1, 0, 0), id: String(i),
    choices: [{ id: 'next', text: 'Ir', targetPageId: String(i+1) }], isEnding: i === 11999 }));
  const result = routes(pages);
  expect(result.reachable.size).toBe(12000);
  expect(result.canFinish.size).toBe(12000);
});

it('uses only supported rich text in the local preview', () => {
  const html = previewText('<h1>Inicio</h1><p class="extra"><strong>Bien</strong></p><iframe></iframe>', 'Inicio');
  expect(html).toBe('<p><strong>Bien</strong></p>');
});

it('distinguishes imported copies without renaming the book or cover', async () => {
  const { result, unmount } = renderHook(useProjectStore, { wrapper: ProjectProvider });
  await waitFor(() => expect(result.current).toBeTruthy());
  const original = book();
  for (const copy of [undefined, 1, 2]) {
    await act(async () => {
      const imported = result.current.importProject(JSON.stringify(original));
      expect(imported.title).toBe(original.title);
      expect(imported.cover.titleText).toBe(original.cover.titleText);
      expect(imported.metadata.libraryCopy).toBe(copy);
      await result.current.closeProject();
    });
  }
  expect(result.current.projects).toHaveLength(3);
  unmount();
});

it('detects repeated scene numbers even if the linked IDs are valid', () => {
  const project = book();
  const end = createDefaultPage(1, 200, 300);
  end.isEnding = true;
  end.category = 'ending';
  project.pages.push(end);
  for (const p of project.pages) p.content = '<p>Texto</p>';
  project.pages[0].choices = [{id:'a', text:'Seguir', targetPageId:end.id}];
  expect(validateProject(project)).toMatchObject([{type:'error',category:'structure',pageId:end.id}]);
});

it('syncs inherited cover text without replacing editorial overrides', () => {
  const project = book();
  project.settings.covers = {
    kdp: {...project.cover, titleText: 'Edición especial'},
    epub: {...project.cover, authorText: 'Otra firma'},
  };
  const updated = updateBookDetails(project, {title:'La isla', author:'Inés'});
  expect(updated.cover).toMatchObject({titleText:'La isla',authorText:'Inés'});
  expect(updated.settings.covers.kdp).toMatchObject({titleText:'Edición especial',authorText:'Inés'});
  expect(updated.settings.covers.epub).toMatchObject({titleText:'La isla',authorText:'Otra firma'});
  expect(project.cover.titleText).toBe('Viaje');
  expect(project.settings.covers.kdp.authorText).toBe('Ana');
});
