import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react';
import {
  Project, BookPage, Choice, GameItem, GameVariable,
  ChoiceCondition, ChoiceEffect,
  createDefaultPage, createDefaultProject,
} from '@/types/project';

const STORAGE_KEY = 'literactiva-projects';
const OLD_STORAGE_KEY = 'librojuego-projects';

interface ProjectStore {
  projects: Project[];
  currentProject: Project | null;
  selectedPageId: string | null;

  loadProjects: () => void;
  createProject: (title: string, author: string, description: string, genre: Project['genre']) => Project;
  openProject: (id: string) => void;
  closeProject: () => void;
  deleteProject: (id: string) => void;
  importProject: (json: string) => Project | null;
  exportProjectJSON: () => string | null;

  updateProjectTitle: (title: string) => void;
  updateCurrent: (updater: (p: Project) => Project) => void;

  selectPage: (id: string | null) => void;
  addPage: (x?: number, y?: number) => BookPage;
  updatePage: (pageId: string, updates: Partial<BookPage>) => void;
  deletePage: (pageId: string) => void;

  addChoice: (pageId: string) => void;
  updateChoice: (pageId: string, choiceId: string, updates: Partial<Choice>) => void;
  deleteChoice: (pageId: string, choiceId: string) => void;

  // Conditions & Effects
  addCondition: (pageId: string, choiceId: string, condition: ChoiceCondition) => void;
  removeCondition: (pageId: string, choiceId: string, index: number) => void;
  addEffect: (pageId: string, choiceId: string, effect: ChoiceEffect) => void;
  removeEffect: (pageId: string, choiceId: string, index: number) => void;

  // Items
  addItem: (item: Omit<GameItem, 'id'>) => GameItem;
  updateItem: (itemId: string, updates: Partial<GameItem>) => void;
  deleteItem: (itemId: string) => void;

  // Variables
  addVariable: (variable: Omit<GameVariable, 'id'>) => GameVariable;
  updateVariable: (varId: string, updates: Partial<GameVariable>) => void;
  deleteVariable: (varId: string) => void;

  updatePagePosition: (pageId: string, x: number, y: number) => void;
  saveNow: () => void;
}

const ProjectContext = createContext<ProjectStore | null>(null);

export function useProjectStore() {
  const ctx = useContext(ProjectContext);
  if (!ctx) throw new Error('useProjectStore must be used within ProjectProvider');
  return ctx;
}

function saveToStorage(projects: Project[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(projects));
  } catch (e) {
    console.warn('Failed to save projects', e);
  }
}

function loadFromStorage(): Project[] {
  try {
    let raw = localStorage.getItem(STORAGE_KEY);
    // Migrate from old key
    if (!raw) {
      raw = localStorage.getItem(OLD_STORAGE_KEY);
      if (raw) {
        localStorage.setItem(STORAGE_KEY, raw);
        localStorage.removeItem(OLD_STORAGE_KEY);
      }
    }
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Project[];
    // Migration: ensure items/variables arrays exist
    return parsed.map(p => ({
      ...p,
      items: p.items || [],
      variables: p.variables || [],
      credits: p.credits ?? '',
      pages: (p.pages || []).map(pg => ({
        ...pg,
        // Migrate old image positions
        image: pg.image ? {
          ...pg.image,
          position: ((pos: string) =>
            pos === 'top' ? 'before-title'
            : pos === 'center' ? 'after-title'
            : pos === 'bottom' ? 'end-of-text'
            : pos)(pg.image.position as string) as any
        } : pg.image,
        choices: (pg.choices || []).map(c => ({
          ...c,
          conditions: c.conditions || [],
          effects: c.effects || [],
        })),
      })),
    }));
  } catch {
    return [];
  }
}

export function ProjectProvider({ children }: { children: React.ReactNode }) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [currentProject, setCurrentProject] = useState<Project | null>(null);
  const [selectedPageId, setSelectedPageId] = useState<string | null>(null);
  const autoSaveRef = useRef<NodeJS.Timeout | null>(null);

  const loadProjects = useCallback(() => {
    setProjects(loadFromStorage());
  }, []);

  useEffect(() => { loadProjects(); }, [loadProjects]);

  const persist = useCallback((updated: Project[], current: Project | null) => {
    setProjects(updated);
    if (current) {
      const idx = updated.findIndex(p => p.id === current.id);
      if (idx >= 0) setCurrentProject(updated[idx]);
    }
    saveToStorage(updated);
  }, []);

  const updateCurrent = useCallback((updater: (p: Project) => Project) => {
    setCurrentProject(prev => {
      if (!prev) return prev;
      const updated = updater({ ...prev, metadata: { ...prev.metadata, modified: new Date().toISOString() } });
      setProjects(ps => {
        const newPs = ps.map(p => p.id === updated.id ? updated : p);
        saveToStorage(newPs);
        return newPs;
      });
      return updated;
    });
  }, []);

  useEffect(() => {
    autoSaveRef.current = setInterval(() => {
      if (currentProject) {
        setProjects(ps => { saveToStorage(ps); return ps; });
      }
    }, 30000);
    return () => { if (autoSaveRef.current) clearInterval(autoSaveRef.current); };
  }, [currentProject]);

  const createProject: ProjectStore['createProject'] = (title, author, description, genre) => {
    const p = createDefaultProject(title, author, description, genre);
    const updated = [...projects, p];
    persist(updated, null);
    return p;
  };

  const openProject: ProjectStore['openProject'] = (id) => {
    const loaded = loadFromStorage();
    setProjects(loaded);
    const p = loaded.find(pr => pr.id === id);
    if (p) { setCurrentProject(p); setSelectedPageId(p.pages[0]?.id || null); }
  };

  const closeProject = () => { setCurrentProject(null); setSelectedPageId(null); };

  const deleteProject: ProjectStore['deleteProject'] = (id) => {
    persist(projects.filter(p => p.id !== id), currentProject?.id === id ? null : currentProject);
    if (currentProject?.id === id) { setCurrentProject(null); setSelectedPageId(null); }
  };

  const importProject: ProjectStore['importProject'] = (json) => {
    try {
      const p = JSON.parse(json) as Project;
      if (!p.id || !p.pages) return null;
      const migrated = {
        ...p,
        id: crypto.randomUUID?.() || String(Date.now()),
        items: p.items || [],
        variables: p.variables || [],
      };
      const updated = [...projects, migrated];
      persist(updated, null);
      return updated[updated.length - 1];
    } catch { return null; }
  };

  const exportProjectJSON = () => currentProject ? JSON.stringify(currentProject, null, 2) : null;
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
      conditions: [], effects: [],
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

  // Helper to update a specific choice's conditions/effects arrays
  const updateChoiceField = (pageId: string, choiceId: string, field: 'conditions' | 'effects', updater: (arr: any[]) => any[]) => {
    updateCurrent(p => ({
      ...p,
      pages: p.pages.map(pg => pg.id === pageId ? {
        ...pg,
        choices: pg.choices.map(c => c.id === choiceId ? { ...c, [field]: updater(c[field]) } : c),
      } : pg),
    }));
  };

  const addCondition: ProjectStore['addCondition'] = (pageId, choiceId, condition) => {
    updateChoiceField(pageId, choiceId, 'conditions', arr => [...arr, condition]);
  };
  const removeCondition: ProjectStore['removeCondition'] = (pageId, choiceId, index) => {
    updateChoiceField(pageId, choiceId, 'conditions', arr => arr.filter((_, i) => i !== index));
  };
  const addEffect: ProjectStore['addEffect'] = (pageId, choiceId, effect) => {
    updateChoiceField(pageId, choiceId, 'effects', arr => [...arr, effect]);
  };
  const removeEffect: ProjectStore['removeEffect'] = (pageId, choiceId, index) => {
    updateChoiceField(pageId, choiceId, 'effects', arr => arr.filter((_, i) => i !== index));
  };

  // Items
  const addItem: ProjectStore['addItem'] = (item) => {
    const newItem: GameItem = { ...item, id: crypto.randomUUID?.() || String(Date.now()) };
    updateCurrent(p => ({ ...p, items: [...p.items, newItem] }));
    return newItem;
  };
  const updateItem: ProjectStore['updateItem'] = (itemId, updates) => {
    updateCurrent(p => ({ ...p, items: p.items.map(i => i.id === itemId ? { ...i, ...updates } : i) }));
  };
  const deleteItem: ProjectStore['deleteItem'] = (itemId) => {
    updateCurrent(p => ({
      ...p,
      items: p.items.filter(i => i.id !== itemId),
      // Clean up references in conditions/effects
      pages: p.pages.map(pg => ({
        ...pg,
        choices: pg.choices.map(c => ({
          ...c,
          conditions: c.conditions.filter(cond => !(cond.type === 'hasItem' && cond.itemId === itemId)),
          effects: c.effects.filter(eff => !((eff.type === 'giveItem' || eff.type === 'removeItem') && eff.itemId === itemId)),
        })),
      })),
    }));
  };

  // Variables
  const addVariable: ProjectStore['addVariable'] = (variable) => {
    const newVar: GameVariable = { ...variable, id: crypto.randomUUID?.() || String(Date.now()) };
    updateCurrent(p => ({ ...p, variables: [...p.variables, newVar] }));
    return newVar;
  };
  const updateVariable: ProjectStore['updateVariable'] = (varId, updates) => {
    updateCurrent(p => ({ ...p, variables: p.variables.map(v => v.id === varId ? { ...v, ...updates } : v) }));
  };
  const deleteVariable: ProjectStore['deleteVariable'] = (varId) => {
    updateCurrent(p => ({
      ...p,
      variables: p.variables.filter(v => v.id !== varId),
      pages: p.pages.map(pg => ({
        ...pg,
        choices: pg.choices.map(c => ({
          ...c,
          conditions: c.conditions.filter(cond => !(cond.type === 'variable' && cond.variableId === varId)),
          effects: c.effects.filter(eff => !(eff.type === 'modifyVariable' && eff.variableId === varId)),
        })),
      })),
    }));
  };

  const updatePagePosition: ProjectStore['updatePagePosition'] = (pageId, x, y) => {
    updateCurrent(p => ({
      ...p,
      pages: p.pages.map(pg => pg.id === pageId ? { ...pg, position: { x, y } } : pg),
    }));
  };

  const saveNow = () => {
    if (currentProject) {
      setProjects(ps => { saveToStorage(ps); return ps; });
    }
  };

  return (
    <ProjectContext.Provider value={{
      projects, currentProject, selectedPageId,
      loadProjects, createProject, openProject, closeProject, deleteProject,
      importProject, exportProjectJSON, updateProjectTitle, updateCurrent,
      selectPage, addPage, updatePage, deletePage,
      addChoice, updateChoice, deleteChoice,
      addCondition, removeCondition, addEffect, removeEffect,
      addItem, updateItem, deleteItem,
      addVariable, updateVariable, deleteVariable,
      updatePagePosition, saveNow,
    }}>
      {children}
    </ProjectContext.Provider>
  );
}
