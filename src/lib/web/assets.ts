import type { sceneIndex } from '../sceneReferences';

type Links = { scenes: ReturnType<typeof sceneIndex>; format: 'web' | 'ebook' | 'word' | 'preview' };

const formats = { png: 'png', jpeg: 'jpg', gif: 'gif', webp: 'webp', avif: 'avif' };

export interface Illustration {
  data: string;
  path: string;
}

async function readImage(source: string) {
  if (!source) throw new Error();
  if (source.startsWith('data:')) return source;
  const url = new URL(source, location.href);
  if (!['http:', 'https:', 'blob:'].includes(url.protocol)) throw new Error();
  const response = await fetch(url, { credentials: 'omit', signal: AbortSignal.timeout(20000) });
  if (!response.ok) throw new Error();
  const blob = await response.blob();
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

export class WebAssets {
  readonly images: Illustration[] = [];
  private ids = new Map<string, number>();

  async add(source: string, context: string) {
    const existing = this.ids.get(source);
    if (existing !== undefined) return existing;
    try {
      const data = await readImage(source);
      const match = /^data:image\/(png|jpeg|gif|webp|avif);base64,/i.exec(data);
      if (!match || data.length === match[0].length || /[^a-zA-Z0-9+/=]/.test(data.slice(match[0].length))) throw new Error();
      const id = this.images.length;
      const extension = formats[match[1].toLowerCase() as keyof typeof formats];
      this.images.push({ data, path: `images/img-${id + 1}.${extension}` });
      this.ids.set(source, id);
      return id;
    } catch {
      throw new Error(`No se pudo incluir una imagen de ${context}. Comprueba la URL o sube el archivo desde tu dispositivo.`);
    }
  }
}

// Rebuild rich text from the editor's supported elements. Never copy arbitrary
// attributes, CSS, executable markup or remote resources into the reader.
const tags = new Set('p h1 h2 h3 h4 h5 h6 strong b i em u s del blockquote ol ul li br hr pre code span mark'.split(' '));
function cleanText(html: string, addImage: (img: HTMLImageElement, src: string) => void, title?: string, links?: Links) {
  const input = document.createElement('template');
  input.innerHTML = html;
  const heading = input.content.firstElementChild;
  if (title && heading?.matches('h1,h2') && heading.textContent.trim().toLowerCase() === title.trim().toLowerCase()) {
    heading.remove();
  }
  const output = document.createElement('div');
  function copy(parent: Node, target: HTMLElement) {
    for (const node of parent.childNodes) {
      if (node.nodeType === Node.TEXT_NODE) {
        target.append(node.textContent);
        continue;
      }
      if (node.nodeType !== Node.ELEMENT_NODE) continue;
      const el = node as HTMLElement;
      const tag = el.localName;
      if (['script', 'style', 'svg', 'iframe', 'object', 'template', 'math'].includes(tag)) continue;
      if (links && tag === 'span' && el.hasAttribute('data-scene-ref')) {
        const id = el.getAttribute('data-scene-ref');
        const scene = links.scenes.get(id);
        if (!scene) {
          if (links.format !== 'preview') throw new Error('Referencia sin destino en «' + (title || 'escena sin título') + '». Revisa Validación.');
          target.append('[sin destino]');
          continue;
        }
        const anchor = document.createElement('a');
        anchor.textContent = String(scene.number);
        if (links.format === 'ebook') anchor.setAttribute('href', 'scene-' + (scene.index + 1) + '.xhtml');
        else if (links.format === 'web') {
          anchor.dataset.go = 'scene-' + scene.index;
          anchor.setAttribute('href', '#' + anchor.dataset.go);
        } else {
          anchor.dataset.sceneRef = id;
          anchor.setAttribute('href', '#scene-' + scene.index);
        }
        target.append(anchor);
        continue;
      }
      if (tag === 'img') {
        const image = document.createElement('img');
        addImage(image, el.getAttribute('src') || '');
        image.alt = el.getAttribute('alt') || '';
        target.append(image);
        continue;
      }
      const href = tag === 'a' ? el.getAttribute('href') : null;
      const link = href && /^(https?:\/\/|mailto:)/i.test(href);
      if (!tags.has(tag) && !link) {
        copy(el, target);
        continue;
      }
      const clean = document.createElement(tag);
      if (link) {
        clean.setAttribute('href', href);
        clean.setAttribute('rel', 'noopener noreferrer');
        clean.setAttribute('target', '_blank');
      }
      const align = el.style?.textAlign;
      if (['left', 'center', 'right', 'justify'].includes(align)) clean.style.textAlign = align;
      if (tag === 'ol' && /^\d+$/.test(el.getAttribute('start') || '')) clean.setAttribute('start', el.getAttribute('start'));
      copy(el, clean);
      target.append(clean);
    }
  }
  copy(input.content, output);
  return output;
}

export function previewText(html: string, title: string, scenes?: Links["scenes"]) {
  return cleanText(html, (image, src) => {
    if (/^data:image\/(png|jpeg|gif|webp|avif);base64,/i.test(src) || /^(https?:|blob:|\/)/i.test(src)) image.src = src;
  }, title, scenes && { scenes, format: 'preview' }).innerHTML;
}

export async function renderText(html: string, assets: WebAssets, context: string, title?: string, links?: Links) {
  const images: [HTMLImageElement, string][] = [];
  const output = cleanText(html, (image, src) => images.push([image, src]), title, links);
  for (const [image, src] of images) image.dataset.asset = String(await assets.add(src, context));
  return output.innerHTML;
}
