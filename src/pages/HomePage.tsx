import { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { PenLine, Upload, Trash2, ArrowRight, BookOpen } from 'lucide-react';
import { useProjectStore } from '@/stores/ProjectProvider';
import { NewProjectModal } from '@/components/NewProjectModal';
import { ThemeSwitcher } from '@/components/ThemeSwitcher';
import { HelpButton } from '@/components/HelpSystem';
import { createDemoProject } from '@/lib/demoProject';
import { Genre, libraryTitle } from '@/types/project';
import { Button } from '@/components/ui/button';
import { folders,openFolder } from '@/lib/folders';
import { desktop } from '@/lib/localFiles';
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

export default function HomePage() {
  const { projects, openProject, deleteProject, importProject } = useProjectStore();
  const [showNewModal, setShowNewModal] = useState(false);
  const [reading, setReading] = useState(false);
  const [word, setWord] = useState<Awaited<ReturnType<typeof import('@/lib/word/import').importWord>>>();
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const deleting = projects.find(book => book.id === deleteId);
  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    e.target.value = '';
    if (/\.docx$/i.test(file.name)) {
      setReading(true);
      try {
        if (file.size > 80 * 1024 * 1024) throw new Error('El límite es de 80 MB. Divide el documento en archivos más pequeños.');
        const { importWord } = await import('@/lib/word/import');
        setWord(await importWord(await file.arrayBuffer(), file.name));
      } catch (error) {
        toast({ title: 'No se pudo importar Word', description: (error as Error).message, variant: 'destructive' });
      } finally { setReading(false); }
      return;
    }
    if (!/\.(json|literactiva)$/i.test(file.name)) {
      toast({ title: 'Selecciona un .docx, .literactiva o .json. Para documentos .doc, guarda primero como .docx.', variant: 'destructive' });
      return;
    }
    try {
      const result = importProject(await file.text());
      if (!result) throw new Error();
      toast({ title: 'Proyecto importado', description: libraryTitle(result) });
    } catch {
      toast({ title: 'No se pudo importar el archivo', description: 'Comprueba que sea un proyecto de Literactiva compatible.', variant: 'destructive' });
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {import.meta.env.MODE === 'trial' && (
        <p className="bg-primary text-primary-foreground px-5 py-2 text-sm text-center">
          Prueba del editor · Biblioteca independiente. Importa una copia de tu libro o prueba la aventura de ejemplo.
        </p>
      )}
      {import.meta.env.MODE === 'website' && (
        <nav className="flex items-center justify-between bg-muted px-5 sm:px-10 py-2 text-sm" aria-label="Web de Literactiva">
          <a className="hover:underline" href="../">← Inicio</a>
          <a className="hover:underline" href="../manual/">Manual del editor</a>
        </nav>
      )}
      <header className="border-b px-5 sm:px-10 py-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[1.65rem] font-bold tracking-[-.055em] font-display">Literactiva <span className="font-normal italic">Studio</span></h1>
        <div className="flex gap-2 items-center">
          <HelpButton />
          <ThemeSwitcher />
          {folders && <Button variant="outline" size="sm" title="Elige la carpeta de tu libro" onClick={()=>openFolder(projects,openProject,importProject).catch(e=>{
            if(e.name!=='AbortError')toast({title:'No se pudo abrir la carpeta',description:e.message,variant:'destructive'});
          })}>Abrir carpeta…</Button>}
          <Button variant="ghost" size="sm" title="Importar Word o un proyecto" disabled={reading} onClick={() => fileInputRef.current?.click()}>
            <Upload /> {reading ? 'Leyendo Word…' : 'Importar'}
          </Button>
          <input ref={fileInputRef} type="file" accept=".literactiva,.json,.docx" className="hidden" onChange={handleImport} />
        </div>
      </header>
      <main className="flex-1 px-5 sm:px-10 py-10 md:py-16 max-w-6xl mx-auto w-full">
        <div className="grid gap-12 md:grid-cols-[minmax(0,1fr)_16rem] lg:gap-16">
          <section>
            <div className="flex items-center flex-wrap justify-between gap-4 pb-6 border-b">
              <h2 className="text-4xl sm:text-[2.8rem] font-bold tracking-[-.045em]">Mi biblioteca</h2>
              <Button onClick={() => setShowNewModal(true)} className="rounded-full px-5 gap-2">
                <PenLine /> Nuevo Proyecto
              </Button>
            </div>
            {projects.length === 0 && <div className="py-12">
              <p className="text-sm text-muted-foreground mb-4">Todavía no tienes proyectos.</p>
              <h3 className="font-display font-bold tracking-tight text-3xl leading-tight mb-4">¿Por dónde empieza tu historia?</h3>
              <p className="font-narrative text-xl leading-relaxed max-w-lg text-foreground/80">
                Escribe la primera escena y lleva a tus lectores por distintos caminos. Si ya tienes un manuscrito, impórtalo desde Word.
              </p>
              <Button variant="link" className="mt-4 px-0 text-base" onClick={() => setShowNewModal(true)}>Crear mi primer proyecto <ArrowRight /></Button>
            </div>}
            <AnimatePresence>
              {[...projects].sort((a,b) => b.metadata.modified.localeCompare(a.metadata.modified)).map(project => (
                <motion.article key={project.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                  className="relative group flex justify-between items-center py-7 border-b gap-5">
                  <div className="min-w-0">
                    <div className="flex flex-wrap gap-2 text-xs text-muted-foreground items-center">
                      <span>{project.author || 'Sin autor'}</span>
                      {project.metadata.libraryCopy && <span className="bg-muted px-2 py-1 rounded-full">Copia {project.metadata.libraryCopy}</span>}
                    </div>
                    <h3 className="font-display font-bold text-2xl sm:text-[1.8rem] leading-tight my-2 tracking-tight group-hover:text-primary">
                      <button onClick={() => openProject(project.id)} className="text-left break-words max-w-full after:absolute after:inset-0" aria-label={'Abrir ' + libraryTitle(project)}>{project.title || 'Sin título'}</button>
                    </h3>
                    <p className="text-muted-foreground line-clamp-2 text-base">{project.description}</p>
                    <div className="flex flex-wrap items-center gap-3 mt-4 text-xs text-muted-foreground">
                      <span className="rounded-full bg-muted px-2.5 py-1">{project.genre}</span>
                      <span>{project.pages.length} {project.pages.length === 1 ? 'escena' : 'escenas'}</span>
                      <span>{new Date(project.metadata.modified).toLocaleString('es', { dateStyle: 'short', timeStyle: 'short' })}</span>
                      <Button size="icon" variant="ghost" className="relative z-10 h-7 w-7 hover:text-destructive" title="Eliminar" aria-label={'Eliminar ' + libraryTitle(project)} onClick={() => setDeleteId(project.id)}><Trash2 /></Button>
                    </div>
                  </div>
                  <div className={`w-[22%] max-w-28 shrink-0 aspect-[2/3] bg-gradient-to-br ${genreColors[project.genre]} grid place-items-center rounded overflow-hidden`}>
                    {project.cover.backgroundImage ? <img src={project.cover.backgroundImage} className="w-full h-full object-cover" alt="" /> : <BookOpen className="text-muted-foreground" />}
                  </div>
                </motion.article>
              ))}
            </AnimatePresence>
          </section>
          <aside className="md:border-l md:pl-8">
            <h2 className="text-base font-sans font-semibold tracking-normal mb-5">Explora un librojuego</h2>
            <img className="w-32 rounded shadow-md mb-6" src={import.meta.env.BASE_URL+'images/portada-demo.jpg'} alt="Portada de La Cueva del Destino" />
            <h3 className="text-xl font-display font-bold tracking-tight">La Cueva del Destino</h3>
            <p className="text-sm text-muted-foreground leading-relaxed mt-2">Recorre diez escenas conectadas y prueba varios finales. Puedes editar tu propia copia.</p>
            <Button variant="link" className="px-0" onClick={() => importProject(JSON.stringify(createDemoProject()))}>Cargar plantilla de ejemplo</Button>
            <p className="mt-6 border-t pt-5 text-xs leading-relaxed text-muted-foreground">{desktop ? 'Guardar crea una carpeta para el libro. Abrir carpeta retoma un proyecto. Importar crea una copia independiente. La biblioteca local conserva el historial.' : 'Tus libros se guardan en este navegador.'} Conserva una copia independiente en formato .literactiva.</p>
          </aside>
        </div>
      </main>

      {word && <AlertDialog open onOpenChange={open => { if (!open) setWord(undefined); }}>
        <AlertDialogContent className="max-h-[90dvh] overflow-y-auto">
          <AlertDialogHeader>
            <AlertDialogTitle>Importar desde Word</AlertDialogTitle>
            <AlertDialogDescription>Se creará un libro independiente. El documento original quedará intacto.</AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-3 text-sm">
            <h3 className="font-display font-bold text-xl break-words">{word.project.title}</h3>
            <p>{word.project.pages.length} {word.project.pages.length === 1 ? 'escena' : 'escenas'} · {word.decisions} {word.decisions === 1 ? 'decisión' : 'decisiones'} · {word.images} {word.images === 1 ? 'imagen' : 'imágenes'}</p>
            <ol className="max-h-40 overflow-auto rounded-md border p-3 space-y-1">
              {word.project.pages.map(p => <li className="truncate" key={p.id}>#{p.number} {p.title}</li>)}
            </ol>
            {word.warnings.map(value => <p className="text-warning" key={value}>{value}</p>)}
            <p className="text-muted-foreground">Se usa «Título 1» para separar escenas. El formato se adapta al editor. Revisa imágenes, finales y enlaces en Validación.</p>
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => {
              if (!importProject(JSON.stringify(word.project))) toast({ title: 'No se pudo crear el proyecto', variant: 'destructive' });
            }}>Importar como proyecto</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>}
      <NewProjectModal open={showNewModal} onClose={() => setShowNewModal(false)} />

      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar proyecto?</AlertDialogTitle>
            <AlertDialogDescription>
              Se eliminarán «{deleting && libraryTitle(deleting)}», sus escenas y su historial de este navegador. Esta acción no se puede deshacer.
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
