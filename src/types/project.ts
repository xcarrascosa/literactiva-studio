import type { PrintSettings } from '@/lib/print/settings';
import type { EbookTheme } from '@/lib/epub/theme';
import type { WebTheme } from '@/lib/web/theme';

export type Genre = 'Fantasía' | 'Ciencia Ficción' | 'Terror' | 'Aventura' | 'Misterio' | 'Infantil' | 'Otro';

export type PageCategory = 'normal' | 'ending' | 'death' | 'checkpoint';

// --- Core types ---

export interface Choice {
  id: string;
  text: string;
  fromSide?: Side;
  toSide?: Side;
  targetPageId: string | null;
  automaticLabel?: boolean;
}

export interface PageImage {
  alt?: string;
  url: string;
  position: 'before-title' | 'after-title' | 'end-of-text';
}

export interface BookPage {
  id: string;
  number: number;
  title: string;
  titleEdited?: boolean;
  pinned?: boolean;
  unnumbered?: boolean;
  hint?: { label: string; text: string };
  choiceIcon?: string;
  notes?: string;
  reviewed?: boolean;
  zone?: string;
  content: string;
  image: PageImage | null;
  position: { x: number; y: number };
  choices: Choice[];
  isEnding: boolean;
  category: PageCategory;
}

export interface CoverConfig {
  backgroundImage: string | null;
  showTextOverlay: boolean;
  titleText: string;
  subtitleText: string;
  authorText: string;
  textPosition: { x: number; y: number };
}

export type Side = 'top'|'bottom'|'left'|'right';
export type Edition = 'html'|'itch'|'epub'|'kdp'|'pdf'|'word';
export interface ProjectSettings {
  prefix?: string;
  covers?: Partial<Record<Edition, CoverConfig>>;
  gallery?: {name:string; url:string}[];
  webTheme?: WebTheme;
  ebookTheme?: EbookTheme;
  print?: PrintSettings;
  defaultFont: string;
  pageSize: string;
}

export interface ProjectMetadata {
  libraryCopy?: number;
  created: string;
  modified: string;
  version: string;
}

export interface Project {
  id: string;
  title: string;
  author: string;
  description: string;
  genre: Genre;
  cover: CoverConfig;
  credits: string;
  pages: BookPage[];
  settings: ProjectSettings;
  metadata: ProjectMetadata;
}

export function createDefaultPage(number: number, x: number, y: number): BookPage {
  return {
    id: crypto.randomUUID?.() || String(Date.now()),
    number,
    title: number === 1 ? 'Inicio' : `Escena ${number}`,
    content: '',
    image: null,
    position: { x, y },
    choices: [],
    isEnding: false,
    category: 'normal',
  };
}

export function createDefaultProject(title: string, author: string, description: string, genre: Genre): Project {
  const firstPage = createDefaultPage(1, 250, 50);
  return {
    id: crypto.randomUUID?.() || String(Date.now()),
    title,
    author,
    description,
    genre,
    cover: {
      backgroundImage: null,
      showTextOverlay: true,
      titleText: title,
      subtitleText: description,
      authorText: author,
      textPosition: { x: 50, y: 50 },
    },
    credits: '',
    pages: [firstPage],
    settings: { defaultFont: 'Lora', pageSize: 'A5' },
    metadata: {
      created: new Date().toISOString(),
      modified: new Date().toISOString(),
      version: '1.0',
    },
  };
}

export function libraryTitle(project: Project) {
  const name = project.title || 'Sin título';
  return project.metadata.libraryCopy ? name + ' · Copia ' + project.metadata.libraryCopy : name;
}
