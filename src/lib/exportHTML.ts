import { Project } from '@/types/project';

export function exportToHTML(project: Project): string {
  const pages = project.pages;
  const pageMap = new Map(pages.map(p => [p.id, p]));

  const pagesHTML = pages.map(page => {
    const choicesHTML = page.choices.length > 0
      ? `<div class="choices">${page.choices.map(c => {
          if (!c.targetPageId) return `<div class="choice disabled">${c.text || '(sin destino)'}</div>`;
          return `<a class="choice" href="#page-${c.targetPageId}" onclick="showPage('${c.targetPageId}')">${c.text}</a>`;
        }).join('')}</div>`
      : page.isEnding
        ? '<div class="ending">— FIN —</div>'
        : '';

    return `
    <div id="page-${page.id}" class="page" style="display:none;">
      <div class="page-number">Página ${page.number}</div>
      ${page.title ? `<h2>${page.title}</h2>` : ''}
      ${page.image ? `<img src="${page.image.url}" class="page-image img-${page.image.position}" />` : ''}
      <div class="content">${page.content.replace(/\n/g, '<br/>')}</div>
      ${choicesHTML}
    </div>`;
  }).join('\n');

  const firstPageId = pages[0]?.id || '';

  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${project.title} — por ${project.author}</title>
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { 
    font-family: 'Georgia', serif; background: #0f1117; color: #e2e4ea;
    min-height: 100vh; display: flex; justify-content: center; padding: 2rem;
  }
  .book { max-width: 700px; width: 100%; }
  .cover { text-align: center; padding: 4rem 2rem; border-bottom: 1px solid #2a2d3a; margin-bottom: 2rem; }
  .cover h1 { font-size: 2.5rem; margin-bottom: 0.5rem; color: #a78bfa; }
  .cover .subtitle { font-style: italic; color: #9ca3af; margin-bottom: 1rem; }
  .cover .author { color: #6b7280; }
  .page { padding: 2rem 0; }
  .page-number { color: #6b7280; font-size: 0.85rem; margin-bottom: 0.5rem; }
  .page h2 { font-size: 1.5rem; margin-bottom: 1rem; color: #c4b5fd; }
  .content { line-height: 1.8; margin-bottom: 2rem; }
  .choices { display: flex; flex-direction: column; gap: 0.75rem; }
  .choice { 
    display: block; padding: 1rem 1.5rem; background: #1e1f2e; border: 1px solid #2a2d3a;
    border-radius: 8px; color: #a78bfa; text-decoration: none; cursor: pointer;
    transition: all 0.2s;
  }
  .choice:hover { background: #252740; border-color: #a78bfa; }
  .choice.disabled { color: #4b5563; cursor: default; }
  .ending { text-align: center; padding: 2rem; color: #a78bfa; font-style: italic; font-size: 1.25rem; }
  .page-image { max-width: 100%; border-radius: 8px; margin-bottom: 1rem; }
  .img-center { display: block; margin: 1rem auto; }
  .btn-restart {
    display: inline-block; margin-top: 2rem; padding: 0.75rem 2rem;
    background: #a78bfa; color: #0f1117; border-radius: 8px; cursor: pointer;
    text-decoration: none; font-weight: bold;
  }
</style>
</head>
<body>
<div class="book">
  <div class="cover" id="cover">
    <h1>${project.title}</h1>
    <p class="subtitle">${project.description}</p>
    <p class="author">por ${project.author}</p>
    <br/>
    <a class="choice" href="#" onclick="showPage('${firstPageId}'); document.getElementById('cover').style.display='none';">Comenzar la aventura</a>
  </div>
  ${pagesHTML}
</div>
<script>
  function showPage(id) {
    document.querySelectorAll('.page').forEach(p => p.style.display = 'none');
    const target = document.getElementById('page-' + id);
    if (target) { target.style.display = 'block'; window.scrollTo(0, 0); }
    localStorage.setItem('${project.id}-progress', id);
  }
  // Restore progress
  const saved = localStorage.getItem('${project.id}-progress');
  if (saved) {
    document.getElementById('cover').style.display = 'none';
    showPage(saved);
  }
</script>
</body>
</html>`;
}
