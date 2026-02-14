import { useProjectStore } from '@/stores/ProjectProvider';
import { useState, useCallback, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  Save, Eye, Download, ArrowLeft, Map, List, BookOpen,
  Package, Variable, Image as ImageIcon,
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
import { exportToHTML } from '@/lib/exportHTML';
import { cn } from '@/lib/utils';

type Tab = 'map' | 'pages' | 'cover' | 'items' | 'variables' | 'preview';

export default function WorkspacePage() {
  const { currentProject, closeProject, updateProjectTitle, saveNow, selectedPageId } = useProjectStore();
  const [activeTab, setActiveTab] = useState<Tab>('map');
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleValue, setTitleValue] = useState('');

  useEffect(() => {
    if (currentProject) setTitleValue(currentProject.title);
  }, [currentProject?.title]);

  const handleSave = useCallback(() => { saveNow(); }, [saveNow]);

  const handleExportHTML = useCallback(() => {
    if (!currentProject) return;
    const html = exportToHTML(currentProject);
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
    { id: 'pages', label: 'Páginas', icon: <List className="h-4 w-4" /> },
    { id: 'cover', label: 'Portada', icon: <ImageIcon className="h-4 w-4" /> },
    { id: 'items', label: 'Items', icon: <Package className="h-4 w-4" /> },
    { id: 'variables', label: 'Variables', icon: <Variable className="h-4 w-4" /> },
    { id: 'preview', label: 'Vista previa', icon: <Eye className="h-4 w-4" /> },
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
        <Button variant="ghost" size="sm" className="h-7 text-xs gap-1" onClick={handleSave}>
          <Save className="h-3 w-3" /> Guardar
        </Button>
        <Separator orientation="vertical" className="h-5" />
        <Button variant="ghost" size="sm" className="h-7 text-xs gap-1" onClick={handleExportHTML}>
          <Download className="h-3 w-3" /> HTML
        </Button>
        <Button variant="ghost" size="sm" className="h-7 text-xs gap-1" onClick={handleExportJSON}>
          <Download className="h-3 w-3" /> JSON
        </Button>
      </header>

      {/* Tab Bar */}
      <div className="h-10 border-b border-border flex items-center px-3 gap-1 shrink-0">
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={cn(
              "flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all",
              activeTab === tab.id
                ? "bg-primary/10 text-primary"
                : "text-muted-foreground hover:text-foreground hover:bg-muted"
            )}
          >
            {tab.icon} {tab.label}
          </button>
        ))}
        <div className="flex-1" />
        <span className="text-xs text-muted-foreground">
          {currentProject.pages.length} pág. · {currentProject.items.length} items · {currentProject.variables.length} vars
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
                  Selecciona una página para editarla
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
      </div>
    </div>
  );
}
