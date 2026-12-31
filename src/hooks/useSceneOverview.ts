import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useProjectStore } from '@/stores/ProjectProvider';
import type { BookPage } from '@/types/project';

// Only the overview can lag behind while typing. The manuscript, history,
// saving and exports always use the current text.
function sameStructure(a: BookPage[], b: BookPage[]) {
  return a.length === b.length && a.every((p, i) => {
    const q = b[i];
    return p === q || (p.id === q.id && p.number === q.number && p.unnumbered === q.unnumbered && p.category === q.category
      && p.isEnding === q.isEnding && p.position === q.position && p.title === q.title
      && p.choices === q.choices && p.zone === q.zone && p.reviewed === q.reviewed);
  });
}

export function useSceneOverview() {
  const store = useProjectStore();
  const { currentProject, selectedPageId } = store;
  const pages = currentProject.pages;
  const [snapshot, setSnapshot] = useState(pages);
  const immediate = !sameStructure(pages, snapshot);
  useEffect(() => {
    if (snapshot === pages) return;
    if (immediate) { setSnapshot(pages); return; }
    const timer = window.setTimeout(() => setSnapshot(pages), 450);
    return () => window.clearTimeout(timer);
  }, [pages, snapshot, immediate]);

  const latest = useRef(store);
  useLayoutEffect(() => { latest.current = store; });
  type Store = ReturnType<typeof useProjectStore>;
  const actions = useMemo(() => ({
    selectPage: (...args: Parameters<Store['selectPage']>) => latest.current.selectPage(...args),
    addPage: (...args: Parameters<Store['addPage']>) => latest.current.addPage(...args),
    addChoice: (...args: Parameters<Store['addChoice']>) => latest.current.addChoice(...args),
    updateCurrent: (...args: Parameters<Store['updateCurrent']>) => latest.current.updateCurrent(...args),
    updatePagePosition: (...args: Parameters<Store['updatePagePosition']>) => latest.current.updatePagePosition(...args),
  }), []);
  return { pages: immediate ? pages : snapshot, selectedPageId, actions };
}
