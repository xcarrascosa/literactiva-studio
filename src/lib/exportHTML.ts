import { Project } from '@/types/project';
import { preloadProjectImages, preloadCoverImage } from '@/lib/imageUtils';

export async function exportToHTML(project: Project): Promise<string> {
  const imageMap = await preloadProjectImages(project.pages);
  const coverB64 = await preloadCoverImage(project.cover.backgroundImage);
  const pages = project.pages;

  const pagesHTML = pages.map(page => {
    const choicesHTML = page.choices.length > 0
      ? `<div class="choices">${page.choices.map(c => {
          if (!c.targetPageId) return `<div class="choice disabled">${c.text || '(sin destino)'}</div>`;
          return `<a class="choice" href="#" data-target="${c.targetPageId}" onclick="handleChoice(this, event)">${c.text}</a>`;
        }).join('')}</div>`
      : page.isEnding
        ? `<div class="ending">— FIN —<br/><a class="btn-restart" href="#" onclick="restartGame(event)">Reiniciar</a></div>`
        : '';

    const imgTag = page.image ? `<img src="${imageMap.get(page.id) || page.image.url}" class="page-image" style="width:100%;max-height:300px;object-fit:cover;border-radius:8px;margin:0.8em 0;" />` : '';
    const pos = page.image?.position || 'after-title';

    // Strip leading heading from content if it matches the title to avoid duplication
    let cleanContent = page.content;
    if (page.title) {
      const titleEscaped = page.title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      cleanContent = cleanContent.replace(new RegExp(`^\\s*<h[12][^>]*>\\s*${titleEscaped}\\s*</h[12]>\\s*`, 'i'), '');
    }

    return `
    <div id="page-${page.id}" class="page" style="display:none;">
      ${pos === 'before-title' ? imgTag : ''}
      ${page.title ? `<h2>${page.title}</h2>` : ''}
      ${pos === 'after-title' ? imgTag : ''}
      <div class="content">${cleanContent}</div>
      ${pos === 'end-of-text' ? imgTag : ''}
      ${choicesHTML}
    </div>`;
  }).join('\n');

  const firstPageId = pages[0]?.id || '';
  const hasCredits = !!project.credits;

  const hasCoverImage = !!coverB64;

  let coverTextHTML = '';
  if (project.cover.showTextOverlay && (project.cover.titleText || project.cover.subtitleText || project.cover.authorText)) {
    const pos = project.cover.textPosition || { x: 50, y: 50 };
    coverTextHTML = `<div style="position:absolute; left:${pos.x}%; top:${pos.y}%; transform:translate(-50%,-50%); background:rgba(0,0,0,0.9); padding:1.5rem 2rem; font-family:Helvetica,Arial,sans-serif; text-align:center; z-index:1;">
      ${project.cover.titleText ? `<h1 style="color:white; font-size:2rem; margin-bottom:0.3rem;">${project.cover.titleText}</h1>` : ''}
      ${project.cover.subtitleText ? `<p style="color:#ddd; font-style:italic; font-size:0.9rem;">${project.cover.subtitleText}</p>` : ''}
      ${project.cover.authorText ? `<p style="color:#bbb; font-size:0.85rem; margin-top:0.5rem;">${project.cover.authorText}</p>` : ''}
    </div>`;
  } else if (!hasCoverImage) {
    coverTextHTML = `<h1 style="font-size:2.5rem; margin-bottom:0.5rem; color:#a78bfa;">${project.title}</h1>
      <p class="subtitle">${project.description}</p>
      <p class="author">por ${project.author}</p>`;
  }

  const coverImageHTML = hasCoverImage
    ? `<div style="position:relative; width:100%; border-radius:8px; overflow:hidden;">
        <img src="${coverB64}" style="width:100%; display:block; border-radius:8px;" alt="Portada" />
        ${coverTextHTML}
      </div>`
    : coverTextHTML;

  const creditsPageHTML = hasCredits ? `
    <div id="credits-page" class="page" style="display:none;">
      <h2 style="color:#a78bfa; margin-bottom:1rem;">Créditos</h2>
      <div class="content">${project.credits}</div>
      <div style="margin-top:2rem; text-align:center;">
        <a class="choice" href="#" onclick="startGame(event)">Empezar</a>
      </div>
    </div>` : '';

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
  .book { max-width: 700px; width: 100%; position: relative; }
  .cover { position: relative; border-bottom: 1px solid #2a2d3a; margin-bottom: 2rem; }
  .page { padding: 2rem 0; }
  .page h2 { font-size: 1.5rem; margin-bottom: 1rem; color: #c4b5fd; }
  .content { line-height: 1.8; margin-bottom: 2rem; }
  .choices { display: flex; flex-direction: column; gap: 0.75rem; }
  .choice { 
    display: block; padding: 1rem 1.5rem; background: #1e1f2e; border: 1px solid #2a2d3a;
    border-radius: 8px; color: #a78bfa; text-decoration: none; cursor: pointer;
    transition: all 0.2s;
  }
  .choice:hover { background: #252740; border-color: #a78bfa; }
  .choice.disabled { color: #4b5563; cursor: default; pointer-events: none; }
  .ending { text-align: center; padding: 2rem; color: #a78bfa; font-style: italic; font-size: 1.25rem; }
  .page-image { max-width: 100%; border-radius: 8px; margin-bottom: 1rem; }
  .btn-restart {
    display: inline-block; margin-top: 1.5rem; padding: 0.75rem 2rem;
    background: #a78bfa; color: #0f1117; border-radius: 8px; cursor: pointer;
    text-decoration: none; font-weight: bold; font-style: normal; font-size: 0.9rem;
  }
  .cover-buttons { display: flex; flex-direction: column; gap: 0.75rem; margin-top: 2rem; align-items: center; }
</style>
</head>
<body>
<div class="book">
  <div class="cover" id="cover" style="text-align:center; padding:2rem 0; margin-bottom:2rem;">
    <div style="margin-bottom:1.5rem;">
      <a class="choice" href="#" onclick="startGame(event)" style="display:inline-block;">▶ Empezar</a>
    </div>
    ${coverImageHTML}
    ${hasCredits ? `<div style="margin-top:1.5rem;"><a class="choice" href="#" onclick="showCredits(event)" style="display:inline-block;">📜 Créditos</a></div>` : ''}
  </div>
  ${creditsPageHTML}
  ${pagesHTML}
</div>

<script>
  let currentPageId = null;

  function showCredits(e) {
    e.preventDefault();
    document.getElementById('cover').style.display = 'none';
    document.getElementById('credits-page').style.display = 'block';
  }

  function startGame(e) {
    e.preventDefault();
    document.getElementById('cover').style.display = 'none';
    var cp = document.getElementById('credits-page');
    if (cp) cp.style.display = 'none';
    showPage('${firstPageId}');
  }

  function restartGame(e) {
    e.preventDefault();
    showPage('${firstPageId}');
  }

  function showPage(id) {
    document.querySelectorAll('.page').forEach(p => p.style.display = 'none');
    var target = document.getElementById('page-' + id);
    if (target) {
      target.style.display = 'block';
      window.scrollTo(0, 0);
      currentPageId = id;
    }
  }

  function handleChoice(el, e) {
    e.preventDefault();
    var target = el.getAttribute('data-target');
    if (target) showPage(target);
  }

  var hasSave = localStorage.getItem('${project.id}-save');
  if (hasSave) {
    var cover = document.getElementById('cover');
    var resumeDiv = document.createElement('div');
    resumeDiv.style.marginTop = '1rem';
    var resumeBtn = document.createElement('a');
    resumeBtn.className = 'choice';
    resumeBtn.href = '#';
    resumeBtn.style.display = 'inline-block';
    resumeBtn.textContent = '📂 Continuar partida guardada';
    resumeBtn.onclick = function(e) {
      e.preventDefault();
      var raw = localStorage.getItem('${project.id}-save');
      if (raw) {
        var state = JSON.parse(raw);
        document.getElementById('cover').style.display = 'none';
        showPage(state.currentPageId);
      }
    };
    resumeDiv.appendChild(resumeBtn);
    cover.appendChild(resumeDiv);
  }
</script>
</body>
</html>`;
}
