export type Genre = 'Fantasía' | 'Ciencia Ficción' | 'Terror' | 'Aventura' | 'Misterio' | 'Infantil' | 'Otro';

export type PageCategory = 'normal' | 'ending' | 'death' | 'checkpoint';

export type ItemCategory = 'object' | 'weapon' | 'consumable' | 'key';

export type VariableType = 'number' | 'boolean' | 'text';

// --- Items & Variables ---

export interface GameItem {
  id: string;
  name: string;
  description: string;
  icon: string; // emoji or image url
  category: ItemCategory;
}

export interface GameVariable {
  id: string;
  name: string;
  key: string; // camelCase identifier
  type: VariableType;
  defaultValue: string | number | boolean;
}

// --- Conditions & Effects on Choices ---

export type ConditionOperator = '==' | '!=' | '>' | '<' | '>=' | '<=';

export interface ItemCondition {
  type: 'hasItem';
  itemId: string;
}

export interface VariableCondition {
  type: 'variable';
  variableId: string;
  operator: ConditionOperator;
  value: string | number | boolean;
}

export type ChoiceCondition = ItemCondition | VariableCondition;

export interface GiveItemEffect {
  type: 'giveItem';
  itemId: string;
}

export interface RemoveItemEffect {
  type: 'removeItem';
  itemId: string;
}

export interface ModifyVariableEffect {
  type: 'modifyVariable';
  variableId: string;
  operation: 'set' | 'add' | 'subtract';
  value: string | number | boolean;
}

export type ChoiceEffect = GiveItemEffect | RemoveItemEffect | ModifyVariableEffect;

// --- Core types ---

export interface Choice {
  id: string;
  text: string;
  targetPageId: string | null;
  conditions: ChoiceCondition[];
  effects: ChoiceEffect[];
}

export interface PageImage {
  url: string;
  position: 'before-title' | 'after-title' | 'end-of-text';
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
  showTextOverlay: boolean;
  titleText: string;
  subtitleText: string;
  authorText: string;
  textPosition: { x: number; y: number }; // percentage 0-100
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
  credits: string; // HTML content for credits page
  pages: BookPage[];
  items: GameItem[];
  variables: GameVariable[];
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
    items: [],
    variables: [],
    settings: { defaultFont: 'Lora', pageSize: 'A5' },
    metadata: {
      created: new Date().toISOString(),
      modified: new Date().toISOString(),
      version: '1.0',
    },
  };
}
