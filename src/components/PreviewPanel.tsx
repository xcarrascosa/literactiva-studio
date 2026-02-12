import { useState, useMemo } from 'react';
import { useProjectStore } from '@/stores/ProjectProvider';
import { BookOpen, ArrowRight } from 'lucide-react';
import { cn } from '@/lib/utils';

export function PreviewPanel() {
  const { currentProject } = useProjectStore();
  const [currentPageId, setCurrentPageId] = useState<string | null>(null);

  if (!currentProject || currentProject.pages.length === 0) {
    return (
      <div className="flex items-center justify-center h-full text-muted-foreground text-sm">
        No hay páginas para previsualizar
      </div>
    );
  }

  const activePage = currentPageId
    ? currentProject.pages.find(p => p.id === currentPageId)
    : currentProject.pages[0];

  if (!activePage) return null;

  return (
    <div className="max-w-2xl mx-auto py-10 px-6">
      {!currentPageId && (
        <div className="text-center mb-10 pb-8 border-b border-border">
          <BookOpen className="h-8 w-8 text-primary mx-auto mb-4" />
          <h1 className="text-2xl font-bold font-narrative mb-2">{currentProject.title}</h1>
          {currentProject.description && (
            <p className="text-muted-foreground italic mb-2">{currentProject.description}</p>
          )}
          <p className="text-sm text-muted-foreground">por {currentProject.author || 'Anónimo'}</p>
          <button
            onClick={() => setCurrentPageId(currentProject.pages[0].id)}
            className="mt-6 px-6 py-3 rounded-lg bg-primary text-primary-foreground font-medium hover:bg-primary/90 transition-colors"
          >
            Comenzar la aventura
          </button>
        </div>
      )}

      {currentPageId && (
        <div className="animate-fade-in">
          <div className="text-xs text-muted-foreground mb-2">Página {activePage.number}</div>
          {activePage.title && (
            <h2 className="text-xl font-bold font-narrative mb-4">{activePage.title}</h2>
          )}
          <div className="font-narrative leading-relaxed text-foreground/90 whitespace-pre-wrap mb-8">
            {activePage.content || <span className="text-muted-foreground italic">(sin contenido)</span>}
          </div>

          {activePage.isEnding ? (
            <div className="text-center py-6">
              <p className="text-primary font-narrative italic text-lg mb-4">— FIN —</p>
              <button
                onClick={() => setCurrentPageId(null)}
                className="text-sm text-muted-foreground hover:text-foreground transition-colors underline"
              >
                Volver al inicio
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {activePage.choices.map(choice => (
                <button
                  key={choice.id}
                  onClick={() => choice.targetPageId && setCurrentPageId(choice.targetPageId)}
                  disabled={!choice.targetPageId}
                  className={cn(
                    "w-full text-left px-4 py-3 rounded-lg border transition-all flex items-center gap-3",
                    choice.targetPageId
                      ? "border-border hover:border-primary/50 hover:bg-primary/5 cursor-pointer"
                      : "border-border/50 text-muted-foreground cursor-not-allowed opacity-50"
                  )}
                >
                  <ArrowRight className="h-4 w-4 shrink-0 text-primary" />
                  <span className="text-sm">{choice.text || '(opción vacía)'}</span>
                </button>
              ))}
              {activePage.choices.length === 0 && (
                <p className="text-sm text-muted-foreground italic">No hay opciones definidas para esta página.</p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
