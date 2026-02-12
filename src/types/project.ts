export type Genre = 'Fantasía' | 'Ciencia Ficción' | 'Terror' | 'Aventura' | 'Misterio' | 'Infantil' | 'Otro';

export type PageCategory = 'normal' | 'ending' | 'death' | 'checkpoint';

export interface Choice {
  id: string;
  text: string;
  targetPageId: string | null;
}

export interface PageImage {
  url: string;
  position: 'top' | 'center' | 'bottom';
}

export interface BookPage {
  id: string;
  number: number;
  title: string;
  content: string;
  image: PageImage | null;
  position: { x: number; y: number };
  choices: Choice[];
  isEnding: boolean;
  category: PageCategory;
}

export interface CoverConfig {
  backgroundImage: string | null;
  titleText: string;
  subtitleText: string;
  authorText: string;
}

export interface ProjectSettings {
  defaultFont: string;
  pageSize: string;
}

export interface ProjectMetadata {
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
  pages: BookPage[];
  settings: ProjectSettings;
  metadata: ProjectMetadata;
}

export function createDefaultPage(number: number, x: number, y: number): BookPage {
  return {
    id: crypto.randomUUID?.() || String(Date.now()),
    number,
    title: number === 1 ? 'Inicio' : `Página ${number}`,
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
      titleText: title,
      subtitleText: description,
      authorText: author,
    },
    pages: [firstPage],
    settings: { defaultFont: 'Lora', pageSize: 'A5' },
    metadata: {
      created: new Date().toISOString(),
      modified: new Date().toISOString(),
      version: '1.0',
    },
  };
}
