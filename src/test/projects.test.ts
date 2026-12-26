import 'fake-indexeddb/auto';
import { deleteDB } from 'idb';
import { beforeEach, expect, it } from 'vitest';
import { createDefaultProject } from '@/types/project';
import { openLibrary, RevisionConflict } from '@/lib/projectStorage';
import { makeProjectFile, readProjectFile } from '@/lib/projectFile';

const book = () => createDefaultProject('El bosque', 'Mar', '', 'Aventura');

beforeEach(async () => {
  localStorage.clear();
  await deleteDB('literactiva');
});

it('migrates once, preserves the original and never resurrects deleted books', async () => {
  const project = book();
  const raw = JSON.stringify([project]);
  localStorage.setItem('librojuego-projects', raw);
  const library = await openLibrary();
  expect(library.projects).toEqual([project]);
  await library.write(project.id, null);
  library.close();
  const reopened = await openLibrary();
  expect(reopened.projects).toEqual([]);
  expect(localStorage.getItem('librojuego-projects')).toEqual(raw);
  reopened.close();
});

it('can retry a migration after invalid input without losing the source', async () => {
  localStorage.setItem('literactiva-projects', 'invalid');
  await expect(openLibrary()).rejects.toThrow();
  expect(localStorage.getItem('literactiva-projects')).toBe('invalid');
  const project = book();
  localStorage.setItem('literactiva-projects', JSON.stringify([project]));
  const library = await openLibrary();
  expect(library.projects).toEqual([project]);
  library.close();
});

it('rejects stale changes and deletions from another tab', async () => {
  const project = book();
  const a = await openLibrary();
  await a.write(project.id, project);
  const b = await openLibrary();
  await a.write(project.id, { ...project, title: 'Revisión' });
  await expect(b.write(project.id, project)).rejects.toBeInstanceOf(RevisionConflict);
  await expect(b.write(project.id, null)).rejects.toBeInstanceOf(RevisionConflict);
  a.close();
  b.close();
  const reopened = await openLibrary();
  expect(reopened.projects[0].title).toBe('Revisión');
  reopened.close();
});

it('round trips a book including images, decisions and credits', async () => {
  const project = book();
  project.cover.backgroundImage = 'data:image/png;base64,AAAA';
  project.pages[0].image = { url: project.cover.backgroundImage, position: 'before-title' };
  project.pages[0].choices.push({ id: 'a', text: 'Volver', targetPageId: project.pages[0].id });
  project.credits = 'Autoría';
  expect(readProjectFile(await makeProjectFile(project))).toEqual(project);
});

it('loads earlier JSON image positions', () => {
  const project = book();
  Object.assign(project.pages[0], { image: { url: 'a.png', position: 'bottom' } });
  expect(readProjectFile(JSON.stringify(project)).pages[0].image.position).toBe('end-of-text');
});

it('rejects unknown versions, duplicate scene IDs and broken decisions', () => {
  const project = book();
  expect(() => readProjectFile(JSON.stringify({ format: 'literactiva', version: 2, project }))).toThrow();
  project.pages.push(project.pages[0]);
  expect(() => readProjectFile(JSON.stringify(project))).toThrow();
  project.pages.pop();
  Object.assign(project.pages[0], { choices: [null] });
  expect(() => readProjectFile(JSON.stringify(project))).toThrow();
});

it('keeps inline images in the manuscript and credits', async () => {
  const project = book();
  const illustration = '<img src="data:image/png;base64,AAAA">';
  project.pages[0].content = illustration;
  project.credits = illustration;
  expect(readProjectFile(await makeProjectFile(project))).toEqual(project);
});
