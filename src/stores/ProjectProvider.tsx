import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react';
import {
  Project, BookPage, Choice,
  createDefaultPage, createDefaultProject,
} from '@/types/project';

import { toast } from 'sonner';
import { openLibrary, legacyData, RevisionConflict } from '@/lib/projectStorage';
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
  updateCurrent: (updater: (p: Project) => Project) => void;

  selectPage: (id: string | null) => void;
  addPage: (x?: number, y?: number) => BookPage;
  updatePage: (pageId: string, updates: Partial<BookPage>) => void;
  deletePage: (pageId: string) => void;

  addChoice: (pageId: string) => void;
  updateChoice: (pageId: string, choiceId: string, updates: Partial<Choice>) => void;
  deleteChoice: (pageId: string, choiceId: string) => void;

  updatePagePosition: (pageId: string, x: number, y: number) => void;
  saveNow: () => void;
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
  const [selectedPageId, setSelectedPageId] = useState<string | null>(null);
  const [startup, setStartup] = useState<'loading' | 'ready' | 'error'>('loading');
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('saved');
  const library = useRef<Awaited<ReturnType<typeof openLibrary>>>();
  const active = useRef<Project | null>(null);
  const books = useRef<Project[]>([]);
  const dirty = useRef(false);
  const timer = useRef<number>();
  const writing = useRef<Promise<boolean> | null>(null);

  useEffect(() => {
    let disposed = false;
    openLibrary().then(db => {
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
    if (writing.current) return writing.current;
    if (!dirty.current) return Promise.resolve(true);
    writing.current = (async () => {
      try {
        // Edits made during a transaction must also commit before leaving the editor.
        while (dirty.current && active.current) {
          const snapshot = active.current;
          await library.current!.write(snapshot.id, snapshot);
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

  const edit = useCallback((project: Project) => {
    active.current = project;
    setCurrentProject(project);
    if (!dirty.current) {
      dirty.current = true;
      setSaveStatus('saving');
      timer.current = window.setTimeout(saveNow, 400);
    }
  }, [saveNow]);

  const updateCurrent = useCallback((updater: (p: Project) => Project) => {
    const previous = active.current;
    if (!previous) return;
    const updated = updater(previous);
    edit({ ...updated, metadata: { ...updated.metadata, modified: new Date().toISOString() } });
  }, [edit]);

  function start(project: Project) {
    setSelectedPageId(project.pages[0]?.id ?? null);
    edit(project);
    void saveNow();
    return project;
  }

  const createProject: ProjectStore['createProject'] = (...args) => start(createDefaultProject(...args));

  const openProject = (id: string) => {
    const project = books.current.find(book => book.id === id);
    if (!project || active.current) return;
    active.current = project;
    setCurrentProject(project);
    setSelectedPageId(project.pages[0]?.id ?? null);
  };

  const closeProject = async () => {
    if (!await saveNow() || dirty.current || !active.current) return;
    const project = active.current;
    books.current = [...books.current.filter(book => book.id !== project.id), project];
    setProjects(books.current);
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

  const updateProjectTitle: ProjectStore['updateProjectTitle'] = (title) => updateCurrent(p => ({ ...p, title }));
  const selectPage: ProjectStore['selectPage'] = (id) => setSelectedPageId(id);

  const addPage: ProjectStore['addPage'] = (x = 250, y = 300) => {
    let newPage: BookPage = createDefaultPage(0, x, y);
    updateCurrent(p => {
      const maxNum = Math.max(0, ...p.pages.map(pg => pg.number));
      newPage = { ...newPage, number: maxNum + 1, title: `Escena ${maxNum + 1}` };
      return { ...p, pages: [...p.pages, newPage] };
    });
    return newPage;
  };

  const updatePage: ProjectStore['updatePage'] = (pageId, updates) => {
    updateCurrent(p => ({ ...p, pages: p.pages.map(pg => pg.id === pageId ? { ...pg, ...updates } : pg) }));
  };

  const deletePage: ProjectStore['deletePage'] = (pageId) => {
    updateCurrent(p => ({
      ...p,
      pages: p.pages
        .filter(pg => pg.id !== pageId)
        .map(pg => ({
          ...pg,
          choices: pg.choices.map(c => c.targetPageId === pageId ? { ...c, targetPageId: null } : c),
        })),
    }));
    if (selectedPageId === pageId) setSelectedPageId(null);
  };

  const addChoice: ProjectStore['addChoice'] = (pageId) => {
    const newChoice: Choice = {
      id: crypto.randomUUID?.() || String(Date.now()),
      text: '', targetPageId: null,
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
        choices: pg.choices.map(c => c.id === choiceId ? { ...c, ...updates } : c),
      } : pg),
    }));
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
      selectPage, addPage, updatePage, deletePage,
      addChoice, updateChoice, deleteChoice,
      updatePagePosition, saveNow,
    }}>
      {children}
    </ProjectContext.Provider>
  );
}
