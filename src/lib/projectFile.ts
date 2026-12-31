import { settings as printSettings } from './print/settings';
import { ebookTheme } from './epub/theme';
import { themeSchema } from './web/theme';
import { z } from 'zod';
import type { Project } from '@/types/project';
import { imageToBase64 } from './imageUtils';

const id = z.string().min(1);
const point = z.object({ x: z.number(), y: z.number() });
const imagePosition = z.enum(['before-title', 'after-title', 'end-of-text', 'top', 'center', 'bottom'])
  .transform(pos => pos === 'top' ? 'before-title' : pos === 'center' ? 'after-title' : pos === 'bottom' ? 'end-of-text' : pos);

const side = z.enum(['top','bottom','left','right']).optional();
const coverSchema = z.object({
  backgroundImage: z.string().nullable().default(null), showTextOverlay: z.boolean().default(true),
  titleText: z.string().default(''), subtitleText: z.string().default(''), authorText: z.string().default(''),
  textPosition: point.default({ x: 50, y: 50 }),
});
const schema = z.object({
  id, title: z.string(), author: z.string().default(''), description: z.string().default(''),
  genre: z.enum(['Fantasía', 'Ciencia Ficción', 'Terror', 'Aventura', 'Misterio', 'Infantil', 'Otro']).default('Otro'),
  credits: z.string().default(''),
  cover: coverSchema.prefault({}),
  settings: z.object({
    prefix: z.string().max(24).optional(),
    gallery: z.array(z.object({name:z.string(),url:id})).optional(),
    covers: z.partialRecord(z.enum(['html','itch','epub','kdp','pdf','word']),coverSchema).optional(),
    print: printSettings.optional(), ebookTheme: ebookTheme.optional(), webTheme: themeSchema.optional(), defaultFont: z.string(), pageSize: z.string() }).default({ defaultFont: 'Lora', pageSize: 'A5' }),
  metadata: z.object({ libraryCopy: z.number().int().positive().optional(), created: z.string(), modified: z.string(), version: z.string().default('1.0') })
    .prefault(() => ({ created: new Date().toISOString(), modified: new Date().toISOString() })),
  pages: z.array(z.object({
    id, number: z.number().int(), title: z.string(), titleEdited: z.boolean().optional(),
    unnumbered: z.boolean().optional(),
    hint: z.object({ label: z.string(), text: z.string() }).optional(),
    choiceIcon: z.string().regex(/^data:image\/(png|jpeg|gif|webp);base64,[A-Za-z0-9+/=]+$/i).optional(),
    pinned: z.boolean().optional(), notes: z.string().optional(), reviewed: z.boolean().optional(),
    zone: z.string().optional(), content: z.string(), position: point,
    image: z.object({ url: id, alt: z.string().optional(), position: imagePosition }).nullable().default(null),
    isEnding: z.boolean().default(false),
    category: z.enum(['normal', 'ending', 'death', 'checkpoint']).default('normal'),
    choices: z.array(z.object({ id, automaticLabel: z.boolean().optional(), fromSide:side, toSide:side, text: z.string(), targetPageId: id.nullable().default(null) })).default([]),
  })).refine(pages => new Set(pages.map(page => page.id)).size === pages.length),
});

export function parseProject(value: unknown): Project {
  return schema.parse(value) as Project;
}

export function readProjectFile(text: string): Project {
  const data = JSON.parse(text);
  if (data?.format === 'literactiva') {
    if (data.version !== 1) throw new Error('Versión incompatible');
    return parseProject(data.project);
  }
  return parseProject(data);
}

async function embedImages(html: string) {
  if (!/<img\b/i.test(html)) return html;
  const template = document.createElement('template');
  template.innerHTML = html;
  for (const image of template.content.querySelectorAll('img[src]')) {
    image.setAttribute('src', await imageToBase64(image.getAttribute('src')!));
  }
  return template.innerHTML;
}

export async function embeddedBook(project: Project): Promise<Project> {
  const cover = { ...project.cover };
  if (cover.backgroundImage) cover.backgroundImage = await imageToBase64(cover.backgroundImage);
  const settings = { ...project.settings };
  if (settings.covers) {
    settings.covers = {...settings.covers};
    for (const [key, c] of Object.entries(settings.covers)) {
      if (c.backgroundImage) settings.covers[key] = {...c, backgroundImage: await imageToBase64(c.backgroundImage)};
    }
  }
  if (settings.gallery) settings.gallery = await Promise.all(settings.gallery.map(async g => ({...g, url:await imageToBase64(g.url)})));
  const credits = await embedImages(project.credits);
  const pages = await Promise.all(project.pages.map(async page => ({
    ...page,
    content: await embedImages(page.content),
    image: page.image ? { ...page.image, url: await imageToBase64(page.image.url) } : null,
  })));
  return { ...project, settings, cover, pages, credits };
}
export async function makeProjectFile(project:Project){
  return JSON.stringify({format:'literactiva',version:1,project:await embeddedBook(project)});
}
