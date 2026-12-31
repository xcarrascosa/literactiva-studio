import { sceneIndex, references } from '@/lib/sceneReferences';
import { choiceLabel, provisionalTitle, sceneLabel } from '@/lib/edition';
import type { Choice } from '@/types/project';
import { previewText } from '@/lib/web/assets';
import { useState, useRef, useEffect } from 'react';
import { useProjectStore } from '@/stores/ProjectProvider';
import { BookOpen, ArrowRight } from 'lucide-react';
import { cn } from '@/lib/utils';

export function PreviewPanel({ openEditor }: { openEditor: () => void }) {
  const { currentProject, selectedPageId, selectPage } = useProjectStore();
  const [currentPageId, setCurrentPageId] = useState<string | null>(null);

  const [trail, setTrail] = useState<string[]>([]);
  const top = useRef<HTMLDivElement>(null);
  useEffect(() => { top.current?.parentElement?.scrollTo(0, 0); }, [currentPageId]);
  if (!currentProject || currentProject.pages.length === 0) {
    return (
      <div className="flex items-center justify-center h-full text-muted-foreground text-base">
        No hay escenas para previsualizar
      </div>
    );
  }

  const activePage = currentPageId
    ? currentProject.pages.find(p => p.id === currentPageId)
    : null;

  const handleChoice = (choice: Choice) => {
    if (choice.targetPageId) {
      setTrail(previous => [...previous, currentPageId]);
      setCurrentPageId(choice.targetPageId);
    }
  };

  return (
    <div ref={top} className="max-w-2xl mx-auto py-8 px-5">
      {currentPageId && <div className="mb-6 flex flex-wrap items-center gap-4 text-sm text-primary">
        {trail.length > 0 && <button onClick={() => { setCurrentPageId(trail[trail.length - 1]); setTrail(trail.slice(0, -1)); }}>← Atrás</button>}
        <button onClick={() => { setCurrentPageId(null); setTrail([]); }}>Reiniciar</button>
        {activePage && <button className="ml-auto" onClick={() => { selectPage(activePage.id); openEditor(); }}>Editar escena #{activePage.number}</button>}
      </div>}
      {!activePage && (
        <div className="text-center mb-12 pb-10 border-b border-border">
          <BookOpen className="h-10 w-10 text-primary mx-auto mb-6" />
          <h1 className="text-4xl font-bold font-display mb-3">{currentProject.title}</h1>
          {currentProject.description && (
            <p className="text-muted-foreground italic mb-3 text-lg font-narrative">{currentProject.description}</p>
          )}
          <p className="text-base text-muted-foreground">por {currentProject.author || 'Anónimo'}</p>
          <button
            onClick={() => setCurrentPageId(currentProject.pages[0].id)}
            className="mt-8 px-8 py-3.5 rounded-lg bg-primary text-primary-foreground font-medium hover:bg-primary/90 transition-colors text-lg"
          >
            Comenzar la aventura
          </button>
          {selectedPageId && selectedPageId !== currentProject.pages[0].id &&
            <button className="mx-auto mt-5 block text-sm text-primary" onClick={() => setCurrentPageId(selectedPageId)}>Probar desde la escena seleccionada</button>}
        </div>
      )}

      {currentPageId && activePage && (
        <div className="animate-fade-in">
          {activePage.image?.position === 'before-title' && (
            <div className="mb-4">
              <img src={activePage.image.url} alt={activePage.image.alt || ''} className="w-full rounded-lg border border-border" style={{ objectFit: 'cover', maxHeight: '300px' }} />
            </div>
          )}
          {!activePage.unnumbered && !activePage.title && <h2 className="text-2xl font-display mb-6">{sceneLabel(currentProject,activePage.number)}</h2>}
          {activePage.title && (
            <h2 className="text-2xl font-bold font-display mb-6">{provisionalTitle(activePage) ? sceneLabel(currentProject,activePage.number) : activePage.title}</h2>
          )}
          {activePage.image?.position === 'after-title' && (
            <div className="mb-8">
              <img src={activePage.image.url} alt={activePage.image.alt || ''} className="w-full rounded-lg border border-border" style={{ objectFit: 'cover', maxHeight: '300px' }} />
            </div>
          )}
          <div
            className="font-narrative leading-relaxed text-foreground/90 mb-10 tiptap prose prose-invert prose-lg max-w-none"
            onClick={event => {
              const anchor = (event.target as Element).closest('a[data-scene-ref]');
              if (!anchor) return;
              event.preventDefault();
              setTrail(previous => [...previous, activePage.id]);
              setCurrentPageId(anchor.getAttribute('data-scene-ref'));
            }}
            dangerouslySetInnerHTML={{ __html: previewText(activePage.content, activePage.title, sceneIndex(currentProject.pages)) || '<p class="text-muted-foreground italic">(sin contenido)</p>' }}
          />
          {activePage.image?.position === 'end-of-text' && (
            <div className="mb-6">
              <img src={activePage.image.url} alt={activePage.image.alt || ''} className="w-full rounded-lg border border-border" style={{ objectFit: 'cover', maxHeight: '300px' }} />
            </div>
          )}

          {activePage.hint?.text.trim() && <details key={activePage.id} className="mb-5 text-primary">
            <summary className="cursor-pointer">{activePage.hint.label || 'Pista'}</summary>
            <p className="whitespace-pre-line text-foreground mt-3">{activePage.hint.text}</p>
          </details>}
          {activePage.isEnding ? (
            <div className="text-center py-6">
              <p className="text-primary font-narrative italic text-lg mb-4">— FIN —</p>
              <button
                onClick={() => { setCurrentPageId(null); setTrail([]); }}
                className="text-sm text-muted-foreground hover:text-foreground transition-colors underline"
              >
                Volver al inicio
              </button>
            </div>
          ) : (
            <div className="space-y-3.5">
              {activePage.choices.map(choice => (
                <button
                  key={choice.id}
                  onClick={() => handleChoice(choice)}
                  disabled={!currentProject.pages.some(p => p.id === choice.targetPageId)}
                  className={cn(
                    "w-full text-left px-5 py-4 rounded-lg border transition-all flex items-center gap-3",
                    choice.targetPageId
                      ? "border-border hover:border-primary/50 hover:bg-primary/5 cursor-pointer"
                      : "border-border/50 text-muted-foreground cursor-not-allowed opacity-50"
                  )}
                >
                  {activePage.choiceIcon ? <img src={activePage.choiceIcon} alt="" className="h-8 w-8 object-contain" /> : <ArrowRight className="h-4 w-4 shrink-0 text-primary" />}
                  <span className="text-base font-narrative">{choiceLabel(choice.text, currentProject.pages.find(p => p.id === choice.targetPageId)) || '(opción vacía)'}{!currentProject.pages.some(p => p.id === choice.targetPageId) && ' · Sin destino'}</span>
                </button>
              ))}
              {activePage.choices.length === 0 && !references(activePage.content).length && (
                <p className="text-sm text-muted-foreground italic">No hay opciones definidas.</p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
