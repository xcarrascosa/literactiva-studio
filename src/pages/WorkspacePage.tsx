import { useProjectStore } from '@/stores/ProjectProvider';
import { lazy, Suspense, useState, useCallback, useEffect } from 'react';
import { motion } from 'framer-motion';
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
import { makeProjectFile } from '@/lib/projectFile';
import type { WebFormat } from '@/lib/exportHTML';
import { cn } from '@/lib/utils';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { ThemeSwitcher } from '@/components/ThemeSwitcher';
import { HelpButton } from '@/components/HelpSystem';

const EbookDialog = lazy(() => import('@/components/EbookDialog'));
const WebExportDialog = lazy(() => import('@/components/WebExportDialog'));

type Tab = 'map' | 'pages' | 'cover' | 'credits' | 'preview' | 'validation' | 'history';

export default function WorkspacePage() {
  const { currentProject, closeProject, updateProjectTitle, saveNow, saveStatus, selectedPageId, undo, redo, canUndo, canRedo } = useProjectStore();
  const [activeTab, setActiveTab] = useState<Tab>('map');
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleValue, setTitleValue] = useState('');

  useEffect(() => {
    if (currentProject) setTitleValue(currentProject.title);
  }, [currentProject?.title]);

  const handleSave = useCallback(() => { saveNow(); }, [saveNow]);

  const [webFormat, setWebFormat] = useState<WebFormat | null>(null);

  const downloadProject = async () => {
    if (!currentProject) return;
    try {
      const file = await makeProjectFile(currentProject);
      const link = document.createElement('a');
      link.href = URL.createObjectURL(new Blob([file], { type: 'application/octet-stream' }));
      link.download = currentProject.title.replace(/\s+/g, '_') + '.literactiva';
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    } catch {
      toast.error('No se pudo crear la copia con imágenes. Descarga el JSON para conservar el texto y las referencias.');
    }
  };

  const handleExportJSON = useCallback(() => {
    if (!currentProject) return;
    const json = JSON.stringify(currentProject, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `${currentProject.title.replace(/\s+/g, '_')}.json`;
    a.click(); URL.revokeObjectURL(url);
  }, [currentProject]);

  const handleExportPDF = useCallback(async () => {
    if (!currentProject) return;
    try {
      const { exportToPDF } = await import('@/lib/exportPDF');
      await exportToPDF(currentProject);
    } catch {
      toast.error('No se pudo exportar el libro en PDF. Inténtalo de nuevo.');
    }
  }, [currentProject]);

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
    <div className="h-screen flex flex-col bg-background overflow-hidden">
      {ebook && <Suspense fallback={<p role="status">Abriendo exportador…</p>}>
        <EbookDialog kindle={ebook === 'kdp'} close={() => setEbook(null)} />
      </Suspense>}
      {webFormat && <Suspense fallback={<p role="status">Abriendo exportador…</p>}>
        <WebExportDialog format={webFormat} close={() => setWebFormat(null)} />
      </Suspense>}
      {/* Top Bar */}
      <header className="h-12 border-b border-border flex items-center px-3 gap-2 shrink-0">
        <Button variant="ghost" size="icon" className="h-8 w-8" aria-label="Volver a la biblioteca" onClick={closeProject}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <BookOpen className="h-4 w-4 text-primary" /><span className="text-sm font-display font-bold tracking-tight hidden sm:inline">Literactiva</span>
        {editingTitle ? (
          <Input
            className="h-7 w-52 text-sm"
            data-local-undo
            value={titleValue}
            onChange={e => setTitleValue(e.target.value)}
            onBlur={() => { updateProjectTitle(titleValue); setEditingTitle(false); }}
            onKeyDown={e => { if (e.key === 'Enter') { updateProjectTitle(titleValue); setEditingTitle(false); } }}
            autoFocus
          />
        ) : (
          <button
            className="text-sm font-medium hover:text-primary transition-colors truncate max-w-[200px]"
            onClick={() => setEditingTitle(true)}
          >
            {currentProject.title}
          </button>
        )}
        <span className="text-xs text-muted-foreground ml-1">{currentProject.genre}</span>
        <div className="flex-1" />
        <span role="status" className="hidden md:inline text-xs text-muted-foreground">
          {saveStatus === 'saved' ? 'Guardado en este dispositivo' : saveStatus === 'saving' ? 'Guardando…' : 'Sin guardar'}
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
        <Button variant="ghost" size="sm" className="h-7 text-xs gap-1" onClick={handleSave}>
          <Save className="h-3 w-3" /> Guardar
        </Button>
        <Separator orientation="vertical" className="h-5" />
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm" className="h-7 text-xs gap-1">
              <Download className="h-3 w-3" /> Exportar
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={() => setWebFormat('html')} className="text-xs gap-2">
              <FileText className="h-3 w-3" /> HTML autónomo (.html)
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setWebFormat('itch')} className="text-xs gap-2">
              <FileArchive className="h-3 w-3" /> itch.io (.zip)
            </DropdownMenuItem>
            <DropdownMenuItem onClick={handleExportPDF} className="text-xs gap-2">
              <FileText className="h-3 w-3" /> PDF (6×9 pulgadas)
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setEbook('general')} className="text-xs gap-2">
              <FileArchive className="h-3 w-3" /> EPUB · Kobo y otros lectores
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setEbook('kdp')} className="text-xs gap-2">
              <BookOpen className="h-3 w-3" /> Amazon KDP · Kindle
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
            ? 'Otra pestaña modificó o eliminó este libro. Descarga tu copia antes de recargar.'
            : 'No se ha podido guardar. Descarga una copia y libera espacio antes de volver a pulsar Guardar.'}
          <button className="ml-3 underline font-semibold" onClick={downloadProject}>Descargar copia</button>
        </div>
      )}

      {/* Tab Bar */}
      <div className="h-10 border-b border-border flex items-center px-3 gap-1 shrink-0 overflow-x-auto">
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={cn(
              "flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-all whitespace-nowrap",
              activeTab === tab.id
                ? "bg-primary/10 text-primary"
                : "text-muted-foreground hover:text-foreground hover:bg-muted"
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
          <>
            <div className="flex-1 relative">
              <MapView />
            </div>
            {selectedPageId && (
              <motion.div
                initial={{ x: 20, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                className="w-[440px] border-l border-border overflow-y-auto"
              >
                <PageEditor key={selectedPageId} />
              </motion.div>
            )}
          </>
        )}
        {activeTab === 'pages' && (
          <>
            <div className="w-64 border-r border-border overflow-y-auto">
              <PageList />
            </div>
            <div className="flex-1 overflow-y-auto">
              {selectedPageId ? <PageEditor key={selectedPageId} /> : (
                <div className="flex items-center justify-center h-full text-muted-foreground text-base">
                  Selecciona una escena para editarla
                </div>
              )}
            </div>
          </>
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
            <PreviewPanel />
          </div>
        )}
        {activeTab === 'validation' && (
          <div className="flex-1 overflow-y-auto">
            <ValidationPanel />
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
