import { z } from 'zod';

const color = z.string().regex(/^#[0-9a-f]{6}$/i);
export const themeSchema = z.object({
  version: z.literal(1),
  name: z.string().trim().min(1).max(40),
  background: color,
  text: color,
  accent: color,
  font: z.enum(['serif', 'sans', 'mono']),
  width: z.number().int().min(480).max(850),
  radius: z.number().int().min(0).max(28),
  choices: z.enum(['outline', 'solid', 'lines']),
  ornament: z.enum(['star', 'leaf', 'diamond', 'none']),
}).strict();
export type WebTheme = z.infer<typeof themeSchema>;

export const themes: WebTheme[] = [
  { version: 1, name: 'Eclipse', background: '#121521', text: '#f5eddc', accent: '#e8b875',
    font: 'serif', width: 680, radius: 8, choices: 'outline', ornament: 'star' },
  { version: 1, name: 'Herbario', background: '#f8f5e9', text: '#27372c', accent: '#326149',
    font: 'serif', width: 640, radius: 2, choices: 'lines', ornament: 'leaf' },
  { version: 1, name: 'Órbita', background: '#091f25', text: '#e0f6f7', accent: '#6bead9',
    font: 'mono', width: 740, radius: 0, choices: 'outline', ornament: 'diamond' },
  { version: 1, name: 'Coral', background: '#fff5f1', text: '#351f31', accent: '#a43151',
    font: 'sans', width: 700, radius: 22, choices: 'solid', ornament: 'none' },
];

function luminance(hex: string) {
  const values = [1, 3, 5].map(i => {
    const channel = parseInt(hex.slice(i, i + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * values[0] + 0.7152 * values[1] + 0.0722 * values[2];
}

export function checkTheme(input: unknown) {
  const parsed = themeSchema.safeParse(input);
  if (!parsed.success) throw new Error('Plantilla no válida. Descarga una plantilla de ejemplo y conserva sus campos y tipos.');
  const theme = parsed.data;
  const bg = luminance(theme.background) + 0.05;
  for (const hex of [theme.text, theme.accent]) {
    const fg = luminance(hex) + 0.05;
    if (Math.max(bg / fg, fg / bg) < 4.5) {
      throw new Error('El texto y el acento deben contrastar más con el fondo (mínimo 4,5 a 1).');
    }
  }
  return theme;
}

export const fonts = {
  serif: 'Georgia, "Times New Roman", serif',
  sans: 'system-ui, sans-serif',
  mono: '"Courier New", monospace',
};

export function themeCSS(theme: WebTheme) {
  return `:root{--bg:${theme.background};--ink:${theme.text};--accent:${theme.accent};
    --face:${fonts[theme.font]};--measure:${theme.width}px;--radius:${theme.radius}px}`;
}
