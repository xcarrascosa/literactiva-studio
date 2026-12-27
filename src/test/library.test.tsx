import 'fake-indexeddb/auto';
import { deleteDB } from 'idb';
import { render, screen, fireEvent } from '@testing-library/react';
import { it, expect } from 'vitest';
import { ProjectProvider, useProjectStore } from '@/stores/ProjectProvider';
import HomePage from '@/pages/HomePage';
import { createDefaultProject } from '@/types/project';
import { openLibrary } from '@/lib/projectStorage';

function Library() {
  const { currentProject } = useProjectStore();
  return currentProject ? <p>{currentProject.pages[0].title}</p> : <HomePage />;
}

it('opens an existing book by its title after a cold start', async () => {
  await deleteDB('literactiva');
  const db = await openLibrary();
  const book = createDefaultProject('El faro', 'Luz', '', 'Aventura');
  book.pages[0].title = 'Última versión de la escena';
  await db.write(book.id, book);
  db.close();
  const view = render(<ProjectProvider><Library /></ProjectProvider>);
  fireEvent.click(await screen.findByRole('button', { name: 'Abrir El faro' }));
  expect(await screen.findByText('Última versión de la escena')).toBeTruthy();
  view.unmount();
});
