import 'fake-indexeddb/auto';
import { act, renderHook, waitFor } from '@testing-library/react';
import { expect, it } from 'vitest';
import { createDefaultProject } from '@/types/project';
import { EditHistory } from '@/lib/editHistory';
import { plainText, searchScenes } from '@/lib/sceneSearch';
import { ProjectProvider, useProjectStore } from '@/stores/ProjectProvider';

const book = () => createDefaultProject('Bosque', '', '', 'Aventura');

it('groups typing by field, splits after a pause and drops redo on a new edit', () => {
  const history = new EditHistory();
  const state = { project: book(), selection: null };
  history.record(state, 'title', 0);
  history.record(state, 'title', 500);
  history.record(state, 'title', 1500);
  history.record(state, 'body', 1510);
  for (let i = 0; i < 3; i++) expect(history.move('undo', state)).toBe(state);
  expect(history.canUndo).toBe(false);
  expect(history.canRedo).toBe(true);
  history.record(state, 'title');
  expect(history.canRedo).toBe(false);
});

it('limits history to 80 steps', () => {
  const history = new EditHistory();
  const state = { project: book(), selection: null };
  for (let i = 0; i < 100; i++) history.record(state);
  for (let i = 0; i < 80; i++) history.move('undo', state);
  expect(history.canUndo).toBe(false);
});

it('searches numbers, titles, decisions and visible text without markup', () => {
  const pages = book().pages;
  pages[0].content = '<p>Árbol &amp; río</p><p>rojo</p>';
  pages[0].choices = [{ id: 'a', text: 'Avanzar', targetPageId: null }];
  expect(plainText(pages[0].content)).toBe('Árbol & río rojo');
  for (const term of ['#1', 'inicio', 'avanzar', 'arbol', 'RIO rojo']) expect(searchScenes(pages, term)).toEqual(pages);
  expect(searchScenes(pages, '<p>')).toEqual([]);
});

it('restores links and selection, keeps create-and-link atomic and resets between books', async () => {
  const { result } = renderHook(useProjectStore, { wrapper: ProjectProvider });
  await waitFor(() => expect(result.current).toBeTruthy());
  act(() => { result.current.createProject('A', '', '', 'Aventura'); });
  const first = result.current.selectedPageId!;
  act(() => result.current.addChoice(first));
  const pages = () => result.current.currentProject!.pages;
  const choice = () => pages()[0].choices[0];
  act(() => { result.current.addPage(100, 50, { source: first, choice: choice().id }); });
  const second = pages()[1].id;
  expect(choice().targetPageId).toBe(second);
  act(() => result.current.undo());
  expect(pages()).toHaveLength(1);
  expect(choice().targetPageId).toBeNull();
  act(() => result.current.redo());
  act(() => result.current.selectPage(second));
  act(() => result.current.deletePage(second));
  expect(choice().targetPageId).toBeNull();
  act(() => result.current.undo());
  expect(result.current.selectedPageId).toBe(second);
  expect(choice().targetPageId).toBe(second);
  act(() => result.current.duplicatePage(pages()[0]));
  expect(pages()[2].choices[0].id).not.toBe(choice().id);
  expect(pages()[2].choices[0].targetPageId).toBe(second);
  await act(async () => { await result.current.closeProject(); });
  act(() => { result.current.createProject('B', '', '', 'Aventura'); });
  expect(result.current.canUndo || result.current.canRedo).toBe(false);
  await act(async () => { await result.current.closeProject(); });
});
