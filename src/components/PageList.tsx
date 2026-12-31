import { memo, useState } from 'react';
import { Input } from '@/components/ui/input';
import { searchScenes } from '@/lib/sceneSearch';
import { useSceneOverview } from '@/hooks/useSceneOverview';
import { Plus, Home, Flag, Skull, Bookmark } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const categoryIcons = {
  normal: null,
  ending: <Flag className="h-3 w-3 text-success" />,
  death: <Skull className="h-3 w-3 text-destructive" />,
  checkpoint: <Bookmark className="h-3 w-3 text-warning" />,
};

export function PageList({ onPick }: { onPick: () => void }) {
  const overview = useSceneOverview();
  return <ListContent {...overview} onPick={onPick} />;
}

const ListContent = memo(function ListContent({ pages, selectedPageId, actions: { selectPage, addPage }, onPick }:
  ReturnType<typeof useSceneOverview> & { onPick: () => void }) {
  const [filter, setFilter] = useState('all');

  const [query, setQuery] = useState('');


  const results = searchScenes(pages, query).filter(page => filter === 'all' || !!page.reviewed === (filter === 'reviewed'));
  return (
    <div className="p-3 space-y-1">
      <div className="flex items-center justify-between mb-3">
        <span className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">Escenas</span>
        <Button variant="ghost" size="icon" className="h-7 w-7" aria-label="Añadir escena" onClick={() => { setQuery(''); setFilter('all'); addPage(); onPick(); }}>
          <Plus className="h-3.5 w-3.5" />
        </Button>
      </div>

      <Input type="search" data-local-undo aria-label="Buscar escenas" placeholder="Número, título o texto…"
        value={query} onChange={event => setQuery(event.target.value)} />
      <select aria-label="Estado de revisión" className="w-full rounded-md border bg-background p-2 text-sm" value={filter} onChange={e => setFilter(e.target.value)}>
        <option value="all">Todos los estados</option><option value="draft">Borradores</option><option value="reviewed">Revisadas</option>
      </select>
      {query && <p className="px-1 py-2 text-xs text-muted-foreground" role="status">{results.length} de {pages.length} escenas</p>}
      {results.map(page => (
        <button
          key={page.id}
          onClick={() => { selectPage(page.id); onPick(); }}
          className={cn(
            "w-full text-left px-3 py-2.5 rounded-md text-sm transition-all flex items-center gap-2",
            selectedPageId === page.id
              ? "bg-primary/10 text-primary"
              : "text-foreground/80 hover:bg-muted"
          )}
        >
          {page === pages[0] && <Home className="h-3.5 w-3.5 text-primary shrink-0" />}
          {categoryIcons[page.category]}
          <span className="font-mono text-xs text-muted-foreground shrink-0">{page.unnumbered ? '§' : '#' + page.number}</span>
          <span className="truncate">{page.title}{page.reviewed && <span className="text-primary" title="Revisada"> ✓</span>}</span>
          <span className="ml-auto text-xs text-muted-foreground">{page.isEnding ? 'Fin' : page.choices.length + '→'}</span>
        </button>
      ))}
    </div>
  );
});
