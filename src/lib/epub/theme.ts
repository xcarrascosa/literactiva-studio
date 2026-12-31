import { z } from 'zod';

export type Profile = 'epub3' | 'epub2' | 'kdp';

export const ebookTheme = z.object({
  version: z.literal(1),
  name: z.string().trim().min(1).max(40),
  heading: z.enum(['serif', 'sans-serif']),
  align: z.enum(['left', 'center']),
  paragraph: z.enum(['indent', 'space']),
  choices: z.enum(['rules', 'plain', 'frame']),
  ornament: z.enum(['stars', 'line', 'none']),
  titleSize: z.number().min(1.2).max(2.4),
  spacing: z.number().min(1.2).max(1.8),
  index: z.enum(['numbers', 'titles']),
}).strict();
export type EbookTheme = z.infer<typeof ebookTheme>;

export const editions: EbookTheme[] = [
  { version: 1, name: 'Clásica', heading: 'serif', align: 'center', paragraph: 'indent',
    choices: 'rules', ornament: 'stars', titleSize: 1.9, spacing: 1.45, index: 'numbers' },
  { version: 1, name: 'Contemporánea', heading: 'sans-serif', align: 'left', paragraph: 'space',
    choices: 'frame', ornament: 'none', titleSize: 1.65, spacing: 1.5, index: 'numbers' },
  { version: 1, name: 'Bolsillo', heading: 'serif', align: 'left', paragraph: 'indent',
    choices: 'plain', ornament: 'line', titleSize: 1.4, spacing: 1.3, index: 'numbers' },
  { version: 1, name: 'Horizonte', heading: 'sans-serif', align: 'center', paragraph: 'space',
    choices: 'rules', ornament: 'line', titleSize: 2, spacing: 1.65, index: 'titles' },
];

export function stylesheet(t: EbookTheme, profile: Profile) {
  const links = {
    rules: 'border-top: thin solid; padding: 0.7em 0; margin: 0;',
    plain: 'margin: 0.7em 0;',
    frame: 'border: thin solid; padding: 0.7em; margin: 0.8em 0;',
  };
  return `body { margin: 0; padding: 0; }
h1, h2, h3, .label, .author { font-family: ${t.heading}; text-align: ${t.align}; page-break-after: avoid; }
h1 { margin: 0.22em 0 0.85em; font-size: ${t.titleSize}em; font-weight: ${t.heading === 'serif' ? 'normal' : 'bold'}; }
h2 { font-size: 1.28em; }
h3 { font-size: 1.12em; }
p { orphans: 2; widows: 2; }
img { max-width: 100%; height: auto; }
.cover { margin: 0; text-align: center; }
.cover img { width: 100%; }
.picture { margin: 1em auto; text-align: center; page-break-inside: avoid; }
.title { margin-top: 15%; }
.author { font-size: 1.15em; font-style: italic; }
.label { text-indent: 0; font-size: 0.82em; margin: 1.75em 0 0.6em; letter-spacing: 0.12em; text-transform: uppercase; }
.story { ${profile === 'kdp' ? '' : 'line-height: ' + t.spacing + ';'} }
.story p { margin: 0 0 ${t.paragraph === 'indent' ? '0' : '0.72em'}; text-indent: 0; }
${t.paragraph === 'indent' ? '.story p + p { text-indent: 1.35em; }' : ''}
.story blockquote { margin: 1em; font-style: italic; }
.story pre { white-space: pre-wrap; }
.divider { margin: 1.5em auto 1em; text-align: center; text-indent: 0; page-break-after: avoid; }
.rule { width: 25%; border-top: thin solid; }
a { text-decoration: underline; }
.actions { margin: 1.4em 0 1em; }
.action { text-indent: 0; text-align: left; page-break-inside: avoid; ${links[t.choices]} }
.action a { display: block; }
.choice-icon { width: 2em; vertical-align: middle; margin-right: .4em; }
.story img { display: block; margin: 1em auto; page-break-inside: avoid; }
.ordinal { font-family: ${t.heading}; font-weight: bold; margin-right: 0.5em; }
.center { text-align: center; text-indent: 0; }
.finish { text-align: center; font-style: italic; font-size: 1.3em; page-break-after: avoid; }
.contents { padding: 0; margin: 0; list-style-type: none; }
.contents li { margin: 0.65em 0; page-break-inside: avoid; }
.strike { text-decoration: line-through; }
.underline { text-decoration: underline; }`;
}
