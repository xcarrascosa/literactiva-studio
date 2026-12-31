import { sceneIndex } from '@/lib/sceneReferences';
import {sceneLabel} from '@/lib/edition';
import type { BookPage, Project } from '@/types/project';
import { renderText, WebAssets, type Illustration } from '../web/assets';
import { compatibleImage, makeCover, type Cover } from './images';
import type { EbookTheme, Profile } from './theme';

export type Chapter = { id: string; label: string; body: string };
export type Manuscript = {
  project: Project;
  cover: Cover;
  images: Illustration[];
  credits: string;
  scenes: { page: BookPage; content: string; image: string; iconPath?: string; imagePath?: string }[];
};

function characters(text: string) {
  return Array.from(text).filter(char => {
    const n = char.codePointAt(0);
    return n === 9 || n === 10 || n === 13 || (n >= 32 && n <= 0xd7ff) || (n >= 0xe000 && n <= 0xfffd) || n >= 0x10000;
  }).join('');
}

export function xml(text: string) {
  return characters(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function checkStory(project: Project) {
  if (!project.title.trim()) throw new Error('Dale un título al libro antes de exportar.');
  if (!project.pages.length) throw new Error('Añade al menos una escena.');
  const ids = new Set(project.pages.map(page => page.id));
  const broken = project.pages.filter(page => !page.isEnding && page.choices.some(c => !ids.has(c.targetPageId) || !c.text.trim()));
  if (broken.length) throw new Error('Completa el texto y el destino de las decisiones en las escenas ' +
    broken.map(p => '#' + p.number).join(', ') + '.');
}

// Serialise the sanitised editor fragment as XML, including empty tags and
// Unicode entities. Keep the vocabulary compatible with EPUB 2's XHTML subset.
export function xhtmlFragment(html: string, images: Illustration[]) {
  const root = document.createElement('template');
  root.innerHTML = html;
  // Keep relative paths inert until the reader opens the packaged book.
  const body = root.content.ownerDocument.createElement('div');
  body.className = 'story';
  body.append(root.content);
  for (const element of body.querySelectorAll('img[data-asset]')) {
    element.setAttribute('src', images[Number(element.getAttribute('data-asset'))].path);
    element.removeAttribute('data-asset');
  }
  for (const a of body.querySelectorAll('a')) {
    a.removeAttribute('target');
    a.removeAttribute('rel');
  }
  for (const el of body.querySelectorAll('s,del,u,mark')) {
    const span = body.ownerDocument.createElement('span');
    span.className = el.matches('s,del') ? 'strike' : 'underline';
    span.append(...el.childNodes);
    el.replaceWith(span);
  }
  for (const ol of body.querySelectorAll('ol')) ol.removeAttribute('start');
  // Block containers cannot contain bare text or inline images in old readers.
  for (const container of [body, ...body.querySelectorAll('blockquote')]) {
    let line: HTMLParagraphElement | undefined;
    for (const node of [...container.childNodes]) {
      if (node.nodeType === Node.ELEMENT_NODE && (node as Element).matches('p,ol,ul,blockquote,pre,hr,h1,h2,h3,h4,h5,h6')) {
        line = undefined;
      } else if (node.textContent.trim() || node.nodeType === Node.ELEMENT_NODE || line) {
        if (!line) {
          line = body.ownerDocument.createElement('p');
          container.insertBefore(line, node);
        }
        line.append(node);
      }
    }
  }
  const value = new XMLSerializer().serializeToString(body);
  return characters(value);
}

export async function prepareManuscript(project: Project): Promise<Manuscript> {
  checkStory(project);
  const background = project.cover.backgroundImage;
  const covers = new WebAssets();
  if (background) await covers.add(background, 'la portada');
  const cover = await makeCover(project, covers.images[0]?.data);
  const media = new WebAssets();
  const credits = await renderText(project.credits, media, 'los créditos');
  const destinationsById = sceneIndex(project.pages);
  const raw: { page: BookPage; content: string; icon: number | null; image: number | null }[] = [];
  for (const page of project.pages) {
    const where = 'la escena ' + page.number;
    const content = await renderText(page.content, media, where, page.title, { scenes: destinationsById, format: 'ebook' });
    const image = page.image ? await media.add(page.image.url, where) : null;
    const icon = page.choiceIcon ? await media.add(page.choiceIcon, where) : null;
    raw.push({ page, content, image, icon });
  }
  const images: Illustration[] = [];
  for (const source of media.images) images.push(await compatibleImage(source));
  return {
    project, cover, images,
    credits: credits.replace(/<\/?p>|<br>/g, '').trim() ? xhtmlFragment(credits, images) : '',
    scenes: raw.map(({ page, content, image, icon }) => ({
      page, content: xhtmlFragment(content, images),
      iconPath: icon === null ? undefined : images[icon].path,
      imagePath: image === null ? undefined : images[image].path,
      image: image === null ? '' : `<p class="picture"><img alt="${xml(page.image.alt || '')}" src="${images[image].path}" /></p>`,
    })),
  };
}

export function chapters(book: Manuscript, theme: EbookTheme, profile: Profile) {
  const { project, scenes, credits } = book;
  const destinations = new Map(scenes.map(({ page }, i) => [page.id, 'scene-' + (i + 1) + '.xhtml']));
  const divider = theme.ornament === 'none' ? '' : theme.ornament === 'stars'
    ? '<p class="divider">* &#160; * &#160; *</p>' : '<div class="divider rule"></div>';
  const hints: string[] = [];
  const entries: Chapter[] = scenes.map(({ page, content, image, iconPath }, i) => {
    const number = sceneLabel(project,page.number);
    const label = page.unnumbered ? page.title || 'Introducción' : theme.index === 'titles' && page.title ? number + ' · ' + page.title : number;
    const position = (pos: string) => page.image?.position === pos ? image : '';
    const ending = page.category === 'death' ? 'Has muerto' : page.category === 'checkpoint' ? 'Continuará' : 'Fin';
    let hint = '';
    if (page.hint?.text.trim()) {
      const title = xml(page.hint.label || 'Pista');
      const note = 'hint-' + (i + 1);
      const noteType = profile === 'epub3' ? ' epub:type="footnote"' : '';
      const linkType = profile === 'epub3' ? ' epub:type="noteref"' : '';
      hint = `<p class="center" id="call"><a${linkType} href="hints.xhtml#${note}">${title}</a></p>`;
      hints.push(`<div id="${note}"${noteType}><h2>${title}</h2><p>${xml(page.hint.text)}</p><p class="center"><a href="${destinations.get(page.id)}#call">Volver a ${xml(label)}</a></p></div>`);
    }
    const marker = (n: number) => iconPath ? `<img class="choice-icon" src="${iconPath}" alt="" /> ` : `<span class="ordinal">${n + 1}.</span> `;
    const choices = page.choices.map((choice, n) =>
      `<p class="action"><a href="${destinations.get(choice.targetPageId)}">${marker(n)}${xml(choice.text)}</a></p>`).join('\n');
    const end = `<p class="finish">${page.isEnding ? ending : 'Sin decisiones'}</p><p class="center"><a href="scene-1.xhtml">Volver a empezar</a></p>`;
    return {
      id: 'scene-' + (i + 1), label,
      body: `${position('before-title')}${page.title && !page.unnumbered ? '<p class="label">' + xml(number) + '</p>' : ''}
<h1>${xml(page.title || number)}</h1>${position('after-title')}
${content}${position('end-of-text')}${divider}
<div class="actions">${page.isEnding || (!choices && !content.includes('href="scene-')) ? end : choices}</div>${hint}`,
    };
  });
  const start = '<p class="center"><a href="scene-1.xhtml">Empezar la aventura</a></p>';
  const front: Chapter[] = [];
  if (profile !== 'kdp') front.push({
    id: 'cover', label: 'Cubierta',
    body: `<p class="cover"><img src="images/cover.jpg" alt="${xml(project.title)}" /></p>`,
  });
  front.push({
    id: 'title', label: 'Portadilla',
    body: `<div class="title"><p class="label">${xml(project.genre)}</p><h1>${xml(project.title)}</h1>
      ${project.author ? '<p class="author">' + xml(project.author) + '</p>' : ''}${divider}
      ${project.description ? '<p>' + xml(project.description) + '</p>' : ''}
      <p class="center">Elige una opción al final de cada escena para seguir tu camino.</p>
      ${start}<p class="center"><a href="contents.xhtml">Índice</a></p></div>`,
  });
  if (credits) front.push({ id: 'credits', label: 'Créditos', body: '<h1>Créditos</h1>' + credits });
  if (hints.length) entries.push({ id: 'hints', label: 'Pistas', body: '<h1>Pistas</h1>' + hints.join('') });
  const list = [...front.filter(c => c.id !== 'cover'), ...entries];
  const toc = list.map(c => `<li><a href="${c.id}.xhtml">${xml(c.label)}</a></li>`).join('\n');
  const index = { id: 'contents', label: 'Índice', body: `<h1>Índice</h1><ol class="contents">${toc}</ol>` };
  const spine = [...front, index, ...entries];
  return { spine, list, toc };
}
