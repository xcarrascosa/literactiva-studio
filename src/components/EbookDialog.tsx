import {edition} from '@/lib/edition';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Download, Upload } from 'lucide-react';
import { saveAs } from 'file-saver';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { useProjectStore } from '@/stores/ProjectProvider';
import { chapters, prepareManuscript, type Manuscript } from '@/lib/epub/content';
import { ebookTheme, editions, stylesheet, type EbookTheme, type Profile } from '@/lib/epub/theme';
import { exportToEPub } from '@/lib/exportEPub';

const fields = [
  ['heading', 'Tipografía de títulos', { serif: 'Serif', 'sans-serif': 'Sin serifas' }],
  ['align', 'Alineación de títulos', { left: 'Izquierda', center: 'Centrada' }],
  ['paragraph', 'Párrafos', { indent: 'Sangría', space: 'Con espacio' }],
  ['choices', 'Decisiones', { rules: 'Separadores', plain: 'Lista sencilla', frame: 'Recuadros' }],
  ['ornament', 'Adorno', { stars: 'Asteriscos', line: 'Filete', none: 'Ninguno' }],
  ['index', 'Índice', { numbers: 'Solo escenas', titles: 'Con títulos' }],
] as const;
const select = 'block w-full min-w-0 rounded-md border bg-background p-2 text-sm';

function Preview({ book, theme, profile }: { book: Manuscript; theme: EbookTheme; profile: Profile }) {
  const [chapter, setChapter] = useState('scene-1');
  const [large, setLarge] = useState(false);
  const items = useMemo(() => chapters(book, theme, profile).spine, [book, theme, profile]);
  const content = chapter === 'cover' ? '<p class="cover"><img src="images/cover.jpg" alt="Cubierta" /></p>'
    : items.find(item => item.id === chapter)?.body || '';
  const html = useMemo(() => {
    const body = content.replace(/src="images\/(cover\.jpg|img-(\d+)\.\w+)"/g, (_, file, n) =>
      'src="' + (file === 'cover.jpg' ? book.cover.data : book.images[Number(n) - 1].data) + '"');
    return `<!DOCTYPE html><html lang="es"><meta charset="utf-8"><style>
    ${stylesheet(theme, profile)}
    html{background:#fffcf6;color:#242321;font:${large ? 22 : 17}px Georgia,serif;padding:5% 7%;overflow-wrap:anywhere}
    a{color:inherit}.cover img{max-height:88vh;object-fit:contain}
    </style><body>${body}</body></html>`;
  }, [book, content, theme, profile, large]);

  return <div className="flex min-w-0 flex-col gap-2">
    <div className="flex items-center gap-2">
      <select aria-label="Página de muestra" className={select} value={chapter} onChange={e => setChapter(e.target.value)}>
        <option value="cover">Cubierta</option>
        {items.filter(item => item.id !== 'cover').map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
      </select>
      <Button variant="outline" aria-pressed={large} onClick={() => setLarge(!large)} aria-label="Alternar tamaño de letra">{large ? 'A−' : 'A+'}</Button>
    </div>
    <iframe title="Vista previa del eBook" sandbox="allow-same-origin" srcDoc={html}
      className="min-h-[400px] w-full flex-1 rounded-md border bg-background"
      onLoad={event => {
        const doc = event.currentTarget.contentDocument;
        if (!doc) return;
        doc.onclick = click => {
          const link = (click.target as HTMLElement).closest('a');
          if (!link) return;
          click.preventDefault();
          const target = link.getAttribute('href')?.replace(/\.xhtml$/, '');
          if (items.some(c => c.id === target)) setChapter(target);
        };
      }} />
    <p className="text-xs text-muted-foreground">Prueba las decisiones. La paginación y la tipografía dependen del lector.</p>
  </div>;
}

export default function EbookDialog({ kindle, close }: { kindle: boolean; close: () => void }) {
  const { currentProject: project, updateCurrent } = useProjectStore();
  const [profile, setProfile] = useState<Profile>(kindle ? 'kdp' : 'epub3');
  const [theme, setTheme] = useState(project.settings.ebookTheme ?? editions[0]);
  const [book, setBook] = useState<Manuscript>();
  const [failure, setFailure] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const base = project.title.trim().replace(/[^\p{L}\p{N}_-]+/gu, '_').replace(/^_+|_+$/g, '') || 'librojuego';
  const valid = ebookTheme.safeParse(theme).success;
  const unfinished = project.pages.filter(page => !page.isEnding && !page.choices.length);

  useEffect(() => {
    let cancelled = false;
    prepareManuscript(edition(project,kindle?'kdp':'epub')).then(result => {
      if (!cancelled) setBook(result);
    }).catch(e => {
      if (!cancelled) setFailure(e instanceof DOMException ? 'No se pudo leer una imagen. Comprueba los archivos.' : e.message);
    });
    return () => { cancelled = true; };
  }, [project, kindle]);

  function choose(value: EbookTheme) {
    setTheme(value);
    setError('');
  }
  async function load(input: HTMLInputElement) {
    const selected = input.files?.[0];
    input.value = '';
    if (!selected) return;
    try {
      if (selected.size > 16384) throw new Error();
      choose(ebookTheme.parse(JSON.parse(await selected.text())));
    } catch { setError('Elige una plantilla JSON para eBooks de hasta 16 KB. Las plantillas web usan otros campos.'); }
  }

  function apply() {
    if (JSON.stringify(project.settings.ebookTheme) !== JSON.stringify(theme)) {
      updateCurrent(p => ({ ...p, settings: { ...p.settings, ebookTheme: theme } }));
    }
    close();
  }
  async function generate() {
    if (!book) return;
    setBusy(true);
    try {
      const result = await exportToEPub(book, theme, profile);
      saveAs(result, base + '-' + profile + '.epub');
      apply();
    } catch {
      setError('No se pudo empaquetar el libro. Comprueba los recursos y vuelve a intentarlo.');
      setBusy(false);
    }
  }

  return <Dialog open onOpenChange={open => { if (!open && !busy) close(); }}>
    <DialogContent className="flex max-h-[95dvh] w-[96vw] max-w-[1050px] flex-col overflow-y-auto p-5">
      <div className="pr-6">
        <DialogTitle>{kindle ? 'Amazon KDP · Kindle' : 'EPUB para lectores electrónicos'}</DialogTitle>
        <DialogDescription className="mt-1">
          {kindle ? 'EPUB 3 ajustable. Kindle controla el interlineado del texto. Revisa el archivo en Kindle Previewer antes de publicar.'
            : 'Para Kobo y otros lectores usa EPUB 3. Selecciona EPUB 2 para dispositivos antiguos como Sony Reader.'}
        </DialogDescription>
      </div>
      <div className="grid gap-5 md:min-h-0 md:flex-1 md:grid-cols-[350px_minmax(0,1fr)]">
        <fieldset disabled={busy} className="min-w-0 space-y-3 text-sm md:max-h-[65dvh] md:overflow-y-auto md:pr-3">
          {!kindle && <select aria-label="Versión EPUB" className={select} value={profile} onChange={e => setProfile(e.target.value as Profile)}>
            <option value="epub3">EPUB 3 · Lectores actuales</option>
            <option value="epub2">EPUB 2 · Lectores antiguos</option>
          </select>}
          <div className="grid grid-cols-2 gap-2">
            {editions.map(option => <button key={option.name} onClick={() => choose(option)}
              aria-pressed={JSON.stringify(theme) === JSON.stringify(option)}
              className="rounded-md border bg-[#fbf8f2] px-3 py-2 text-[#252324] aria-pressed:ring-2 aria-pressed:ring-inset aria-pressed:ring-primary"
              style={{ textAlign: option.align, fontFamily: option.heading }}>
              <span className="block leading-tight" aria-hidden="true" style={{ fontSize: option.titleSize + 'em' }}>Aa</span>
              {option.name}
            </button>)}
          </div>
          <div className="flex justify-between gap-1">
            <Button size="sm" variant="outline" onClick={() => file.current.click()}><Upload className="mr-1 h-3 w-3"/>Importar plantilla</Button>
            <input ref={file} type="file" accept=".json" hidden onChange={event => load(event.target)} />
            <Button size="sm" variant="outline" disabled={!valid} onClick={() => saveAs(new Blob([JSON.stringify(theme, null, 2)], { type: 'application/json' }), 'plantilla-epub.json')}>
              <Download className="mr-1 h-3 w-3"/>JSON
            </Button>
          </div>
          <details className="space-y-3 rounded-md border p-3">
            <summary className="cursor-pointer">Personalizar · {theme.name}</summary>
            <label className="block">Nombre de plantilla
              <Input value={theme.name} maxLength={40} onChange={e => choose({ ...theme, name: e.target.value })} />
            </label>
            <div className="grid grid-cols-2 gap-2">
              {fields.map(([key, title, options]) => <label key={key} className="min-w-0 text-xs">{title}
                <select aria-label={title} className={select} value={theme[key]} onChange={e => choose({ ...theme, [key]: e.target.value })}>
                  {Object.entries(options).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
                </select>
              </label>)}
            </div>
            <label className="block">Título · {theme.titleSize} em
              <input type="range" className="block w-full" min="1.2" max="2.4" step="0.05" value={theme.titleSize}
                onChange={e => choose({ ...theme, titleSize: e.target.valueAsNumber })} />
            </label>
            {!kindle && <label className="block">Interlineado · {theme.spacing}
              <input type="range" className="block w-full" min="1.2" max="1.8" step="0.05" value={theme.spacing}
                onChange={e => choose({ ...theme, spacing: e.target.valueAsNumber })} />
            </label>}
          </details>
          <p className="text-xs text-muted-foreground">{theme.index === 'numbers' ? 'El índice oculta los títulos para no revelar la trama.' : 'El índice incluye los títulos de las escenas.'} El diseño se guarda al aplicar o exportar.</p>
          {kindle && book && <div className="space-y-2 border-t pt-3 text-xs">
            <p>Cubierta · {book.cover.width} × {book.cover.height} px</p>
            {(book.cover.width < 1600 || book.cover.height < 2560) && <p>Resolución inferior a los 1600 × 2560 px recomendados por Amazon. Usa un original de mayor resolución.</p>}
            {book.cover.data.length > 5000000 * 4 / 3 && <p>La cubierta supera los 5 MB recomendados. Reduce su peso antes de subirla.</p>}
            <p>Comprueba que figuren título y autor. Sube la cubierta también en el apartado de portada de KDP.</p>
            <Button asChild size="sm" variant="outline"><a download={base + '-cubierta.jpg'} href={book.cover.data}>Descargar cubierta JPG</a></Button>
          </div>}
        </fieldset>
        {book ? <Preview book={book} theme={theme} profile={profile} /> :
          <p role="status" className="grid min-h-44 place-items-center rounded-lg bg-muted p-6">{failure || 'Preparando el libro…'}</p>}
      </div>
      {!!unfinished.length && <p className="text-sm">Escenas sin decisiones ni final: {unfinished.slice(0, 6).map(p => '#' + p.number).join(', ')}. Revísalas antes de publicar.</p>}
      {(error || !valid) && <p role="alert" className="text-sm text-destructive">{error || 'Escribe un nombre para la plantilla.'}</p>}
      <div className="flex flex-wrap justify-end gap-2 border-t pt-3">
        <Button variant="outline" disabled={!valid || busy} onClick={apply}>Aplicar diseño</Button>
        <Button disabled={!book || !valid || busy} onClick={generate}>{busy ? 'Generando…' : kindle ? 'Descargar EPUB para KDP' : 'Descargar EPUB'}</Button>
      </div>
    </DialogContent>
  </Dialog>;
}
