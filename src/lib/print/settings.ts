import { z } from 'zod';

export const mm = 72 / 25.4;
export const formats = {
  pocket: [127, 203.2, 'Bolsillo · 5 × 8″'],
  novel: [139.7, 215.9, 'Novela · 5,5 × 8,5″'],
  trade: [152.4, 228.6, 'Estándar · 6 × 9″'],
  large: [177.8, 254, 'Ilustrado · 7 × 10″'],
  a5: [148, 210, 'A5 · 148 × 210 mm'],
  custom: [0, 0, 'Medidas de la imprenta'],
} as const;

export const printTheme = z.object({
  version: z.literal(1),
  name: z.string().trim().min(1).max(38),
  style: z.enum(['classic', 'modern', 'compact']),
  size: z.number().min(9).max(14),
  leading: z.number().min(1.3).max(1.7),
  indent: z.boolean(),
  justify: z.boolean(),
  headers: z.boolean(),
  initial: z.boolean(),
  index: z.enum(['numbers', 'titles', 'none']),
}).strict();
export type PrintTheme = z.infer<typeof printTheme>;

export const editions: PrintTheme[] = [
  { version: 1, name: 'Biblioteca', style: 'classic', size: 11, leading: 1.45, indent: true, justify: true,
    headers: true, initial: true, index: 'numbers' },
  { version: 1, name: 'Atlas', style: 'modern', size: 11, leading: 1.5, indent: false, justify: false,
    headers: true, initial: false, index: 'titles' },
  { version: 1, name: 'Bolsillo', style: 'compact', size: 10, leading: 1.35, indent: true, justify: true,
    headers: false, initial: false, index: 'numbers' },
];

export const settings = z.object({
  mode: z.enum(['kdp', 'press', 'digital']),
  format: z.enum(['pocket', 'novel', 'trade', 'large', 'a5', 'custom']),
  width: z.number().min(110).max(320),
  height: z.number().min(170).max(450),
  paper: z.enum(['white', 'cream', 'standard', 'premium']),
  ink: z.enum(['gray', 'rgb', 'cmyk']),
  binding: z.number().min(0).max(35),
  bleed: z.number().min(0).max(8),
  spine: z.number().min(0).max(80),
  journal: z.boolean(),
  theme: printTheme,
}).strict();
export type PrintSettings = z.infer<typeof settings>;
export const defaults: PrintSettings = {
  mode: 'kdp', format: 'trade', paper: 'white', width: 148, height: 210, binding: 0,
  ink: 'gray', bleed: 0, spine: 0, journal: false, theme: editions[0],
};

export function trim(s: PrintSettings) {
  const [w, h] = formats[s.format];
  return { width: (w || s.width) * mm, height: (h || s.height) * mm };
}

export function printInk(s: PrintSettings) {
  if (s.mode === 'digital') return 'rgb';
  if (s.mode === 'kdp') return ['cream', 'white'].includes(s.paper) ? 'gray' : 'rgb';
  return s.ink;
}

// KDP paperback specifications, inches converted to PostScript points.
export function kdpLimits(paper: PrintSettings['paper'], pages: number) {
  const minimum = paper === 'standard' ? 72 : 24;
  const maximum = paper === 'standard' ? 600 : paper === 'cream' ? 776 : 828;
  const caliper = { white: 0.002252, cream: 0.0025, standard: 0.002252, premium: 0.002347 }[paper];
  const gutter = pages <= 150 ? 27 : pages <= 300 ? 36 : pages <= 500 ? 45 : pages <= 700 ? 54 : 63;
  return { minimum, maximum, spine: pages * 72 * caliper, gutter };
}

export function margins(s: PrintSettings, count: number) {
  const { width } = trim(s);
  const outer = Math.min(53, Math.max(38, width * 0.115));
  const inner = s.mode === 'digital' ? outer : Math.max(outer + 8, kdpLimits(s.paper, count).gutter + 6,
    s.mode === 'press' ? s.binding * mm : 0);
  return { outer, inner, measure: width - outer - inner };
}
