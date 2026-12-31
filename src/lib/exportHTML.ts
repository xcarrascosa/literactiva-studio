import { sceneIndex } from '@/lib/sceneReferences';
import {sceneLabel} from '@/lib/edition';
import type { Project } from '@/types/project';
import { WebAssets, renderText, type Illustration } from './web/assets';
import { checkTheme, themeCSS, themes, type WebTheme } from './web/theme';
import styles from './web/reader.css?raw';
import runtime from './web/reader.js?raw';

export type WebFormat = 'html' | 'itch';
type Preview = 'cover' | 'scene';
export interface WebBook {
  title: string;
  id: string;
  markup: string;
  images: Illustration[];
}

function escape(text: string) {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function ornament(type: WebTheme['ornament']) {
  if (type === 'none') return '';
  const shape = {
    star: '<circle cx="24" cy="24" r="15"/><path d="M24 1 28 20 47 24 28 28 24 47 20 28 1 24 20 20Z M10 10 16 16 M32 32 38 38 M10 38 16 32 M32 16 38 10"/>',
    leaf: '<path d="M7 43 Q22 29 36 10 M12 36 Q-1 6 42 4 Q43 43 12 36 M19 30 18 17 M25 23 35 21"/>',
    diamond: '<path d="M4 24 24 4 44 24 24 44Z M14 24 24 14 34 24 24 34Z M0 24H48"/>',
  }[type];
  return `<svg class="ornament" aria-hidden="true" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.6">${shape}</svg>`;
}

async function coverMarkup(book: Project, assets: WebAssets, credits: boolean) {
  const cover = book.cover;
  const hasArt = !!cover.backgroundImage;
  const showText = cover.showTextOverlay;
  const x = Math.min(60, Math.max(40, cover.textPosition.x));
  const y = Math.min(85, Math.max(15, cover.textPosition.y));
  const overlay = showText && (cover.titleText || cover.subtitleText || cover.authorText)
    ? `<div class="overlay" style="left:${x}%;top:${y}%"><strong>${escape(cover.titleText)}</strong>
       <span>${escape(cover.subtitleText)}</span><span>${escape(cover.authorText)}</span></div>` : '';
  const art = hasArt ? `<div class="art"><img alt="Portada" data-asset="${await assets.add(cover.backgroundImage, 'la portada')}">${overlay}</div>` : '';
  const title = (!hasArt && showText && cover.titleText) || book.title;
  const author = (!hasArt && showText && cover.authorText) || book.author;
  const description = (!hasArt && showText && cover.subtitleText) || book.description;
  return `<section id="cover" tabindex="-1" hidden class="${hasArt ? '' : 'solo'}">
    ${art}<div class="intro">
      <div class="label">${escape(book.genre)}</div>
      <h1>${escape(title || 'Sin título')}</h1>
      ${author ? `<p class="byline">${escape(author)}</p>` : ''}
      <p class="description">${escape(description)}</p>
      <div class="actions">
        <button id="resume" class="primary" hidden>Continuar partida</button>
        <button id="begin" class="primary">Empezar</button>
        ${credits ? '<button data-go="credits">Créditos</button>' : ''}
      </div>
    </div>
  </section>`;
}

// Resolve media once per export dialog, independently of the chosen design.
export async function prepareWebBook(project: Project): Promise<WebBook> {
  if (!project.pages.length) throw new Error('Añade al menos una escena antes de exportar.');
  const assets = new WebAssets();
  const credits = await renderText(project.credits, assets, 'los créditos');
  const hasCredits = !!credits.replace(/<\/?p>|<br>/g, '').trim();
  const sections = [await coverMarkup(project, assets, hasCredits)];
  if (hasCredits) sections.push(`<section class="sheet" id="credits" tabindex="-1" hidden>
    <h2>Créditos</h2><div class="prose">${credits}</div><button class="primary" data-go="cover">Volver a la portada</button></section>`);

  const destinationsById = sceneIndex(project.pages);
  const indices = new Map(project.pages.map((page, i) => [page.id, i]));
  for (const [index, page] of project.pages.entries()) {
    const context = 'la escena ' + page.number;
    const prose = await renderText(page.content, assets, context, page.title, { scenes: destinationsById, format: 'web' });
    const image = page.image ? `<img alt="${escape(page.image.alt || '')}" data-asset="${await assets.add(page.image.url, context)}">` : '';
    const at = (pos: string) => page.image?.position === pos ? image : '';
    const icon = page.choiceIcon ? await assets.add(page.choiceIcon, context) : null;
    const hint = page.hint?.text.trim() ? `<details class="hint"><summary>${escape(page.hint.label || 'Pista')}</summary><p>${escape(page.hint.text)}</p></details>` : '';
    const choices = page.choices.map((choice, i) => {
      const target = indices.get(choice.targetPageId);
      const action = target === undefined ? 'disabled' : `data-go="scene-${target}"`;
      const marker = icon === null ? `<small>${String(i + 1).padStart(2, '0')}</small>` : `<img alt="" data-asset="${icon}">`;
      return `<button class="choice" ${action}>${marker}${escape(choice.text || '…')}</button>`;
    }).join('');
    const ending = page.category === 'death' ? 'Has muerto' : page.category === 'checkpoint' ? 'Continuará' : 'Fin';
    sections.push(`<section class="sheet" id="scene-${index}" data-scene="${escape(page.id)}" tabindex="-1" hidden>
      ${page.unnumbered ? '' : '<p class="label">' + escape(sceneLabel(project,page.number)) + '</p>'}
      ${at('before-title')}${page.title ? `<h2>${escape(page.title)}</h2>` : ''}${at('after-title')}
      <div class="prose">${prose}</div>${at('end-of-text')}
      <div class="divider"></div>
      ${!page.isEnding && !choices && prose.includes('data-go=') ? '' : page.isEnding || !choices
        ? `<div class="end"><p class="label">${page.isEnding ? ending : 'Sin decisiones'}</p><button class="primary" data-go="cover">Volver a la portada</button></div>`
        : `<div class="choices">${choices}</div>`}
      ${hint}
    </section>`);
  }
  return { title: project.title, id: project.id, markup: sections.join('\n'), images: assets.images };
}

export function renderReader(book: WebBook, design: WebTheme, format: WebFormat, preview?: Preview) {
  const theme = checkTheme(design);
  const mark = ornament(theme.ornament);
  const markup = book.markup.replace('<div class="intro">', '<div class="intro">' + (book.markup.includes('class="solo"') ? mark : ''))
    .replace(/<div class="divider"><\/div>/g, `<div class="divider">${mark}</div>`);
  const images = book.images.map(image => format === 'itch' ? image.path : image.data);
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${escape(book.title)}</title>
<style>${themeCSS(theme)}\n${styles}</style>
</head>
<body class="${theme.choices}" data-book="${escape(book.id)}" data-preview="${preview || ''}">
<nav id="tools" aria-label="Lectura" hidden>
  <button data-go="cover">← Portada</button><span>${escape(book.title)}</span>
  <button id="smaller" aria-label="Reducir letra">A−</button><button id="larger" aria-label="Ampliar letra">A+</button>
</nav>
<div id="notice" role="status"></div>
<main>${markup}</main>
<dialog id="confirm" aria-label="Empezar de nuevo">
  <p>¿Quieres empezar de nuevo? Se sustituirá la partida guardada.</p>
  <button id="cancel" autofocus>Cancelar</button> <button class="primary" id="accept">Reiniciar</button>
</dialog>
<noscript>Activa JavaScript para jugar.</noscript>
<script id="images" type="application/json">${JSON.stringify(images)}</script>
<script>${runtime}</script>
</body></html>`;
}

export async function exportToHTML(project: Project) {
  return renderReader(await prepareWebBook(project), project.settings.webTheme ?? themes[0], 'html');
}

export async function webDownload(book: WebBook, theme: WebTheme, format: WebFormat) {
  const html = renderReader(book, theme, format);
  if (format === 'html') return new Blob([html], { type: 'text/html;charset=utf-8' });
  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();
  zip.file('index.html', html, { compression: 'DEFLATE' });
  let size = new Blob([html]).size;
  if (book.images.length >= 1000 || size > 200_000_000) throw new Error('Reduce el tamaño del libro o el número de imágenes para itch.io.');
  for (const image of book.images) {
    const base64 = image.data.split(',')[1];
    const bytes = Math.ceil(base64.length * 0.75);
    size += bytes;
    if (bytes > 200_000_000 || size > 500_000_000) throw new Error('El libro supera el límite de tamaño de itch.io. Reduce las imágenes.');
    zip.file(image.path, base64, { base64: true, createFolders: false });
  }
  return zip.generateAsync({ type: 'blob' });
}
