import { useProjectStore } from '@/stores/ProjectProvider';
import { useState, useCallback, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  Save, Eye, Download, ArrowLeft, Map, List, BookOpen,
  Package, Variable, Image as ImageIcon, CheckCircle, Clock,
  FileText, FileArchive, ScrollText,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { MapView } from '@/components/MapView';
import { PageEditor } from '@/components/PageEditor';
import { PageList } from '@/components/PageList';
import { PreviewPanel } from '@/components/PreviewPanel';
import { ItemsPanel } from '@/components/ItemsPanel';
import { VariablesPanel } from '@/components/VariablesPanel';
import { CoverEditor } from '@/components/CoverEditor';
import { CreditsEditor } from '@/components/CreditsEditor';
import { ValidationPanel } from '@/components/ValidationPanel';
import { VersionHistoryPanel } from '@/components/VersionHistoryPanel';
import { exportToHTML } from '@/lib/exportHTML';
import { exportToPDF } from '@/lib/exportPDF';
import { exportToEPub } from '@/lib/exportEPub';
import { cn } from '@/lib/utils';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { ThemeSwitcher } from '@/components/ThemeSwitcher';
import { HelpButton } from '@/components/HelpSystem';

type Tab = 'map' | 'pages' | 'cover' | 'credits' | 'items' | 'variables' | 'preview' | 'validation' | 'history';

export default function WorkspacePage() {
  const { currentProject, closeProject, updateProjectTitle, saveNow, selectedPageId } = useProjectStore();
  const [activeTab, setActiveTab] = useState<Tab>('map');
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleValue, setTitleValue] = useState('');

  useEffect(() => {
    if (currentProject) setTitleValue(currentProject.title);
  }, [currentProject?.title]);

  const handleSave = useCallback(() => { saveNow(); }, [saveNow]);

  const handleExportHTML = useCallback(async () => {
    if (!currentProject) return;
    const html = await exportToHTML(currentProject);
    const blob = new Blob([html], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `${currentProject.title.replace(/\s+/g, '_')}.html`;
    a.click(); URL.revokeObjectURL(url);
  }, [currentProject]);

  const handleExportJSON = useCallback(() => {
    if (!currentProject) return;
    const json = JSON.stringify(currentProject, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `${currentProject.title.replace(/\s+/g, '_')}.json`;
    a.click(); URL.revokeObjectURL(url);
  }, [currentProject]);

  const handleExportPDF = useCallback(() => {
    if (!currentProject) return;
    exportToPDF(currentProject);
  }, [currentProject]);

  const handleExportEPub = useCallback(async () => {
    if (!currentProject) return;
    await exportToEPub(currentProject);
  }, [currentProject]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); handleSave(); }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [handleSave]);

  if (!currentProject) return null;

  const tabs: { id: Tab; label: string; icon: React.ReactNode }[] = [
    { id: 'map', label: 'Mapa', icon: <Map className="h-4 w-4" /> },
    { id: 'pages', label: 'Escenas', icon: <List className="h-4 w-4" /> },
    { id: 'cover', label: 'Portada', icon: <ImageIcon className="h-4 w-4" /> },
    { id: 'credits', label: 'Créditos', icon: <ScrollText className="h-4 w-4" /> },
    { id: 'items', label: 'Items', icon: <Package className="h-4 w-4" /> },
    { id: 'variables', label: 'Variables', icon: <Variable className="h-4 w-4" /> },
    { id: 'preview', label: 'Vista previa', icon: <Eye className="h-4 w-4" /> },
    { id: 'validation', label: 'Validación', icon: <CheckCircle className="h-4 w-4" /> },
    { id: 'history', label: 'Historial', icon: <Clock className="h-4 w-4" /> },
  ];

  return (
    <div className="h-screen flex flex-col bg-background overflow-hidden">
      {/* Top Bar */}
      <header className="h-12 border-b border-border flex items-center px-3 gap-2 shrink-0">
        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={closeProject}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <BookOpen className="h-4 w-4 text-primary" />
        {editingTitle ? (
          <Input
            className="h-7 w-52 text-sm"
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
            <DropdownMenuItem onClick={handleExportHTML} className="text-xs gap-2">
              <FileText className="h-3 w-3" /> HTML (Web interactiva)
            </DropdownMenuItem>
            <DropdownMenuItem onClick={handleExportPDF} className="text-xs gap-2">
              <FileText className="h-3 w-3" /> PDF (A5)
            </DropdownMenuItem>
            <DropdownMenuItem onClick={handleExportEPub} className="text-xs gap-2">
              <FileArchive className="h-3 w-3" /> ePub
            </DropdownMenuItem>
            <DropdownMenuItem onClick={handleExportJSON} className="text-xs gap-2">
              <FileText className="h-3 w-3" /> JSON (Backup)
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </header>

      {/* Tab Bar */}
      <div className="h-10 border-b border-border flex items-center px-3 gap-1 shrink-0 overflow-x-auto">
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={cn(
              "flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all whitespace-nowrap",
              activeTab === tab.id
                ? "bg-primary/10 text-primary"
                : "text-muted-foreground hover:text-foreground hover:bg-muted"
            )}
          >
            {tab.icon} {tab.label}
          </button>
        ))}
        <div className="flex-1" />
        <span className="text-xs text-muted-foreground whitespace-nowrap">
          {currentProject.pages.length} esc. · {currentProject.items.length} items · {currentProject.variables.length} vars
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
                <PageEditor />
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
              {selectedPageId ? <PageEditor /> : (
                <div className="flex items-center justify-center h-full text-muted-foreground text-sm">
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
        {activeTab === 'items' && (
          <div className="flex-1 overflow-y-auto max-w-2xl mx-auto">
            <ItemsPanel />
          </div>
        )}
        {activeTab === 'variables' && (
          <div className="flex-1 overflow-y-auto max-w-2xl mx-auto">
            <VariablesPanel />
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
