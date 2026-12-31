import type { BookPage, Project } from '@/types/project';
import { outgoing, pageReferences } from './sceneReferences';
import { plainText } from './sceneSearch';

export interface ValidationIssue {
  type: 'error' | 'warning' | 'info';
  pageId?: string;
  pageNumber?: number;
  message: string;
  category: 'orphan' | 'deadend' | 'loop' | 'incomplete' | 'structure';
}

// Use only choices that the reader can actually follow. Walk both directions
// iteratively so a long chain of scenes doesn't exhaust the call stack.
export function routes(pages: BookPage[]) {
  const edges = new Map(pages.map(page => [page.id, [] as string[]]));
  const parents = new Map(pages.map(page => [page.id, [] as string[]]));
  for (const page of pages) {
    for (const target of outgoing(page)) {
      if (!target || !edges.has(target)) continue;
      edges.get(page.id).push(target);
      parents.get(target).push(page.id);
    }
  }
  function walk(graph: Map<string, string[]>, queue: string[]) {
    const distances = new Map(queue.map(id => [id, 1]));
    for (let i = 0; i < queue.length; i++) {
      const id = queue[i];
      for (const next of graph.get(id)) {
        if (distances.has(next)) continue;
        distances.set(next, distances.get(id) + 1);
        queue.push(next);
      }
    }
    return distances;
  }
  const reachable = walk(edges, pages.length ? [pages[0].id] : []);
  const canFinish = walk(parents, pages.filter(p => p.isEnding).map(p => p.id));
  const cycles = new Set<string>();
  const visited = new Set<string>();
  const path = new Set<string>();
  const stack = pages.length ? [{ id: pages[0].id, index: 0 }] : [];
  while (stack.length) {
    const item = stack[stack.length - 1];
    visited.add(item.id);
    path.add(item.id);
    const next = edges.get(item.id)[item.index++];
    if (!next) {
      path.delete(item.id);
      stack.pop();
    } else if (path.has(next)) cycles.add(next);
    else if (!visited.has(next)) stack.push({ id: next, index: 0 });
  }
  return { reachable, canFinish, cycles };
}

export function validateProject(project: Project): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const { pages } = project;
  if (!pages.length) return [{ type: 'error', message: 'El proyecto no tiene escenas.', category: 'structure' }];
  const ids = new Set(pages.map(p => p.id));
  const { reachable, canFinish, cycles } = routes(pages);
  if (!project.title.trim()) issues.push({ type: 'error', category: 'structure', message: 'Falta el título del libro.' });
  if (!canFinish.has(pages[0].id)) {
    issues.push({ type: 'warning', category: 'structure', message: 'Desde el inicio no se puede llegar a ningún final.' });
  }
  const seenNumbers = new Set<number>();
  for (const page of pages) {
    const issue = (type: ValidationIssue['type'], category: ValidationIssue['category'], message: string) =>
      issues.push({ type, category, pageId: page.id, pageNumber: page.number, message: '#' + page.number + ' · ' + page.title + ' — ' + message });
    if (seenNumbers.has(page.number)) issue('error', 'structure', 'Número de escena repetido. Abre esta escena para asignarle un número libre.');
    seenNumbers.add(page.number);
    if (!reachable.has(page.id)) issue('warning', 'orphan', 'No se puede llegar desde el inicio.');
    if (!plainText(page.content) && !page.image && !/<img\b/i.test(page.content)) issue('warning', 'incomplete', 'Falta el contenido.');
    const refs = pageReferences(page);
    if (refs.some(id => !ids.has(id))) issue('error', 'structure', 'Hay una referencia sin destino en el texto. Sustituye el signo ? con @.');
    if (refs.some(id => ids.has(id) && canFinish.has(page.id) && !canFinish.has(id)))
      issue('warning', 'deadend', 'Una referencia del texto lleva a una ruta sin final.');
    if (page.isEnding) continue;
    if (!page.choices.length && !refs.some(id => ids.has(id))) issue('error', 'deadend', 'Añade una decisión o marca esta escena como final.');
    if (cycles.has(page.id)) {
      if (canFinish.has(page.id)) issue('info', 'loop', 'Puedes volver a esta escena y también salir del recorrido para llegar a un final. Si esa repetición es intencionada, no hace falta corregirla.');
      else issue('warning', 'loop', 'Desde este bucle no se puede alcanzar ningún final.');
    }
    page.choices.forEach((choice, i) => {
      const label = 'Opción ' + (i + 1);
      const target = choice.targetPageId;
      if (!target) issue('error', 'deadend', label + ' sin destino.');
      else if (!ids.has(target)) issue('error', 'structure', label + ' con destino inexistente.');
      else if (canFinish.has(page.id) && !canFinish.has(target)) {
        issue('warning', 'deadend', label + ' conduce a una ruta sin ningún final.');
      }
      if (!choice.text.trim()) issue('error', 'incomplete', label + ' sin texto.');
    });
  }
  return issues;
}

export function getProjectStats({ pages }: Project) {
  const texts = pages.map(p => plainText(p.content));
  const totalChoices = pages.reduce((sum, p) => sum + (p.isEnding ? 0 : p.choices.length), 0);
  const { reachable } = routes(pages);
  let maxDepth = 0;
  for (const depth of reachable.values()) maxDepth = Math.max(maxDepth, depth);
  return {
    totalPages: pages.length,
    totalWords: texts.reduce((sum, t) => sum + (t.match(/\S+/g)?.length ?? 0), 0),
    totalChars: texts.reduce((sum, t) => sum + t.length, 0),
    endings: pages.filter(p => p.isEnding).length,
    deaths: pages.filter(p => p.isEnding && p.category === 'death').length,
    checkpoints: pages.filter(p => p.category === 'checkpoint').length,
    totalChoices,
    avgChoicesPerPage: pages.length ? (totalChoices / pages.length).toFixed(1) : '0',
    pagesWithImages: pages.filter(p => p.image || /<img\b/i.test(p.content)).length,
    maxDepth, reachable: reachable.size,
  };
}

// Group by distance from the opening scene. Disconnected drafts stay together
// below the playable story. Only coordinates change, never manuscript order.
export function arrangeScenes(pages: BookPage[]) {
  const { reachable } = routes(pages);
  const levels = new Map<number, BookPage[]>();
  const drafts: BookPage[] = [];
  for (const page of pages) {
    const depth = reachable.get(page.id);
    if (!depth) drafts.push(page);
    else {
      if (!levels.has(depth)) levels.set(depth, []);
      levels.get(depth).push(page);
    }
  }
  const rows = [...levels.keys()].sort((a,b) => a - b).map(depth => levels.get(depth));
  for (let i = 0; i < drafts.length; i += 5) rows.push(drafts.slice(i, i + 5));
  const positions = new Map<string, BookPage['position']>();
  let y = 50;
  for (const row of rows) {
    let count = 0;
    row.forEach((page, i) => {
      positions.set(page.id, { x: 400 + (i - (row.length - 1) / 2) * 270, y });
      if (!page.isEnding) count = Math.max(count, page.choices.length);
    });
    y += 180 + count * 24;
  }
  return pages.map(page => ({ ...page, position: positions.get(page.id) }));
}
