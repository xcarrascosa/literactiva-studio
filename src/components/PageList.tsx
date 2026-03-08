import { useProjectStore } from '@/stores/ProjectProvider';
import { Plus, Home, Flag, Skull, Bookmark } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const categoryIcons = {
  normal: null,
  ending: <Flag className="h-3 w-3 text-success" />,
  death: <Skull className="h-3 w-3 text-destructive" />,
  checkpoint: <Bookmark className="h-3 w-3 text-warning" />,
};

export function PageList() {
  const { currentProject, selectedPageId, selectPage, addPage } = useProjectStore();

  if (!currentProject) return null;

  return (
    <div className="p-3 space-y-1">
      <div className="flex items-center justify-between mb-3">
        <span className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">Escenas</span>
        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => addPage()}>
          <Plus className="h-3.5 w-3.5" />
        </Button>
      </div>

      {currentProject.pages.map((page, i) => (
        <button
          key={page.id}
          onClick={() => selectPage(page.id)}
          className={cn(
            "w-full text-left px-3 py-2.5 rounded-md text-sm transition-all flex items-center gap-2",
            selectedPageId === page.id
              ? "bg-primary/10 text-primary"
              : "text-foreground/80 hover:bg-muted"
          )}
        >
          {i === 0 && <Home className="h-3.5 w-3.5 text-primary shrink-0" />}
          {categoryIcons[page.category]}
          <span className="font-mono text-xs text-muted-foreground shrink-0">#{page.number}</span>
          <span className="truncate">{page.title}</span>
          <span className="ml-auto text-xs text-muted-foreground">{page.choices.length}→</span>
        </button>
      ))}
    </div>
  );
}
