import {FolderSave} from '@/components/FolderSave';
import {folders} from '@/lib/folders';
import {edition,sceneLabel} from '@/lib/edition';
import {Dialog,DialogContent,DialogTitle,DialogDescription} from '@/components/ui/dialog';
import { libraryTitle } from '@/types/project';
import { useProjectStore } from '@/stores/ProjectProvider';
import { lazy, Suspense, useState, useCallback, useEffect } from 'react';
import { ResizablePanelGroup,ResizablePanel,ResizableHandle } from '@/components/ui/resizable';
import {
  Undo2, Redo2, Save, Eye, Download, ArrowLeft, Map, List, BookOpen,
  Image as ImageIcon, CheckCircle, Clock,
  FileText, FileArchive, ScrollText,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { MapView } from '@/components/MapView';
import { PageEditor } from '@/components/PageEditor';
import { PageList } from '@/components/PageList';
import { PreviewPanel } from '@/components/PreviewPanel';
import { CoverEditor } from '@/components/CoverEditor';
import { CreditsEditor } from '@/components/CreditsEditor';
import { ValidationPanel } from '@/components/ValidationPanel';
import { VersionHistoryPanel } from '@/components/VersionHistoryPanel';
import { toast } from 'sonner';
import { desktop, safeName, saveBookFile } from '@/lib/localFiles';
import { saveAs } from 'file-saver';
import type { WebFormat } from '@/lib/exportHTML';
import { cn } from '@/lib/utils';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { ThemeSwitcher } from '@/components/ThemeSwitcher';
import { HelpButton } from '@/components/HelpSystem';

const PrintDialog = lazy(() => import('@/components/PrintDialog'));
const EbookDialog = lazy(() => import('@/components/EbookDialog'));
const WebExportDialog = lazy(() => import('@/components/WebExportDialog'));

type Tab = 'map' | 'pages' | 'cover' | 'credits' | 'preview' | 'validation' | 'history';

export default function WorkspacePage() {
  const { currentProject, updateCurrent, closeProject, updateProjectTitle, saveNow, saveStatus, saveConflictCopy, selectedPageId, undo, redo, canUndo, canRedo } = useProjectStore();
  const [activeTab, setActiveTab] = useState<Tab>('map');
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleValue, setTitleValue] = useState('');
  const [split, setSplit] = useState(()=>window.innerWidth>=768);
  useEffect(()=>{
    const resize=()=>setSplit(window.innerWidth>=768);
    window.addEventListener('resize',resize);
    return ()=>window.removeEventListener('resize',resize);
  },[]);
  const [labels,setLabels]=useState(false);
  const [wideMap, setWideMap] = useState(false);
  const [showList, setShowList] = useState(false);
  const [focus, setFocus] = useState(false);
  const openEditor = () => { setShowList(false); setActiveTab('pages'); };
  const title = currentProject?.title;

  useEffect(() => {
    setTitleValue(title ?? '');
  }, [title]);

  const handleSave = useCallback(async () => {
    if (editingTitle) {
      if (titleValue.trim()) updateProjectTitle(titleValue.trim());
      else setTitleValue(title ?? '');
      setEditingTitle(false);
    }
    if(folders){document.getElementById('folder-save')?.click();return}
    if (await saveNow()) toast.success(desktop ? 'Guardado en la biblioteca local' : 'Proyecto guardado en este navegador');
  }, [editingTitle, titleValue, title, updateProjectTitle, saveNow]);

  const [webFormat, setWebFormat] = useState<WebFormat | null>(null);

  const [wordBusy, setWordBusy] = useState(false);
  const localStatus = desktop ? 'Copia local guardada' : 'Guardado en este navegador';
  const downloadProject = async () => {
    try {
      if (await saveBookFile(currentProject)) toast.success('Copia guardada con imágenes');
    } catch (error) {
      if ((error as Error).name !== 'AbortError') toast.error('No se pudo guardar la copia. Revisa las imágenes y los permisos o descarga el JSON.');
    }
  };

  async function downloadWord() {
    setWordBusy(true);
    try {
      const { exportWord } = await import('@/lib/word/export');
      const { blob, unfinished } = await exportWord(edition(currentProject,'word'));
      saveAs(blob, safeName(currentProject.title) + '.docx');
      if (unfinished) toast.warning('Decisiones incompletas en el documento: ' + unfinished + '. Revisa Validación.');
      else toast.success('Documento de Word preparado con las escenas enlazadas.');
    } catch (error) {
      toast.error('No se pudo preparar el documento. ' + (error as Error).message);
    } finally { setWordBusy(false); }
  }

  const handleExportJSON = useCallback(() => {
    if (!currentProject) return;
    const json = JSON.stringify(currentProject, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `${currentProject.title.replace(/\s+/g, '_')}.json`;
    a.click(); URL.revokeObjectURL(url);
  }, [currentProject]);

  const [print, setPrint] = useState(false);
  const [ebook, setEbook] = useState<'general' | 'kdp' | null>(null);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.isComposing || e.defaultPrevented) return;
      const key = e.key.toLowerCase();
      if (key === 's') { e.preventDefault(); handleSave(); return; }
      if (key !== 'z' && key !== 'y') return;
      if (e.target instanceof Element && e.target.closest('[data-local-undo], [role="dialog"]')) return;
      e.preventDefault();
      if (key === 'y' || e.shiftKey) redo();
      else undo();
    };
    window.addEventListener('keydown', handler, true);
    return () => window.removeEventListener('keydown', handler, true);
  }, [handleSave, undo, redo]);

  if (!currentProject) return null;

  const tabs: { id: Tab; label: string; icon: React.ReactNode }[] = [
    { id: 'map', label: 'Mapa', icon: <Map className="h-4 w-4" /> },
    { id: 'pages', label: 'Escenas', icon: <List className="h-4 w-4" /> },
    { id: 'cover', label: 'Portada', icon: <ImageIcon className="h-4 w-4" /> },
    { id: 'credits', label: 'Créditos', icon: <ScrollText className="h-4 w-4" /> },
    { id: 'preview', label: 'Vista previa', icon: <Eye className="h-4 w-4" /> },
    { id: 'validation', label: 'Validación', icon: <CheckCircle className="h-4 w-4" /> },
    { id: 'history', label: 'Historial', icon: <Clock className="h-4 w-4" /> },
  ];

  return (
    <div className="h-dvh flex flex-col bg-background overflow-hidden">
      {print && <Suspense fallback={<p role="status">Abriendo maquetador…</p>}>
        <PrintDialog close={() => setPrint(false)} />
      </Suspense>}
      {ebook && <Suspense fallback={<p role="status">Abriendo exportador…</p>}>
        <EbookDialog kindle={ebook === 'kdp'} close={() => setEbook(null)} />
      </Suspense>}
      {webFormat && <Suspense fallback={<p role="status">Abriendo exportador…</p>}>
        <WebExportDialog format={webFormat} close={() => setWebFormat(null)} />
      </Suspense>}
      <Dialog open={labels} onOpenChange={setLabels}><DialogContent>
        <DialogTitle>Numeración de escenas</DialogTitle>
        <DialogDescription>Se aplica a todas las exportaciones del libro. Deja el campo vacío para mostrar solo el número. Los títulos escritos se conservan.</DialogDescription>
        <Input aria-label="Prefijo de escena" placeholder="Solo números" maxLength={24} value={currentProject.settings.prefix??'Escena'}
          onChange={e=>{const prefix=e.target.value;updateCurrent(p=>({...p,settings:{...p.settings,prefix}}),'prefix')}}/>
        <p>Ejemplo · {sceneLabel(currentProject,12)}</p>
        <Button onClick={()=>setLabels(false)}>Hecho</Button>
      </DialogContent></Dialog>
      <header className="min-h-14 overflow-x-auto border-b border-border flex items-center px-1 sm:px-3 gap-0.5 sm:gap-2 shrink-0">
        <Button variant="ghost" size="icon" className="h-8 w-8" aria-label="Volver a la biblioteca" onClick={closeProject}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <BookOpen className="hidden lg:block h-4 w-4 text-primary" /><span className="text-xl font-display font-bold tracking-tighter hidden lg:inline mr-3">Literactiva</span>
        {editingTitle ? (
          <Input
            aria-label="Título del libro" className="h-7 min-w-0 w-52 text-sm"
            data-local-undo
            value={titleValue}
            onChange={e => setTitleValue(e.target.value)}
            onBlur={() => {
              if (titleValue.trim()) updateProjectTitle(titleValue.trim());
              else setTitleValue(title);
              setEditingTitle(false);
            }}
            onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur();
              if (e.key === 'Escape') { setTitleValue(title); setEditingTitle(false); } }}
            autoFocus
          />
        ) : (
          <button
            className="text-sm font-medium hover:text-primary transition-colors truncate max-w-[200px]"
            title={libraryTitle(currentProject) + ' · Cambiar título del libro'} onClick={() => setEditingTitle(true)}
          >
            {libraryTitle(currentProject)}
          </button>
        )}
        <span className="hidden xl:inline text-xs text-muted-foreground ml-1">{currentProject.genre}</span>
        <div className="flex-1" />
        <span role="status" className="hidden lg:inline text-xs text-muted-foreground">
          {saveStatus === 'saved' ? localStatus : saveStatus === 'saving' ? 'Guardando…' : 'Sin guardar'}
        </span>
        <Button size="icon" variant="ghost" className="h-8 w-8 shrink-0" disabled={!canUndo} onClick={undo}
          aria-label="Deshacer" title="Deshacer (Ctrl/⌘ Z)">
          <Undo2 className="h-4 w-4" />
        </Button>
        <Button size="icon" variant="ghost" className="h-8 w-8 shrink-0" disabled={!canRedo} onClick={redo}
          aria-label="Rehacer" title="Rehacer (Ctrl/⌘ Mayús Z)">
          <Redo2 className="h-4 w-4" />
        </Button>
        <HelpButton />
        <ThemeSwitcher />
        {folders?<FolderSave key={currentProject.id}/>:<><Button variant="ghost" size="sm" aria-label="Guardar" title="Guardar (Ctrl/⌘ S)" className="h-8 px-2 text-xs gap-1 shrink-0" onClick={handleSave}>
          <Save className="h-4 w-4" /><span className="hidden sm:inline">Guardar</span>
        </Button>
        {desktop && <Button variant="ghost" size="sm" className="hidden md:flex text-xs" onClick={downloadProject}>Guardar como…</Button>}</>}
        <Separator orientation="vertical" className="h-5" />
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button size="sm" aria-label="Exportar" disabled={wordBusy} className="h-8 rounded-full px-2 sm:px-4 text-sm gap-1 shrink-0">
              <Download className="h-4 w-4" /><span className="hidden sm:inline">{wordBusy ? 'Preparando Word…' : 'Exportar'}</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <p className="max-w-60 px-2 py-1 text-xs text-muted-foreground break-words">
              Autor del libro · {currentProject.author.trim() || 'Sin autor'}
            </p>
            <DropdownMenuItem onSelect={()=>setLabels(true)}>Numeración de escenas…</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setWebFormat('html')} className="text-xs gap-2">
              <FileText className="h-3 w-3" /> HTML autónomo (.html)
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setWebFormat('itch')} className="text-xs gap-2">
              <FileArchive className="h-3 w-3" /> itch.io (.zip)
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setPrint(true)} className="text-xs gap-2">
              <FileText className="h-3 w-3" /> PDF · Imprenta, KDP y lectura
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setEbook('general')} className="text-xs gap-2">
              <FileArchive className="h-3 w-3" /> EPUB · Kobo y otros lectores
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setEbook('kdp')} className="text-xs gap-2">
              <BookOpen className="h-3 w-3" /> Amazon KDP · Kindle
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={downloadWord} className="text-xs gap-2">
              <FileText className="h-3 w-3" /> Word editable (.docx)
            </DropdownMenuItem>
            <DropdownMenuItem onClick={downloadProject} className="text-xs gap-2">
              <FileArchive className="h-3 w-3" /> Proyecto con imágenes (.literactiva)
            </DropdownMenuItem>
            <DropdownMenuItem onClick={handleExportJSON} className="text-xs gap-2">
              <FileText className="h-3 w-3" /> JSON (formato anterior)
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </header>

      {(saveStatus === 'error' || saveStatus === 'conflict') && (
        <div role="alert" className="px-4 py-2 text-sm bg-destructive/10 text-destructive">
          {saveStatus === 'conflict'
            ? 'Otra pestaña modificó o eliminó este libro. Conserva tus cambios en un proyecto independiente.'
            : 'No se ha podido guardar. Descarga una copia y libera espacio antes de volver a pulsar Guardar.'}
          {saveStatus === 'conflict' && <button className="ml-3 underline font-semibold" onClick={saveConflictCopy}>Guardar como otro proyecto</button>}
          <button className="ml-3 underline font-semibold" onClick={downloadProject}>Descargar copia</button>
        </div>
      )}

      {/* Tab Bar */}
      <div className="h-12 border-b border-border flex items-center px-3 gap-1 shrink-0 overflow-x-auto">
        {tabs.map(tab => (
          <button
            key={tab.id}
            aria-pressed={activeTab === tab.id}
            onClick={() => { setActiveTab(tab.id); setShowList(false); }}
            className={cn(
              "flex items-center gap-1.5 px-3 h-full border-b-2 text-sm font-medium transition-all whitespace-nowrap",
              activeTab === tab.id
                ? "border-foreground text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground"
            )}
          >
            {tab.icon} {tab.label}
          </button>
        ))}
        <div className="flex-1" />
        <span className="text-sm text-muted-foreground whitespace-nowrap">
          {currentProject.pages.length} escenas
        </span>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden">
        {activeTab === 'map' && (
          <ResizablePanelGroup direction="horizontal" autoSaveId="literactiva-map">
            <ResizablePanel order={1} id="map" minSize={40} className="relative">
              <MapView openEditor={openEditor} />
              {selectedPageId && <div className="absolute right-4 bottom-24 z-10 flex flex-col gap-2">
                <Button size="sm" variant="secondary" className="hidden md:flex shadow" onClick={() => setWideMap(!wideMap)}>
                  {wideMap ? 'Ver editor' : 'Ampliar mapa'}
                </Button>
                <Button size="sm" className="md:hidden shadow" onClick={openEditor}>Editar escena #{currentProject.pages.find(p => p.id === selectedPageId)?.number}</Button>
              </div>}
            </ResizablePanel>
            {selectedPageId && split && !wideMap && <>
              <ResizableHandle withHandle title="Arrastra para ajustar el editor" className="w-1.5 hover:bg-primary z-20"/>
              <ResizablePanel order={2} id="editor" defaultSize={42} minSize={Math.min(49, 34000/window.innerWidth)} maxSize={60}>
                <div key={selectedPageId} className="overflow-y-auto h-full"><PageEditor onExpand={openEditor} /></div>
              </ResizablePanel>
            </>}
          </ResizablePanelGroup>
        )}
        {activeTab === 'pages' && (
          <div className="flex flex-col md:flex-row w-full min-h-0">
            <div className="flex justify-between px-3 py-1 md:hidden border-b">
              <Button size="sm" variant="ghost" onClick={() => setShowList(!showList)}>{showList ? 'Volver al texto' : 'Buscar o añadir escena'}</Button>
              <span className="text-xs self-center text-muted-foreground" role="status">{saveStatus === 'saved' ? 'Guardado' : saveStatus === 'saving' ? 'Guardando…' : 'Sin guardar'}</span>
            </div>
            <div className={cn("border-r border-border overflow-y-auto flex-1 md:w-60 md:flex-none", !showList && selectedPageId && 'hidden', !focus || !selectedPageId ? 'md:block' : 'md:hidden')}>
              <PageList onPick={() => setShowList(false)} />
            </div>
            <div key={selectedPageId} className={cn("manuscript flex-1 min-w-0 overflow-y-auto", (showList || !selectedPageId) && "hidden md:block")}>
              {selectedPageId ? <PageEditor onToggleList={() => setFocus(!focus)} focus={focus} /> : (
                <div className="flex items-center justify-center h-full text-muted-foreground text-base">
                  Añade una escena para empezar
                </div>
              )}
            </div>
          </div>
        )}
        {activeTab === 'cover' && (
          <div className="flex-1 overflow-auto">
            <CoverEditor />
          </div>
        )}
        {activeTab === 'credits' && (
          <div className="flex-1 overflow-auto">
            <CreditsEditor />
          </div>
        )}
        {activeTab === 'preview' && (
          <div className="flex-1 overflow-y-auto">
            <PreviewPanel openEditor={openEditor} />
          </div>
        )}
        {activeTab === 'validation' && (
          <div className="flex-1 overflow-y-auto">
            <ValidationPanel openEditor={openEditor} />
          </div>
        )}
        {activeTab === 'history' && (
          <div className="flex-1 overflow-y-auto">
            <VersionHistoryPanel />
          </div>
        )}
      </div>
    </div>
  );
}
