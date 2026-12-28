import {edition} from '@/lib/edition';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Download, Monitor, Smartphone, Tablet, Upload } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { useProjectStore } from '@/stores/ProjectProvider';
import { prepareWebBook, renderReader, webDownload, type WebBook, type WebFormat } from '@/lib/exportHTML';
import { checkTheme, fonts, themes, type WebTheme } from '@/lib/web/theme';

function download(blob: Blob, name: string) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}

const devices = [
  { icon: Monitor, label: 'Ancho disponible', width: '100%' },
  { icon: Tablet, label: 'Tableta', width: 768 },
  { icon: Smartphone, label: 'Móvil', width: 375 },
];

function ReaderPreview({ html }: { html: string }) {
  const [device, setDevice] = useState(devices[0]);
  const [available, setAvailable] = useState(0);
  const container = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setAvailable(entry.contentRect.width));
    observer.observe(container.current);
    return () => observer.disconnect();
  }, []);
  const scale = typeof device.width === 'number' && available ? Math.min(1, available / device.width) : 1;
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="flex justify-end gap-1">
        {devices.map(item => (
          <Button key={item.label} variant={device === item ? 'secondary' : 'ghost'} size="icon"
            className="h-8 w-8" aria-pressed={device === item} title={item.label} aria-label={item.label}
            onClick={() => setDevice(item)}>
            <item.icon className="h-4 w-4" />
          </Button>
        ))}
      </div>
      <div ref={container} className="relative min-h-[420px] flex-1 overflow-hidden rounded-md border bg-muted">
        <iframe title="Vista previa del lector" sandbox="allow-scripts" srcDoc={html}
          className="absolute left-1/2 top-0 origin-top border-0"
          style={{ width: device.width, height: 100 / scale + '%', transform: 'translateX(-50%) scale(' + scale + ')' }} />
      </div>
    </div>
  );
}

const selectClass = 'mt-1 h-9 w-full rounded-md border bg-background px-2 text-sm';

export default function WebExportDialog({ format, close }: { format: WebFormat; close: () => void }) {
  const { currentProject: project, updateCurrent } = useProjectStore();
  const [theme, setTheme] = useState(project.settings.webTheme ?? themes[0]);
  const [book, setBook] = useState<WebBook>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [scene, setScene] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const itch = format === 'itch';
  const base = project.title.trim().replace(/[^\p{L}\p{N}_-]+/gu, '_') || 'librojuego';
  const ids = new Set(project.pages.map(page => page.id));
  const incomplete = project.pages.filter(page => !page.isEnding && (!page.choices.length ||
    page.choices.some(c => !ids.has(c.targetPageId) || !c.text.trim())));

  useEffect(() => {
    let cancelled = false;
    prepareWebBook(edition(project,format)).then(result => {
      if (!cancelled) setBook(result);
    }).catch(e => { if (!cancelled) setError(e.message); });
    return () => { cancelled = true; };
  }, [project, format]);

  const preview = useMemo(() => {
    try {
      checkTheme(theme);
      return { html: book ? renderReader(book, theme, 'html', scene ? 'scene' : 'cover') : '' };
    } catch (e) { return { error: (e as Error).message }; }
  }, [book, theme, scene]);

  function choose(next: WebTheme) {
    setTheme(next);
    if (book) setError('');
  }

  async function importTheme(input: HTMLInputElement) {
    const selected = input.files?.[0];
    input.value = '';
    if (!selected) return;
    try {
      if (selected.size > 16384) throw new Error('Elige una plantilla JSON de hasta 16 KB.');
      choose(checkTheme(JSON.parse(await selected.text())));
    } catch (e) {
      setError(e instanceof SyntaxError ? 'El archivo no contiene JSON válido.' : (e as Error).message);
    }
  }

  function remember() {
    if (JSON.stringify(project.settings.webTheme) !== JSON.stringify(theme)) {
      updateCurrent(p => ({ ...p, settings: { ...p.settings, webTheme: theme } }));
    }
    close();
  }

  async function generate() {
    if (!book) return;
    setBusy(true);
    setError('');
    try {
      const result = await webDownload(book, theme, format);
      download(result, base + (itch ? '-itch.zip' : '.html'));
      remember();
    } catch (e) {
      setError((e as Error).message || 'No se pudo generar el archivo.');
      setBusy(false);
    }
  }

  return (
    <Dialog open onOpenChange={open => { if (!open && !busy) close(); }}>
      <DialogContent className="flex max-h-[95dvh] w-[96vw] max-w-[1180px] flex-col overflow-y-auto p-4 sm:p-6">
        <div className="pr-6">
          <DialogTitle>{itch ? 'Publicar en itch.io' : 'Exportar como HTML'}</DialogTitle>
          <DialogDescription className="mt-1">
            {itch ? 'Sube el ZIP sin descomprimir como juego HTML. Activa la ejecución en el navegador y la compatibilidad con móviles.'
              : 'Un único archivo con las imágenes incluidas. Ábrelo sin conexión o súbelo a tu web.'}
          </DialogDescription>
        </div>
        <div className="grid gap-5 lg:min-h-0 lg:flex-1 lg:grid-cols-[305px_minmax(0,1fr)]">
          <fieldset disabled={busy} className="min-w-0 space-y-4 text-sm lg:max-h-[65dvh] lg:overflow-y-auto lg:pr-2">
            <legend className="font-semibold">Plantilla del lector</legend>
            <div className="grid grid-cols-2 gap-2">
              {themes.map(option => {
                const active = JSON.stringify(theme) === JSON.stringify(option);
                return (
                  <button key={option.name} onClick={() => choose(option)} aria-pressed={active}
                    className={cn('rounded-lg border p-3 text-left', active && 'ring-2 ring-inset ring-primary')}
                    style={{ backgroundColor: option.background, color: option.text }}>
                    <span className="flex items-center justify-between text-2xl" aria-hidden="true"
                      style={{ color: option.accent, fontFamily: fonts[option.font] }}>
                      Aa {active && <Check className="h-4 w-4" />}
                    </span>
                    {option.name}
                  </button>
                );
              })}
            </div>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" className="flex-1 gap-1" onClick={() => file.current.click()}>
                <Upload className="h-3 w-3" /> Importar plantilla
              </Button>
              <Button size="sm" variant="outline" className="gap-1" disabled={!!preview.error} onClick={() =>
                download(new Blob([JSON.stringify(theme, null, 2)], { type: 'application/json' }), 'plantilla.json')}>
                <Download className="h-3 w-3" /> JSON
              </Button>
              <input ref={file} type="file" accept=".json" hidden onChange={event => importTheme(event.target)} />
            </div>
            <details className="space-y-3 rounded-lg border p-3" key="options">
              <summary className="cursor-pointer font-medium">Personalizar · {theme.name}</summary>
              <label className="block">Nombre
                <Input value={theme.name} maxLength={40} onChange={e => choose({ ...theme, name: e.target.value })} />
              </label>
              <div className="flex justify-between gap-2">
                {(['background', 'text', 'accent'] as const).map((field, i) => (
                  <label key={field}>{['Fondo', 'Texto', 'Acento'][i]}
                    <input type="color" className="block h-8 w-14 cursor-pointer rounded bg-transparent" value={theme[field]}
                      onChange={e => choose({ ...theme, [field]: e.target.value })} />
                  </label>
                ))}
              </div>
              <label className="block">Tipografía
                <select className={selectClass} value={theme.font} onChange={e => choose({ ...theme, font: e.target.value as WebTheme['font'] })}>
                  <option value="serif">Serif</option><option value="sans">Sin serifas</option><option value="mono">Monoespaciada</option>
                </select>
              </label>
              <label className="block">Decisiones
                <select className={selectClass} value={theme.choices} onChange={e => choose({ ...theme, choices: e.target.value as WebTheme['choices'] })}>
                  <option value="outline">Contorno</option><option value="solid">Relleno</option><option value="lines">Líneas</option>
                </select>
              </label>
              <label className="block">Adorno
                <select className={selectClass} value={theme.ornament} onChange={e => choose({ ...theme, ornament: e.target.value as WebTheme['ornament'] })}>
                  <option value="star">Estrella</option><option value="leaf">Hoja</option><option value="diamond">Rombo</option><option value="none">Ninguno</option>
                </select>
              </label>
              <label className="block">Ancho del texto · {theme.width} px
                <input type="range" className="block w-full" min="480" max="850" value={theme.width}
                  onChange={e => choose({ ...theme, width: e.target.valueAsNumber })} />
              </label>
              <label className="block">Radio de las esquinas · {theme.radius} px
                <input type="range" className="block w-full" min="0" max="28" value={theme.radius}
                  onChange={e => choose({ ...theme, radius: e.target.valueAsNumber })} />
              </label>
            </details>
            <p className="text-xs leading-relaxed text-muted-foreground">Descarga el JSON para reutilizar el diseño en otro libro. El proyecto recuerda la plantilla al aplicar o exportar.</p>
            <div className="flex gap-1">
              <Button variant={!scene ? 'secondary' : 'ghost'} aria-pressed={!scene} size="sm" onClick={() => setScene(false)}>Portada</Button>
              <Button variant={scene ? 'secondary' : 'ghost'} aria-pressed={scene} size="sm" onClick={() => setScene(true)}>Primera escena</Button>
            </div>
          </fieldset>
          {preview.html ? <ReaderPreview html={preview.html} /> :
            <div className="grid min-h-44 place-items-center rounded-lg bg-muted p-5 text-sm">{preview.error || error || 'Preparando el libro…'}</div>}
        </div>
        {incomplete.length > 0 && <p className="text-sm" role="status">Revisa las decisiones incompletas en Validación antes de publicar. Escenas {incomplete.slice(0, 6).map(p => '#' + p.number).join(', ')}{incomplete.length > 6 && '…'}.</p>}
        {error && book && <p className="text-sm text-destructive" role="alert">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2 border-t pt-3">
          <Button variant="outline" disabled={busy || !!preview.error} onClick={remember}>Aplicar diseño</Button>
          <Button disabled={!preview.html || busy} onClick={generate}>
            <Download className="mr-2 h-4 w-4" /> {busy ? 'Generando…' : itch ? 'Descargar ZIP' : 'Descargar HTML'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
