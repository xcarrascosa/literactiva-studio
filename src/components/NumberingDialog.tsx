import { writtenReferences } from '@/lib/writtenReferences';
import { useMemo, useState } from 'react';
import { Shuffle } from 'lucide-react';
import { useProjectStore } from '@/stores/ProjectProvider';
import { distribute, numberingError, renumber, setOpening, type Slot } from '@/lib/numbering';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from './ui/dialog';
import { Button } from './ui/button';
import { Input } from './ui/input';

export function NumberingDialog({ close }: { close: () => void }) {
  const { currentProject: book, updateCurrent } = useProjectStore();
  const numbered = book.pages.filter(p => !p.unnumbered);
  const [slots, setSlots] = useState<Slot[]>(() => numbered.map(({ id, number, pinned }, i) =>
    ({ id, number, pinned: i > 0 && pinned })));
  const [prefix, setPrefix] = useState(book.settings.prefix ?? 'Escena');
  const { suggestions } = useMemo(() => writtenReferences(book.pages), [book.pages]);
  const [approved, setApproved] = useState(new Set<string>());
  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState(false);
  const pages = new Map(book.pages.map(p => [p.id, p]));
  const changed = slots.filter(s => s.number !== pages.get(s.id).number).length;
  const applyPlan = changed > 0 || slots.some(s => !!s.pinned !== !!pages.get(s.id).pinned) || slots[0]?.id !== numbered[0]?.id;
  const error = applyPlan ? numberingError(slots) : '';
  const count = slots.slice(1).filter(s => !s.pinned).length;
  const distributeNumbers = (shuffle: boolean) => {
    setSlots(distribute(slots, shuffle));
    setExpanded(true);
    setQuery('');
  };
  function apply() {
    updateCurrent(current => {
      if (current.id !== book.id) return current;
      const linked = approved.size ? { ...current, pages: writtenReferences(current.pages, approved).pages } : current;
      const next = applyPlan ? renumber(linked, slots) : linked;
      if (prefix === (current.settings.prefix ?? 'Escena')) return next;
      return { ...next, settings: { ...next.settings, prefix } };
    });
    close();
  }
  return <Dialog open onOpenChange={open => { if (!open) close(); }}>
    <DialogContent className="max-w-xl max-h-[92dvh] overflow-y-auto">
      <DialogTitle>Numeración de escenas</DialogTitle>
      <DialogDescription>Se aplica a todas las ediciones. Deja el prefijo vacío para mostrar solo el número.</DialogDescription>
      <div className="flex items-center gap-3 text-sm">
        <label htmlFor="prefix">Prefijo de escena</label>
        <Input id="prefix" placeholder="Solo números" maxLength={24} className="flex-1 min-w-0"
          value={prefix} onChange={e => setPrefix(e.target.value)} />
        <span className="max-w-[35%] truncate">{prefix.trim()} 12</span>
      </div>
      {numbered.length < book.pages.length && <p className="text-sm text-muted-foreground">Las páginas sin número conservan su posición. El inicio de la parte numerada ocupa el 1.</p>}
      {slots.length > 0 && <>
        <label className="text-sm space-y-1">Escena inicial
          <select className="block h-10 w-full rounded-md border bg-background px-2" value={slots[0].id}
            onChange={e => { setSlots(setOpening(slots, e.target.value)); setExpanded(true); }}>
            {slots.map(s => <option key={s.id} value={s.id} disabled={s.pinned}>#{pages.get(s.id).number} {pages.get(s.id).title}{s.pinned ? ' · Fijada' : ''}</option>)}
          </select>
        </label>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={() => distributeNumbers(true)} disabled={count < 2}><Shuffle className="w-4 mr-2" />Barajar</Button>
          <Button size="sm" variant="outline" onClick={() => distributeNumbers(false)}>Renumerar en orden</Button>
          <Button size="sm" variant="ghost" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>{expanded ? 'Ocultar lista' : 'Fijar o cambiar números'}</Button>
        </div>
        <p className="text-sm text-muted-foreground">El inicio ocupa el 1. Los números fijados se conservan. Se actualizan las decisiones y las referencias creadas con @. Revisa los números escritos a mano.</p>
        {suggestions.length > 0 && <details className="text-sm space-y-2">
          <summary className="cursor-pointer text-primary">Revisar posibles referencias escritas a mano ({suggestions.length})</summary>
          <p>Marca las que quieras convertir en enlaces antes de aplicar la numeración. Las demás se conservarán tal como están.</p>
          <div className="max-h-40 overflow-auto">
            {suggestions.map(({ key, source, target, context }) => <label key={key} className="flex items-start gap-2 py-2 border-b">
              <input className="mt-1 accent-primary" type="checkbox" checked={approved.has(key)} onChange={event => {
                const next = new Set(approved);
                if (event.target.checked) next.add(key);
                else next.delete(key);
                setApproved(next);
              }} />
              <span>#{source} · «{context}» → #{target.number} {target.title}</span>
            </label>)}
          </div>
        </details>}
        {expanded && <>
          <Input type="search" aria-label="Filtrar escenas" placeholder="Buscar por número anterior o título" value={query} onChange={e => setQuery(e.target.value)} />
          <div className="max-h-[30dvh] overflow-y-auto border rounded-md text-sm">
            <div className="sticky top-0 bg-muted flex gap-2 py-2 px-3 font-medium"><span className="flex-1">Antes</span><span className="w-20">Nuevo</span><span>Fijar</span></div>
            {slots.map((s, i) => {
              const page = pages.get(s.id);
              if (query && !('#' + page.number + ' ' + page.title).toLowerCase().includes(query.toLowerCase())) return null;
              const name = '#' + page.number + ' ' + page.title;
              return <div key={s.id} className="flex gap-2 px-3 py-1 border-t items-center">
                <span title={name} className="flex-1 truncate">{name}</span>
                <Input type="number" min={1} className="w-20 h-8" aria-label={'Nuevo número de ' + name}
                  disabled={i === 0 || s.pinned} value={s.number || ''}
                  onChange={e => setSlots(slots.map(a => a === s ? { ...s, number: Number(e.target.value) } : a))} />
                <input type="checkbox" className="mx-1 w-4 h-4 accent-primary" aria-label={'Fijar ' + name}
                  disabled={i === 0} checked={i === 0 || !!s.pinned}
                  onChange={() => setSlots(slots.map(a => a === s ? { ...s, pinned: !s.pinned } : a))} />
              </div>;
            })}
          </div>
        </>}
      </>}
      <p role="status" className={error ? 'text-sm text-destructive' : 'text-sm text-muted-foreground'}>
        {error || (changed ? 'Cambiarán ' + changed + ' números. Puedes deshacer los cambios juntos.' : 'Los cambios se aplicarán al pulsar Hecho.')}
      </p>
      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={close}>Cancelar</Button>
        <Button disabled={!!error} onClick={apply}>Hecho</Button>
      </div>
    </DialogContent>
  </Dialog>;
}
