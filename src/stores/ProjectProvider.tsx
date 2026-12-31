import { refreshReferences } from '@/lib/sceneReferences';
import { provisionalTitle, updateBookDetails } from '@/lib/edition';
import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react';
import {
  Project, BookPage, Choice,
  createDefaultPage, createDefaultProject,
} from '@/types/project';

import { EditHistory } from '@/lib/editHistory';
import { toast } from 'sonner';
import { openLibrary, legacyData, RevisionConflict, type Snapshot } from '@/lib/projectStorage';
import {folders,mirror} from '@/lib/folders';
import { readProjectFile } from '@/lib/projectFile';

type SaveStatus = 'saving' | 'saved' | 'error' | 'conflict';

interface ProjectStore {
  projects: Project[];
  currentProject: Project | null;
  selectedPageId: string | null;

  saveStatus: SaveStatus;
  createProject: (title: string, author: string, description: string, genre: Project['genre']) => Project;
  openProject: (id: string) => void;
  closeProject: () => void;
  deleteProject: (id: string) => void;
  importProject: (json: string) => Project | null;

  updateProjectTitle: (title: string) => void;
  canUndo: boolean;
  canRedo: boolean;
  undo: () => void;
  redo: () => void;
  updateCurrent: (updater: (p: Project) => Project, group?: string) => void;

  selectPage: (id: string | null) => void;
  duplicatePage: (page: BookPage) => void;
  addPage: (x?: number, y?: number, link?: { source: string; choice: string }) => BookPage;
  updatePage: (pageId: string, updates: Partial<BookPage>) => void;
  deletePage: (pageId: string) => void;

  addChoice: (pageId: string, target?: BookPage, sides?: Pick<Choice, "fromSide" | "toSide">) => void;
  updateChoice: (pageId: string, choiceId: string, updates: Partial<Choice>) => void;
  deleteChoice: (pageId: string, choiceId: string) => void;

  updatePagePosition: (pageId: string, x: number, y: number) => void;
  saveFolder: (target?:Parameters<typeof mirror>[1])=>Promise<void>;
  saveNow: () => Promise<boolean>;
  saveConflictCopy: () => Promise<void>;
  snapshots: Snapshot[];
  createSnapshot: () => Promise<void>;
  restoreSnapshot: (id: string) => Promise<void>;
  deleteSnapshot: (id: string) => Promise<void>;
}

const ProjectContext = createContext<ProjectStore | null>(null);

export function useProjectStore() {
  const ctx = useContext(ProjectContext);
  if (!ctx) throw new Error('useProjectStore must be used within ProjectProvider');
  return ctx;
}

export function ProjectProvider({ children }: { children: React.ReactNode }) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [currentProject, setCurrentProject] = useState<Project | null>(null);
  const [selectedPageId, setSelection] = useState<string | null>(null);
  const history = useRef(new EditHistory());
  const selection = useRef<string | null>(null);
  const setSelectedPageId = useCallback((id: string | null) => {
    selection.current = id;
    setSelection(id);
  }, []);
  const [snapshots, setSnapshots] = useState<Snapshot[]>([]);
  const lastSnapshot = useRef<Project>();
  const opening = useRef(false);
  const [startup, setStartup] = useState<'blocked' | 'loading' | 'ready' | 'error'>('loading');
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('saved');
  const library = useRef<Awaited<ReturnType<typeof openLibrary>>>();
  const active = useRef<Project | null>(null);
  const books = useRef<Project[]>([]);
  const dirty = useRef(false);
  const timer = useRef<number>();
  const writing = useRef<Promise<boolean> | null>(null);

  useEffect(() => {
    let disposed = false;
    openLibrary(() => { if (!disposed) setStartup('blocked'); }).then(db => {
      if (disposed) return db.close();
      library.current = db;
      books.current = db.projects;
      setProjects(db.projects);
      setStartup('ready');
    }).catch(() => { if (!disposed) setStartup('error'); });
    return () => {
      disposed = true;
      window.clearTimeout(timer.current);
      library.current?.close();
    };
  }, []);

  const saveNow = useCallback((): Promise<boolean> => {
    window.clearTimeout(timer.current);
    timer.current = undefined;
    if (writing.current) return writing.current;
    if (!dirty.current) return Promise.resolve(true);
    writing.current = (async () => {
      try {
        // Edits made during a transaction must also commit before leaving the editor.
        while (dirty.current && active.current) {
          const snapshot = active.current;
          await library.current!.write(snapshot.id, snapshot);
          if(folders && active.current===snapshot) {
            try { await mirror(snapshot); }
            catch(err) {toast.error('Solo se guardó en la biblioteca local. '+err.message,{id:'folder-error',duration:9000});}
          }
          dirty.current = active.current !== snapshot;
        }
        setSaveStatus('saved');
        return true;
      } catch (error) {
        setSaveStatus(error instanceof RevisionConflict ? 'conflict' : 'error');
        return false;
      } finally {
        writing.current = null;
      }
    })();
    return writing.current;
  }, []);

  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (!dirty.current) return;
      void saveNow();
      event.preventDefault();
      event.returnValue = true;
    };
    const flush = () => { if (document.hidden) void saveNow(); };
    window.addEventListener('beforeunload', warn);
    document.addEventListener('visibilitychange', flush);
    return () => {
      window.removeEventListener('beforeunload', warn);
      document.removeEventListener('visibilitychange', flush);
    };
  }, [saveNow]);

  async function saveFolder(target?:Parameters<typeof mirror>[1]){
    const id=active.current?.id;
    if(!await saveNow() || !active.current || active.current.id!==id)throw Error('Comprueba el estado de la biblioteca antes de guardar.');
    if(!await mirror(active.current,target))throw Error('Elige Guardar como…');
  }

  const edit = useCallback((project: Project) => {
    active.current = project;
    setCurrentProject(project);
    if (!dirty.current || (!writing.current && timer.current === undefined)) {
      dirty.current = true;
      setSaveStatus('saving');
      timer.current = window.setTimeout(saveNow, 400);
    }
  }, [saveNow]);

  const navigateHistory = useCallback((direction: 'undo' | 'redo') => {
    if (!active.current) return;
    const next = history.current.move(direction, { project: active.current, selection: selection.current });
    if (!next) return;
    setSelectedPageId(next.selection);
    edit({ ...next.project, metadata: { ...next.project.metadata, modified: new Date().toISOString() } });
  }, [edit, setSelectedPageId]);

  const updateCurrent = useCallback((updater: (p: Project) => Project, group?: string) => {
    const previous = active.current;
    if (!previous) return;
    const updated = updater(previous);
    if (updated === previous) return;
    history.current.record({ project: previous, selection: selection.current }, group);
    if (selection.current && !updated.pages.some(page => page.id === selection.current)) {
      setSelectedPageId(updated.pages[0]?.id ?? null);
    }
    edit({ ...updated, metadata: { ...updated.metadata, modified: new Date().toISOString() } });
  }, [edit, setSelectedPageId]);

  const projectId = currentProject?.id;
  useEffect(() => {
    if (!projectId) return;
    let disposed = false;
    setSnapshots([]);
    library.current.history(projectId).then(list => {
      if (!disposed) setSnapshots(list);
    }).catch(() => { if (!disposed) toast.error('No se pudo leer el historial de este libro.'); });
    const timer = window.setInterval(async () => {
      const project = active.current;
      if (!project || project.id !== projectId || project === lastSnapshot.current) return;
      if (!await saveNow() || disposed || active.current?.id !== projectId) return;
      const saved = active.current;
      try {
        const list = await library.current.snapshot(saved, true);
        if (!disposed) {
          lastSnapshot.current = saved;
          setSnapshots(list);
        }
      } catch {
        if (!disposed) toast.error('No se pudo crear la versión automática. Descarga una copia del libro.');
      }
    }, 600000);
    return () => { disposed = true; window.clearInterval(timer); };
  }, [projectId, saveNow]);

  async function backup() {
    const project = active.current;
    if (!project || !await saveNow() || active.current !== project) throw new Error();
    const list = await library.current.snapshot(project);
    if (active.current !== project) throw new Error();
    lastSnapshot.current = project;
    setSnapshots(list);
  }

  async function createSnapshot() {
    try {
      await backup();
      toast.success('Instantánea creada');
    } catch { toast.error('No se pudo crear la instantánea. Comprueba el guardado y el espacio disponible.'); }
  }

  async function restoreSnapshot(id: string) {
    const before = active.current;
    if (!before) return;
    try {
      const restored = await library.current.version(before.id, id);
      if (before !== active.current) return;
      // Do not touch the manuscript if the safety copy fails or the user keeps writing.
      await backup();
      if (before !== active.current) return;
      updateCurrent(() => restored);
      if (await saveNow()) toast.success('Versión restaurada. La anterior está en el historial.');
    } catch { toast.error('No se pudo leer la versión o guardar la copia previa. El libro sigue intacto.'); }
  }

  async function deleteSnapshot(id: string) {
    const book = active.current;
    if (!book) return;
    try {
      const list = await library.current.deleteVersion(book.id, id);
      if (active.current?.id === book.id) setSnapshots(list);
    } catch { toast.error('No se pudo eliminar la versión.'); }
  }

  function newLibraryEntry(source: Project, conflict = false) {
    const siblings = books.current.filter(book => book.title.trim().toLowerCase() === source.title.trim().toLowerCase());
    const used = new Set(siblings.map(b => b.metadata.libraryCopy));
    let copy = 1;
    while (used.has(copy)) copy++;
    const metadata = { ...source.metadata, modified: new Date().toISOString() };
    if (siblings.length || conflict) metadata.libraryCopy = copy;
    else delete metadata.libraryCopy;
    return { ...source, metadata };
  }

  function start(source: Project) {
    const project = newLibraryEntry(source);
    setSelectedPageId(project.pages[0]?.id ?? null);
    edit(project);
    void saveNow();
    return project;
  }

  const createProject: ProjectStore['createProject'] = (...args) => start(createDefaultProject(...args));

  const openProject = async (id: string) => {
    if (active.current || opening.current) return;
    opening.current = true;
    try {
      const project = await library.current.latest(id);
      if (active.current) return;
      active.current = project;
      lastSnapshot.current = project;
      setCurrentProject(project);
      setSelectedPageId(project.pages[0]?.id ?? null);
    } catch { toast.error('No se pudo abrir el libro. Recarga la biblioteca.'); }
    finally { opening.current = false; }
  };

  const saveConflictCopy = async () => {
    const project = active.current;
    if (!project || writing.current || saveStatus !== 'conflict') return;
    history.current = new EditHistory();
    edit(newLibraryEntry({ ...project, id: crypto.randomUUID?.() || String(Date.now()) }, true));
    if (await saveNow()) toast.success('Tus cambios están guardados en un proyecto independiente.');
  };

  const closeProject = async () => {
    if (!await saveNow() || dirty.current || !active.current) return;
    const project = active.current;
    books.current = [...books.current.filter(book => book.id !== project.id), project];
    setProjects(books.current);
    history.current = new EditHistory();
    active.current = null;
    setCurrentProject(null);
    setSelectedPageId(null);
  };

  const deleteProject = async (id: string) => {
    try {
      await library.current!.write(id, null);
      books.current = books.current.filter(book => book.id !== id);
      setProjects(books.current);
    } catch {
      toast.error('No se pudo eliminar el proyecto. Recarga la biblioteca e inténtalo de nuevo.');
    }
  };

  const importProject: ProjectStore['importProject'] = (json) => {
    if (active.current) return null;
    try {
      return start({ ...readProjectFile(json), id: crypto.randomUUID?.() || String(Date.now()) });
    } catch { return null; }
  };

  const updateProjectTitle: ProjectStore['updateProjectTitle'] = (title) => updateCurrent(p => title === p.title ? p : updateBookDetails(p, {title}));
  const selectPage: ProjectStore['selectPage'] = (id) => setSelectedPageId(id);

  const newScene = (x: number, y?: number) => {
    const pages = active.current!.pages;
    const number = Math.max(0, ...pages.map(page => page.number)) + 1;
    const top = y ?? (number - 1) * 200 + 50;
    // Leave room for the card, its handles and the decision labels.
    while (pages.some(({ position }) => Math.abs(position.x - x) < 225 && Math.abs(position.y - top) < 180)) {
      x += 250;
    }
    return createDefaultPage(number, x, top);
  };

  const addPage: ProjectStore['addPage'] = (x = 250, y, link) => {
    const page = newScene(x, y);
    updateCurrent(p => {
      const pages = link ? p.pages.map(source => source.id !== link.source ? source : {
        ...source,
        choices: source.choices.map(c => c.id === link.choice ? { ...c, targetPageId: page.id } : c),
      }) : p.pages;
      return { ...p, pages: [...pages, page] };
    });
    if (!link) selectPage(page.id);
    return page;
  };

  const duplicatePage = (source: BookPage) => {
    const { id, number, position } = newScene(source.position.x + 250, source.position.y + 60);
    const copy = {
      ...source, id, number, position, pinned: undefined, reviewed: false, title: source.title + ' (copia)',
      choices: source.choices.map(c => ({ ...c, id: crypto.randomUUID?.() || String(Math.random()) })),
    };
    updateCurrent(p => ({ ...p, pages: [...p.pages, copy] }));
    selectPage(id);
  };

  const updatePage: ProjectStore['updatePage'] = (pageId, updates) => {
    if ('title' in updates && updates.titleEdited === undefined) updates = { ...updates, titleEdited: true };
    const key = 'hint' in updates ? 'hint' : 'notes' in updates ? 'notes' : 'zone' in updates ? 'zone' : 'content' in updates ? 'content' : 'title' in updates ? 'title'
      : updates.image && 'alt' in updates.image && updates.image.alt !== active.current?.pages.find(p => p.id === pageId)?.image?.alt ? 'alt' : null;
    const bookId = currentProject?.id;
    updateCurrent(p => p.id !== bookId ? p : ({ ...p, pages: p.pages.map(pg => pg.id === pageId ? { ...pg, ...updates } : pg) }),
      key ? key + ':' + pageId : undefined);
  };

  const deletePage: ProjectStore['deletePage'] = (pageId) => {
    updateCurrent(p => ({
      ...p,
      pages: refreshReferences(p.pages
        .filter(pg => pg.id !== pageId)
        .map(pg => ({
          ...pg,
          choices: pg.choices.map(c => c.targetPageId === pageId ? { ...c, targetPageId: null } : c),
        }))),
    }));
  };

  const addChoice: ProjectStore['addChoice'] = (pageId, target, sides) => {
    const newChoice: Choice = {
      ...sides,
      id: crypto.randomUUID?.() || String(Date.now()),
      text: target ? target.title || 'Escena ' + target.number : '', targetPageId: target?.id ?? null,
      automaticLabel: target && (!target.title || provisionalTitle(target)) || undefined,
    };
    updateCurrent(p => ({
      ...p,
      pages: p.pages.map(pg => pg.id === pageId ? { ...pg, choices: [...pg.choices, newChoice] } : pg),
    }));
  };

  const updateChoice: ProjectStore['updateChoice'] = (pageId, choiceId, updates) => {
    updateCurrent(p => ({
      ...p,
      pages: p.pages.map(pg => pg.id === pageId ? {
        ...pg,
        choices: pg.choices.map(c => c.id === choiceId ? { ...c, ...updates, automaticLabel: undefined } : c),
      } : pg),
    }), 'text' in updates ? 'choice:' + pageId + ':' + choiceId : undefined);
  };

  const deleteChoice: ProjectStore['deleteChoice'] = (pageId, choiceId) => {
    updateCurrent(p => ({
      ...p,
      pages: p.pages.map(pg => pg.id === pageId ? {
        ...pg,
        choices: pg.choices.filter(c => c.id !== choiceId),
      } : pg),
    }));
  };

  const updatePagePosition: ProjectStore['updatePagePosition'] = (pageId, x, y) => {
    updateCurrent(p => ({
      ...p,
      pages: p.pages.map(pg => pg.id === pageId ? { ...pg, position: { x, y } } : pg),
    }));
  };

  if (startup === 'blocked') return <p className="p-8">Cierra las otras pestañas de Literactiva para actualizar la biblioteca. Se abrirá automáticamente.</p>;
  if (startup === 'loading') return <p className="p-8">Abriendo la biblioteca…</p>;
  if (startup === 'error') return (
    <main className="max-w-xl mx-auto p-8 space-y-4">
      <h1 className="text-xl font-bold">No se pudo abrir la biblioteca</h1>
      <p>Comprueba el espacio disponible y los permisos del navegador. Los datos anteriores se conservan.</p>
      <button className="underline mr-4" onClick={() => location.reload()}>Reintentar</button>
      <button className="underline" onClick={() => {
        try {
          const raw = legacyData();
          if (!raw) return toast.error('No hay datos del formato anterior.');
          const link = document.createElement('a');
          link.href = URL.createObjectURL(new Blob([raw], { type: 'application/json' }));
          link.download = 'biblioteca-anterior.json';
          link.click();
          setTimeout(() => URL.revokeObjectURL(link.href), 1000);
        } catch { toast.error('No se pudo acceder al almacenamiento anterior.'); }
      }}>Descargar datos del formato anterior</button>
    </main>
  );

  return (
    <ProjectContext.Provider value={{
      projects, currentProject, selectedPageId,
      saveStatus, createProject, openProject, closeProject, deleteProject,
      importProject, updateProjectTitle, updateCurrent,
      canUndo: history.current.canUndo, canRedo: history.current.canRedo,
      undo: () => navigateHistory('undo'), redo: () => navigateHistory('redo'),
      selectPage, addPage, duplicatePage, updatePage, deletePage,
      addChoice, updateChoice, deleteChoice,
      updatePagePosition, saveFolder, saveNow, saveConflictCopy, snapshots, createSnapshot, restoreSnapshot, deleteSnapshot,
    }}>
      {children}
    </ProjectContext.Provider>
  );
}
