import { Project } from '@/types/project';
import { preloadProjectImages, preloadCoverImage } from '@/lib/imageUtils';

export async function exportToHTML(project: Project): Promise<string> {
  const imageMap = await preloadProjectImages(project.pages);
  const coverB64 = await preloadCoverImage(project.cover.backgroundImage);
  const pages = project.pages;
  const { items, variables } = project;

  const itemsJSON = JSON.stringify(items.map(i => ({ id: i.id, name: i.name, icon: i.icon, description: i.description, category: i.category })));
  const varsJSON = JSON.stringify(variables.map(v => ({ id: v.id, name: v.name, key: v.key, type: v.type, defaultValue: v.defaultValue })));

  const pagesHTML = pages.map(page => {
    const choicesHTML = page.choices.length > 0
      ? `<div class="choices">${page.choices.map(c => {
          if (!c.targetPageId) return `<div class="choice disabled">${c.text || '(sin destino)'}</div>`;
          const condAttr = c.conditions.length > 0 ? ` data-conditions='${JSON.stringify(c.conditions)}'` : '';
          const effAttr = c.effects.length > 0 ? ` data-effects='${JSON.stringify(c.effects)}'` : '';
          return `<a class="choice" href="#" data-target="${c.targetPageId}"${condAttr}${effAttr} onclick="handleChoice(this, event)">${c.text}</a>`;
        }).join('')}</div>`
      : page.isEnding
        ? `<div class="ending">— FIN —<br/><a class="btn-restart" href="#" onclick="restartGame(event)">Reiniciar</a></div>`
        : '';

    const imgTag = page.image ? `<img src="${imageMap.get(page.id) || page.image.url}" class="page-image" style="width:100%;max-height:300px;object-fit:cover;border-radius:8px;margin:0.8em 0;" />` : '';
    const pos = page.image?.position || 'after-title';

    return `
    <div id="page-${page.id}" class="page" style="display:none;">
      <div class="page-number">Escena ${page.number}</div>
      ${pos === 'before-title' ? imgTag : ''}
      ${page.title ? `<h2>${page.title}</h2>` : ''}
      ${pos === 'after-title' ? imgTag : ''}
      <div class="content">${page.content}</div>
      ${pos === 'end-of-text' ? imgTag : ''}
      ${choicesHTML}
    </div>`;
  }).join('\n');

  const firstPageId = pages[0]?.id || '';
  const hasItems = items.length > 0;
  const hasVars = variables.length > 0;
  const hasGameSystem = hasItems || hasVars;
  const hasCredits = !!project.credits;

  // Cover HTML with image
  const hasCoverImage = !!project.cover.backgroundImage;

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
        <img src="${project.cover.backgroundImage}" style="width:100%; display:block; border-radius:8px;" alt="Portada" />
        ${coverTextHTML}
      </div>`
    : coverTextHTML;

  // Credits page (clickable) — "Continuar" starts the game instead of going back to cover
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
  .choice.disabled { color: #4b5563; cursor: default; pointer-events: none; }
  .choice.hidden-choice { display: none; }
  .ending { text-align: center; padding: 2rem; color: #a78bfa; font-style: italic; font-size: 1.25rem; }
  .page-image { max-width: 100%; border-radius: 8px; margin-bottom: 1rem; }
  .img-center { display: block; margin: 1rem auto; }
  .btn-restart {
    display: inline-block; margin-top: 1.5rem; padding: 0.75rem 2rem;
    background: #a78bfa; color: #0f1117; border-radius: 8px; cursor: pointer;
    text-decoration: none; font-weight: bold; font-style: normal; font-size: 0.9rem;
  }
  .game-panel {
    position: fixed; top: 1rem; right: 1rem; width: 280px;
    background: #161825; border: 1px solid #2a2d3a; border-radius: 12px;
    padding: 1rem; z-index: 100; max-height: 80vh; overflow-y: auto;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    display: none;
  }
  .game-panel.visible { display: block; }
  .game-panel h3 { color: #a78bfa; font-size: 0.85rem; margin-bottom: 0.75rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.05em; }
  .game-panel .section { margin-bottom: 1rem; }
  .game-panel .section-title { color: #9ca3af; font-size: 0.7rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.1em; margin-bottom: 0.5rem; }
  .stat-row { display: flex; justify-content: space-between; align-items: center; padding: 0.35rem 0; border-bottom: 1px solid #1e1f2e; }
  .stat-name { color: #d1d5db; font-size: 0.8rem; }
  .stat-value { color: #a78bfa; font-size: 0.8rem; font-weight: 600; font-family: monospace; }
  .inv-item { display: flex; align-items: center; gap: 0.5rem; padding: 0.4rem 0.5rem; background: #1e1f2e; border-radius: 6px; margin-bottom: 0.3rem; }
  .inv-item .icon { font-size: 1.1rem; }
  .inv-item .name { color: #d1d5db; font-size: 0.8rem; }
  .inv-empty { color: #4b5563; font-style: italic; font-size: 0.75rem; }
  .panel-toggle {
    position: fixed; top: 1rem; right: 1rem; z-index: 101;
    background: #a78bfa; color: #0f1117; border: none; padding: 0.5rem 0.75rem;
    border-radius: 8px; cursor: pointer; font-weight: 600; font-size: 0.8rem;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
  }
  .panel-toggle:hover { background: #8b5cf6; }
  .effect-toast {
    position: fixed; bottom: 2rem; left: 50%; transform: translateX(-50%);
    background: #1e1f2e; border: 1px solid #a78bfa; color: #e2e4ea;
    padding: 0.75rem 1.5rem; border-radius: 8px; font-size: 0.85rem;
    z-index: 200; opacity: 0; transition: opacity 0.3s;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
  }
  .effect-toast.show { opacity: 1; }
  .cover-buttons { display: flex; flex-direction: column; gap: 0.75rem; margin-top: 2rem; align-items: center; }
  @media (max-width: 900px) {
    .game-panel { width: 240px; top: auto; bottom: 1rem; right: 1rem; max-height: 50vh; }
    .panel-toggle { top: auto; bottom: 1rem; }
  }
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

${hasGameSystem ? `
<button class="panel-toggle" id="panelToggle" style="display:none;" onclick="togglePanel()">📦 Inventario</button>
<div class="game-panel" id="gamePanel">
  <h3>Estado del jugador</h3>
  ${hasVars ? '<div class="section"><div class="section-title">Estadísticas</div><div id="statsContainer"></div></div>' : ''}
  ${hasItems ? '<div class="section"><div class="section-title">Inventario</div><div id="invContainer"><p class="inv-empty">Sin objetos</p></div></div>' : ''}
  <div style="margin-top:0.75rem;">
    <button class="btn-restart" style="font-size:0.7rem;padding:0.4rem 1rem;" onclick="saveGame()">💾 Guardar</button>
    <button class="btn-restart" style="font-size:0.7rem;padding:0.4rem 1rem;margin-left:0.3rem;" onclick="loadGame()">📂 Cargar</button>
  </div>
</div>
` : ''}

<div class="effect-toast" id="effectToast"></div>

<script>
  const ITEMS_DEF = ${itemsJSON};
  const VARS_DEF = ${varsJSON};
  let inventory = [];
  let gameVars = {};
  let currentPageId = null;
  let panelOpen = false;

  function initGameState() {
    inventory = [];
    gameVars = {};
    VARS_DEF.forEach(v => { gameVars[v.id] = v.defaultValue; });
  }

  function showCredits(e) {
    e.preventDefault();
    document.getElementById('cover').style.display = 'none';
    document.getElementById('credits-page').style.display = 'block';
  }

  function hideCredits(e) {
    e.preventDefault();
    document.getElementById('credits-page').style.display = 'none';
    document.getElementById('cover').style.display = '';
  }

  function startGame(e) {
    e.preventDefault();
    initGameState();
    document.getElementById('cover').style.display = 'none';
    var cp = document.getElementById('credits-page');
    if (cp) cp.style.display = 'none';
    ${hasGameSystem ? "document.getElementById('panelToggle').style.display = 'block';" : ''}
    showPage('${firstPageId}');
  }

  function restartGame(e) {
    e.preventDefault();
    initGameState();
    showPage('${firstPageId}');
    updatePanel();
  }

  function showPage(id) {
    document.querySelectorAll('.page').forEach(p => p.style.display = 'none');
    var target = document.getElementById('page-' + id);
    if (target) {
      target.style.display = 'block';
      window.scrollTo(0, 0);
      currentPageId = id;
      target.querySelectorAll('.choice[data-conditions]').forEach(el => {
        var conds = JSON.parse(el.getAttribute('data-conditions'));
        var visible = evaluateConditions(conds);
        el.classList.toggle('hidden-choice', !visible);
      });
      updatePanel();
    }
  }

  function evaluateConditions(conditions) {
    return conditions.every(cond => {
      if (cond.type === 'hasItem') return inventory.includes(cond.itemId);
      if (cond.type === 'variable') {
        var val = gameVars[cond.variableId];
        var target = cond.value;
        switch (cond.operator) {
          case '==': return val == target;
          case '!=': return val != target;
          case '>': return Number(val) > Number(target);
          case '<': return Number(val) < Number(target);
          case '>=': return Number(val) >= Number(target);
          case '<=': return Number(val) <= Number(target);
        }
      }
      return true;
    });
  }

  function applyEffects(effects) {
    var messages = [];
    effects.forEach(eff => {
      if (eff.type === 'giveItem') {
        if (!inventory.includes(eff.itemId)) {
          inventory.push(eff.itemId);
          var item = ITEMS_DEF.find(i => i.id === eff.itemId);
          if (item) messages.push(item.icon + ' Obtienes: ' + item.name);
        }
      }
      if (eff.type === 'removeItem') {
        var idx = inventory.indexOf(eff.itemId);
        if (idx >= 0) {
          inventory.splice(idx, 1);
          var item = ITEMS_DEF.find(i => i.id === eff.itemId);
          if (item) messages.push('❌ Pierdes: ' + item.name);
        }
      }
      if (eff.type === 'modifyVariable') {
        var v = VARS_DEF.find(vr => vr.id === eff.variableId);
        if (v) {
          if (eff.operation === 'set') gameVars[eff.variableId] = eff.value;
          else if (eff.operation === 'add') gameVars[eff.variableId] = Number(gameVars[eff.variableId] || 0) + Number(eff.value);
          else if (eff.operation === 'subtract') gameVars[eff.variableId] = Number(gameVars[eff.variableId] || 0) - Number(eff.value);
          messages.push('📊 ' + v.name + ': ' + gameVars[eff.variableId]);
        }
      }
    });
    if (messages.length > 0) showToast(messages.join(' | '));
  }

  function handleChoice(el, e) {
    e.preventDefault();
    var target = el.getAttribute('data-target');
    var effects = el.getAttribute('data-effects');
    if (effects) applyEffects(JSON.parse(effects));
    if (target) showPage(target);
  }

  function showToast(msg) {
    var toast = document.getElementById('effectToast');
    toast.textContent = msg;
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 3000);
  }

  function togglePanel() {
    panelOpen = !panelOpen;
    document.getElementById('gamePanel').classList.toggle('visible', panelOpen);
  }

  function updatePanel() {
    var statsEl = document.getElementById('statsContainer');
    if (statsEl) {
      statsEl.innerHTML = VARS_DEF.map(v =>
        '<div class="stat-row"><span class="stat-name">' + v.name + '</span><span class="stat-value">' + gameVars[v.id] + '</span></div>'
      ).join('');
    }
    var invEl = document.getElementById('invContainer');
    if (invEl) {
      if (inventory.length === 0) {
        invEl.innerHTML = '<p class="inv-empty">Sin objetos</p>';
      } else {
        invEl.innerHTML = inventory.map(id => {
          var item = ITEMS_DEF.find(i => i.id === id);
          if (!item) return '';
          return '<div class="inv-item"><span class="icon">' + item.icon + '</span><span class="name">' + item.name + '</span></div>';
        }).join('');
      }
    }
  }

  function saveGame() {
    var state = { currentPageId, inventory, gameVars };
    localStorage.setItem('${project.id}-save', JSON.stringify(state));
    showToast('💾 Partida guardada');
  }

  function loadGame() {
    var raw = localStorage.getItem('${project.id}-save');
    if (!raw) { showToast('No hay partida guardada'); return; }
    var state = JSON.parse(raw);
    inventory = state.inventory || [];
    gameVars = state.gameVars || {};
    document.getElementById('cover').style.display = 'none';
    var cp = document.getElementById('credits-page');
    if (cp) cp.style.display = 'none';
    ${hasGameSystem ? "document.getElementById('panelToggle').style.display = 'block';" : ''}
    showPage(state.currentPageId);
    showToast('📂 Partida cargada');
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
    resumeBtn.onclick = function(e) { e.preventDefault(); loadGame(); };
    resumeDiv.appendChild(resumeBtn);
    cover.appendChild(resumeDiv);
  }
</script>
</body>
</html>`;
}
