import { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, Upload, Settings, BookOpen, Trash2, Calendar, FileText, Sparkles } from 'lucide-react';
import { useProjectStore } from '@/stores/ProjectProvider';
import { NewProjectModal } from '@/components/NewProjectModal';
import { ThemeSwitcher } from '@/components/ThemeSwitcher';
import { HelpButton } from '@/components/HelpSystem';
import { createDemoProject } from '@/lib/demoProject';
import { Genre } from '@/types/project';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';

const genreColors: Record<Genre, string> = {
  'Fantasía': 'from-purple-600/20 to-indigo-600/20',
  'Ciencia Ficción': 'from-cyan-600/20 to-blue-600/20',
  'Terror': 'from-red-600/20 to-rose-900/20',
  'Aventura': 'from-amber-600/20 to-orange-600/20',
  'Misterio': 'from-emerald-600/20 to-teal-600/20',
  'Infantil': 'from-pink-400/20 to-yellow-400/20',
  'Otro': 'from-gray-600/20 to-slate-600/20',
};

const MAX_IMPORT_SIZE_MB = 20;
const MAX_IMPORT_SIZE = MAX_IMPORT_SIZE_MB * 1024 * 1024;

export default function HomePage() {
  const { projects, openProject, deleteProject, importProject } = useProjectStore();
  const [showNewModal, setShowNewModal] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file type
    if (!file.name.endsWith('.json')) {
      toast({ title: 'Formato no válido', description: 'Solo se pueden importar archivos .json', variant: 'destructive' });
      e.target.value = '';
      return;
    }

    // Validate file size
    if (file.size > MAX_IMPORT_SIZE) {
      toast({ title: 'Archivo demasiado grande', description: `Máximo ${MAX_IMPORT_SIZE_MB} MB.`, variant: 'destructive' });
      e.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = ev.target?.result as string;
      
      // Validate JSON structure
      try {
        const parsed = JSON.parse(text);
        if (!parsed.id || !parsed.pages || !Array.isArray(parsed.pages) || !parsed.title) {
          toast({ title: 'Archivo no compatible', description: 'El archivo no tiene la estructura de un proyecto Literactiva válido.', variant: 'destructive' });
          return;
        }
      } catch {
        toast({ title: 'JSON inválido', description: 'El archivo no contiene JSON válido.', variant: 'destructive' });
        return;
      }

      const result = importProject(text);
      if (result) {
        openProject(result.id);
        toast({ title: 'Proyecto importado', description: `"${result.title}" importado correctamente.` });
      } else {
        toast({ title: 'Error al importar', description: 'No se pudo importar el proyecto.', variant: 'destructive' });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <header className="border-b border-border px-8 py-5 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <BookOpen className="h-7 w-7 text-primary" />
          <h1 className="text-2xl font-bold tracking-tight font-display">Literactiva Studio</h1>
        </div>
        <div className="flex gap-2 items-center">
          <HelpButton />
          <ThemeSwitcher />
          <Button variant="ghost" size="sm" onClick={() => fileInputRef.current?.click()}>
            <Upload className="h-4 w-4 mr-2" /> Importar
          </Button>
          <input ref={fileInputRef} type="file" accept=".json" className="hidden" onChange={handleImport} />
        </div>
      </header>

      {/* Content */}
      <main className="flex-1 px-8 py-14 max-w-6xl mx-auto w-full">
        <div className="flex items-center justify-between mb-10">
          <div>
            <h2 className="text-3xl font-bold font-display">Mis Proyectos</h2>
            <p className="text-muted-foreground text-base mt-2">Crea y gestiona tus librojuegos interactivos</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" className="gap-2" onClick={() => {
              const demo = createDemoProject();
              const result = importProject(JSON.stringify(demo));
              if (result) {
                openProject(result.id);
                toast({ title: 'Plantilla cargada', description: '"La Cueva del Destino" — explora el proyecto para aprender.' });
              }
            }}>
              <Sparkles className="h-4 w-4" /> Cargar plantilla de ejemplo
            </Button>
            <Button onClick={() => setShowNewModal(true)} className="gap-2">
              <Plus className="h-4 w-4" /> Nuevo Proyecto
            </Button>
          </div>
        </div>

        {projects.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-col items-center justify-center py-20 text-center"
          >
            <div className="h-20 w-20 rounded-2xl bg-primary/10 flex items-center justify-center mb-6">
              <BookOpen className="h-10 w-10 text-primary" />
            </div>
            <h3 className="text-lg font-medium mb-2">No tienes proyectos aún</h3>
            <p className="text-muted-foreground text-sm max-w-sm mb-6">
              Crea tu primer librojuego interactivo y comienza a escribir historias ramificadas.
            </p>
            <Button onClick={() => setShowNewModal(true)} className="gap-2">
              <Plus className="h-4 w-4" /> Crear mi primer proyecto
            </Button>
          </motion.div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            <AnimatePresence>
              {projects.map((project, i) => (
                <motion.div
                  key={project.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ delay: i * 0.05 }}
                  onClick={() => openProject(project.id)}
                  className="group cursor-pointer rounded-xl border border-border bg-card hover:border-primary/40 transition-all duration-200 overflow-hidden"
                >
                  <div className={`h-36 bg-gradient-to-br ${genreColors[project.genre]} flex items-end p-4 relative overflow-hidden`}>
                    {project.cover?.backgroundImage && (
                      <img
                        src={project.cover.backgroundImage}
                        alt=""
                        className="absolute inset-0 w-full h-full object-cover"
                      />
                    )}
                    <span className="relative z-10 text-xs px-2.5 py-1 rounded-full bg-background/70 backdrop-blur-sm text-foreground/90 font-medium">
                      {project.genre}
                    </span>
                  </div>
                  <div className="p-5">
                    <h3 className="font-display font-semibold text-base mb-1.5 truncate group-hover:text-primary transition-colors">
                      {project.title}
                    </h3>
                    <p className="text-sm text-muted-foreground mb-4 line-clamp-2">{project.description || 'Sin descripción'}</p>
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span className="flex items-center gap-1.5">
                        <FileText className="h-3.5 w-3.5" /> {project.pages.length} escenas
                      </span>
                      <span className="flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5" />
                        {new Date(project.metadata.modified).toLocaleDateString('es')}
                      </span>
                    </div>
                  </div>
                  <div className="border-t border-border px-4 py-2 flex justify-end opacity-0 group-hover:opacity-100 transition-opacity">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-destructive hover:text-destructive h-7 text-xs"
                      onClick={(e) => { e.stopPropagation(); setDeleteId(project.id); }}
                    >
                      <Trash2 className="h-3 w-3 mr-1" /> Eliminar
                    </Button>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        )}
      </main>

      <NewProjectModal open={showNewModal} onClose={() => setShowNewModal(false)} />

      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar proyecto?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta acción no se puede deshacer. El proyecto y todas sus páginas serán eliminados permanentemente.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => { if (deleteId) deleteProject(deleteId); setDeleteId(null); }}>
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
