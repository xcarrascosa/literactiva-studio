import {edition} from '@/lib/edition';
import { useEffect, useRef, useState } from 'react';
import { saveAs } from 'file-saver';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from './ui/dialog';
import { Button } from './ui/button';
import { PrintPreview } from './PrintPreview';
import { useProjectStore } from '@/stores/ProjectProvider';
import { prepareManuscript, type Manuscript } from '@/lib/epub/content';
import { exportToPDF } from '@/lib/exportPDF';
import { defaults, editions, formats, kdpLimits, mm, printTheme, settings, type PrintSettings } from '@/lib/print/settings';

type Result = Awaited<ReturnType<typeof exportToPDF>>;
const field = 'mt-1 w-full min-w-0 rounded-md border bg-background p-2 text-sm';
const covers = ['Cubierta completa'];
const modes = { kdp: 'Amazon KDP', press: 'Imprenta', digital: 'Digital' };
const length = (points: number) => (points / mm).toFixed(2).replace('.', ',');

export default function PrintDialog({ close }: { close: () => void }) {
  const { currentProject: project, updateCurrent } = useProjectStore();
  const [s, set] = useState(project.settings.print ?? defaults);
  const [book, setBook] = useState<Manuscript>();
  const [result, setResult] = useState<Result>();
  const [error, setError] = useState('');
  const [themeError, setThemeError] = useState('');
  const [position, setPosition] = useState(0);
  const [jacket, setJacket] = useState(false);
  const [icc, setIcc] = useState<File>();
  const file = useRef<HTMLInputElement>(null);
  const kdp = s.mode === 'kdp', press = s.mode === 'press', digital = s.mode === 'digital';
  const theme = s.theme;
  const pages = result?.labels.length ?? 0;
  const limits = kdpLimits(s.paper, pages);
  const proof = kdp && (pages < limits.minimum || pages > limits.maximum);
  const showCover = jacket && !!result?.cover;
  const valid = settings.safeParse(s).success;
  const setOptions = (options: Partial<PrintSettings>) => {
    setResult(undefined);
    const next = { ...s, ...options };
    // A half-entered measurement must not invalidate a different edition.
    const parsed = settings.safeParse(next);
    if (!parsed.success) {
      for (const { path: [field] } of parsed.error.issues) {
        if ((field === 'width' || field === 'height') && next.format !== 'custom') next[field] = defaults[field];
        if ((field === 'bleed' || field === 'binding' || field === 'spine') && next.mode !== 'press') next[field] = defaults[field];
      }
    }
    set(next);
  };
  const edit = (values: Partial<typeof theme>) => {
    setThemeError('');
    setOptions({ theme: { ...theme, ...values } });
  };
  useEffect(() => {
    let stale = false;
    prepareManuscript(edition(project,'pdf')).then(value => { if (!stale) setBook(value); })
      .catch(e => { if (!stale) setError(e.message); });
    return () => { stale = true; };
  }, [project]);
  useEffect(() => {
    if (!book) return;
    setError('');
    if (!valid) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const output = await exportToPDF(book, s, icc, controller.signal);
        if (!controller.signal.aborted) setResult(output);
      } catch (e) {
        if (!controller.signal.aborted) setError((e as Error).message);
      }
    }, 350);
    return () => { controller.abort(); clearTimeout(timer); };
  }, [s, book, valid, icc]);

  function remember() {
    if (JSON.stringify(project.settings.print) !== JSON.stringify(s)) {
      updateCurrent(p => ({ ...p, settings: { ...p.settings, print: s } }));
    }
    close();
  }
  async function load(input: HTMLInputElement) {
    const chosen = input.files?.[0];
    input.value = '';
    if (!chosen) return;
    try {
      if (chosen.size > 16384) throw new Error();
      edit(printTheme.parse(JSON.parse(await chosen.text())));
    } catch { setThemeError('Usa una plantilla JSON para PDF de hasta 16 KB.'); }
  }
  function download(cover: boolean) {
    const data = cover ? result.cover : result.interior;
    const title = project.title.replace(/[^\p{L}\p{N}-]+/gu, '_').replace(/^_+|_+$/g, '');
    const part = cover ? 'cubierta' : digital ? 'lectura' : 'interior';
    saveAs(new Blob([data.slice()], { type: 'application/pdf' }),
      [title || 'librojuego', s.mode, part, ...(proof || (cover && result.warnings.some(w => w.startsWith('Cubierta'))) ? ['prueba'] : [])].join('-') + '.pdf');
  }
  const numeric = (key: 'width' | 'height' | 'binding' | 'bleed' | 'spine', label: string, min: number, max: number) =>
    <label className="min-w-0 text-xs">{label}
      <input type="number" min={min} max={max} step="0.1" className={field} value={Number.isNaN(s[key]) ? '' : s[key]}
        onChange={e => setOptions({ [key]: e.target.valueAsNumber })} />
    </label>;

  return <Dialog open onOpenChange={open => { if (!open) close(); }}>
    <DialogContent className="flex max-h-[96dvh] w-[96vw] max-w-[1160px] flex-col overflow-y-auto p-5">
      <div><DialogTitle>Maquetar y exportar PDF</DialogTitle>
        <DialogDescription>Elige dónde publicar. Revisa las páginas y guarda los ajustes con el libro.</DialogDescription>
      </div>
      <div className="grid gap-5 md:min-h-0 md:flex-1 md:grid-cols-[350px_minmax(0,1fr)]">
        <div className="min-w-0 space-y-4 text-sm md:h-[68dvh] md:overflow-y-auto md:pr-3">
          <div className="flex rounded-lg bg-muted p-1">
            {(Object.keys(modes) as PrintSettings['mode'][]).map(mode => <Button key={mode} size="sm" className="flex-1"
              variant={mode === s.mode ? 'default' : 'ghost'} aria-pressed={mode === s.mode}
              onClick={() => { setJacket(false); setOptions({ mode, format: mode !== 'press' && ['custom','a5'].includes(s.format) ? 'trade' : s.format }); }}>
              {modes[mode]}</Button>)}
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">{kdp
            ? 'Tapa blanda. Selecciona «Sin sangrado» en KDP para el interior. La cubierta incluye lomo y sangrado.'
            : digital ? 'Archivo único con portada, decisiones e índice enlazados, para leer en pantalla.'
            : 'Páginas individuales sin marcas. Confirma el perfil, el sangrado y el lomo con tu imprenta. Si exige PDF/X, requiere conversión y validación externas.'}</p>
          <label className="block">Tamaño de página
            <select className={field} value={s.format} onChange={e => setOptions({ format: e.target.value as PrintSettings['format'] })}>
              {Object.entries(formats).filter(([id]) => press || !['a5','custom'].includes(id)).map(([id, row]) => <option key={id} value={id}>{row[2]}</option>)}
            </select>
          </label>
          {s.format === 'custom' && <div className="grid grid-cols-2 gap-3">
            {numeric('width','Ancho (mm)',110,320)}{numeric('height','Alto (mm)',170,450)}
          </div>}
          {kdp && <label className="block">Tinta y papel
            <select className={field} value={s.paper} onChange={e => setOptions({ paper: e.target.value as PrintSettings['paper'] })}>
              <option value="white">Tinta negra · Blanco</option><option value="cream">Tinta negra · Crema</option>
              <option value="standard">Color estándar · Blanco</option><option value="premium">Color prémium · Blanco</option>
            </select>
          </label>}
          {press && <>
            <label className="block">Color de impresión
              <select className={field} value={s.ink} onChange={e => setOptions({ ink: e.target.value as PrintSettings['ink'] })}>
                <option value="gray">Escala de grises</option><option value="cmyk">CMYK con perfil de imprenta</option><option value="rgb">RGB para conversión en imprenta</option>
              </select>
            </label>
            {s.ink === 'cmyk' && <label className="block text-xs">Perfil de salida ICC · Solo para esta sesión
              <input className={field} type="file" accept=".icc,.icm" onChange={e => { setResult(undefined); setIcc(e.target.files?.[0]); }} />
            </label>}
            <div className="grid grid-cols-3 gap-2">
              {numeric('bleed','Sangre (mm)',0,8)}{numeric('binding','Interior (mm)',0,35)}{numeric('spine','Lomo (mm)',0,80)}
            </div>
            <p className="text-xs text-muted-foreground">Sangre por lado. Las ilustraciones quedan dentro de los márgenes. Interior fija el margen mínimo junto al lomo. Con 0 se calcula automáticamente. Indica el lomo para generar la cubierta.</p>
          </>}
          <div className="space-y-2"><p className="font-medium">Diseño editorial</p>
            <div className="grid grid-cols-3 gap-2">
              {editions.map(option => <button key={option.name} onClick={() => edit(option)}
                aria-pressed={theme.style === option.style}
                className="rounded-md border bg-[#fbf8ef] px-1 py-3 text-xs text-[#222] aria-pressed:ring-2 aria-pressed:ring-inset aria-pressed:ring-primary">
                <span aria-hidden="true" className="mb-1 block" style={{ font: option.style === 'modern' ? 'bold 22px system-ui' : option.style === 'classic' ? 'italic 25px Georgia' : '19px Georgia' }}>Aa</span>
                {option.name}</button>)}
            </div>
          </div>
          <details className="space-y-3 rounded-lg border p-3">
            <summary className="cursor-pointer">Personalizar · {theme.name}</summary>
            <label className="block">Nombre de plantilla<input className={field} maxLength={38} value={theme.name} onChange={e => edit({ name: e.target.value })} /></label>
            <label className="block">Letra · {theme.size} pt<input type="range" min="9" max="14" step="0.5" className="block w-full" value={theme.size} onChange={e => edit({ size: e.target.valueAsNumber })} /></label>
            <label className="block">Interlineado · {theme.leading}<input type="range" min="1.3" max="1.7" step="0.05" className="block w-full" value={theme.leading} onChange={e => edit({ leading: e.target.valueAsNumber })} /></label>
            {(['headers','initial','justify','indent'] as const).map((key,i) => <label key={key} className="flex gap-2">
              <input type="checkbox" checked={theme[key]} onChange={e => edit({ [key]: e.target.checked })} />
              {['Cabeceras en continuaciones','Letra capitular','Justificar y dividir palabras en español','Sangría de párrafo'][i]}
            </label>)}
            <select aria-label="Índice" className={field} value={theme.index} onChange={e => edit({ index: e.target.value as typeof theme.index })}>
              <option value="numbers">Índice sin revelar títulos</option><option value="titles">Índice con títulos</option><option value="none">Sin índice</option>
            </select>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => file.current.click()}>Importar plantilla</Button>
              <input ref={file} type="file" hidden accept=".json" onChange={e => load(e.target)} />
              <Button variant="outline" size="sm" disabled={!valid} onClick={() => saveAs(new Blob([JSON.stringify(theme, null, 2)], { type: 'application/json' }), 'plantilla-pdf.json')}>Guardar JSON</Button>
            </div>
            {themeError && <p role="alert">{themeError}</p>}
          </details>
          <label className="flex gap-2"><input type="checkbox" checked={s.journal} onChange={e => setOptions({ journal: e.target.checked })} />Diario de ruta tras cada escena</label>
          <p className="text-xs text-muted-foreground">Añade una ficha para que el lector anote pistas, inventario y decisiones.</p>
        </div>
        <div className="flex min-h-0 min-w-0 flex-col gap-2">
          {result ? <>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {result.cover && <><Button size="sm" variant={!showCover ? 'secondary' : 'ghost'} onClick={() => setJacket(false)}>Interior</Button>
                <Button size="sm" variant={showCover ? 'secondary' : 'ghost'} onClick={() => setJacket(true)}>Cubierta</Button></>}
              <span>{pages} páginas · {length(result.width)} × {length(result.height)} mm</span>
              {!digital && <span>Margen interior {length(result.inner)} mm{result.cover && ' · Lomo ' + length(result.spine) + ' mm'}</span>}
            </div>
            <PrintPreview key={showCover ? 'cover' : 'book'} bytes={showCover ? result.cover : result.interior} labels={showCover ? covers : result.labels} position={showCover ? 0 : position} setPosition={setPosition}/>
            {result.warnings.length > 0 && <div role="status" className="max-h-24 space-y-1 overflow-y-auto rounded-md border border-amber-500/60 bg-amber-500/10 p-2 text-xs">
              {result.warnings.map(w => <p key={w}>{w}</p>)}</div>}
          </> : <div className="grid min-h-52 flex-1 place-items-center rounded-lg bg-muted p-5 text-sm" role="status">
            {!valid ? 'Revisa las medidas y el nombre de la plantilla.' : error || 'Componiendo las páginas…'}</div>}
        </div>
      </div>
      <div className="flex flex-wrap justify-end gap-2 border-t pt-3">
        <Button variant="outline" disabled={!valid} onClick={remember}>Guardar ajustes y cerrar</Button>
        {result?.cover && <Button variant="outline" onClick={() => download(true)}>Descargar cubierta</Button>}
        <Button disabled={!result} onClick={() => download(false)}>{digital ? 'Descargar PDF' : proof ? 'Descargar prueba' : 'Descargar interior'}</Button>
      </div>
    </DialogContent>
  </Dialog>;
}
