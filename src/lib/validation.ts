import { Project, BookPage } from '@/types/project';

export interface ValidationIssue {
  type: 'error' | 'warning' | 'info';
  pageId?: string;
  pageNumber?: number;
  message: string;
  category: 'orphan' | 'deadend' | 'loop' | 'incomplete' | 'structure';
}

export function validateProject(project: Project): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const pages = project.pages;

  if (pages.length === 0) {
    issues.push({ type: 'warning', message: 'El proyecto no tiene páginas.', category: 'structure' });
    return issues;
  }

  const firstPage = pages[0];
  const pageMap = new Map(pages.map(p => [p.id, p]));

  // All targeted page IDs
  const targetedIds = new Set<string>();
  pages.forEach(page => {
    page.choices.forEach(c => {
      if (c.targetPageId) targetedIds.add(c.targetPageId);
    });
  });

  pages.forEach(page => {
    // Orphan pages (not reachable from any other page, except first)
    if (page.id !== firstPage.id && !targetedIds.has(page.id)) {
      issues.push({
        type: 'warning',
        pageId: page.id,
        pageNumber: page.number,
        message: `Página #${page.number} "${page.title}" es huérfana (ninguna opción lleva a ella).`,
        category: 'orphan',
      });
    }

    // Dead-end non-ending pages
    if (!page.isEnding && page.choices.length === 0) {
      issues.push({
        type: 'error',
        pageId: page.id,
        pageNumber: page.number,
        message: `Página #${page.number} "${page.title}" no tiene opciones ni está marcada como final.`,
        category: 'deadend',
      });
    }

    // Choices without target
    page.choices.forEach((c, i) => {
      if (!c.targetPageId) {
        issues.push({
          type: 'error',
          pageId: page.id,
          pageNumber: page.number,
          message: `Opción ${i + 1} en página #${page.number} no tiene destino asignado.`,
          category: 'deadend',
        });
      } else if (!pageMap.has(c.targetPageId)) {
        issues.push({
          type: 'error',
          pageId: page.id,
          pageNumber: page.number,
          message: `Opción "${c.text}" en página #${page.number} apunta a una página inexistente.`,
          category: 'structure',
        });
      }

      if (!c.text.trim()) {
        issues.push({
          type: 'warning',
          pageId: page.id,
          pageNumber: page.number,
          message: `Opción ${i + 1} en página #${page.number} no tiene texto.`,
          category: 'incomplete',
        });
      }
    });

    // Empty content
    const textContent = page.content.replace(/<[^>]*>/g, '').trim();
    if (!textContent) {
      issues.push({
        type: 'warning',
        pageId: page.id,
        pageNumber: page.number,
        message: `Página #${page.number} "${page.title}" no tiene contenido.`,
        category: 'incomplete',
      });
    }
  });

  // Detect simple loops (self-referencing)
  pages.forEach(page => {
    page.choices.forEach(c => {
      if (c.targetPageId === page.id) {
        issues.push({
          type: 'warning',
          pageId: page.id,
          pageNumber: page.number,
          message: `Página #${page.number} tiene una opción que apunta a sí misma (bucle).`,
          category: 'loop',
        });
      }
    });
  });

  // Detect cycles (DFS from first page)
  const visited = new Set<string>();
  const inStack = new Set<string>();
  const cyclePages = new Set<string>();

  function dfs(id: string) {
    if (inStack.has(id)) {
      cyclePages.add(id);
      return;
    }
    if (visited.has(id)) return;
    visited.add(id);
    inStack.add(id);
    const page = pageMap.get(id);
    if (page) {
      page.choices.forEach(c => {
        if (c.targetPageId && c.targetPageId !== id) dfs(c.targetPageId);
      });
    }
    inStack.delete(id);
  }

  dfs(firstPage.id);

  cyclePages.forEach(id => {
    const page = pageMap.get(id);
    if (page) {
      issues.push({
        type: 'info',
        pageId: page.id,
        pageNumber: page.number,
        message: `Página #${page.number} forma parte de un ciclo. Verifica que no sea un bucle infinito.`,
        category: 'loop',
      });
    }
  });

  // Check no endings exist
  const endings = pages.filter(p => p.isEnding);
  if (endings.length === 0) {
    issues.push({
      type: 'warning',
      message: 'No hay páginas marcadas como final. La historia no tiene conclusión.',
      category: 'structure',
    });
  }

  return issues;
}

export function getProjectStats(project: Project) {
  const pages = project.pages;
  const stripHTML = (html: string) => {
    const div = document.createElement('div');
    div.innerHTML = html;
    return div.textContent || div.innerText || '';
  };

  const totalWords = pages.reduce((sum, p) => {
    const text = stripHTML(p.content).trim();
    return sum + (text ? text.split(/\s+/).length : 0);
  }, 0);

  const totalChars = pages.reduce((sum, p) => sum + stripHTML(p.content).length, 0);
  const endings = pages.filter(p => p.isEnding).length;
  const deaths = pages.filter(p => p.category === 'death').length;
  const checkpoints = pages.filter(p => p.category === 'checkpoint').length;
  const totalChoices = pages.reduce((sum, p) => sum + p.choices.length, 0);
  const avgChoicesPerPage = pages.length > 0 ? (totalChoices / pages.length).toFixed(1) : '0';
  const pagesWithImages = pages.filter(p => p.image).length;
  const pagesWithConditions = pages.filter(p => p.choices.some(c => c.conditions.length > 0)).length;

  // Branching depth (longest path from first page using BFS)
  let maxDepth = 0;
  if (pages.length > 0) {
    const pageMap = new Map(pages.map(p => [p.id, p]));
    const visited = new Set<string>();
    const queue: [string, number][] = [[pages[0].id, 1]];
    visited.add(pages[0].id);
    while (queue.length > 0) {
      const [id, depth] = queue.shift()!;
      maxDepth = Math.max(maxDepth, depth);
      const page = pageMap.get(id);
      if (page) {
        page.choices.forEach(c => {
          if (c.targetPageId && !visited.has(c.targetPageId)) {
            visited.add(c.targetPageId);
            queue.push([c.targetPageId, depth + 1]);
          }
        });
      }
    }
  }

  return {
    totalPages: pages.length,
    totalWords,
    totalChars,
    endings,
    deaths,
    checkpoints,
    totalChoices,
    avgChoicesPerPage,
    pagesWithImages,
    pagesWithConditions,
    totalItems: project.items.length,
    totalVariables: project.variables.length,
    maxDepth,
  };
}
