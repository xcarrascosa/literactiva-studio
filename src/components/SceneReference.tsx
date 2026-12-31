import { Node } from '@tiptap/core';
import { useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from './ui/dialog';
import { Input } from './ui/input';
import { useProjectStore } from '@/stores/ProjectProvider';
import { searchScenes } from '@/lib/sceneSearch';
import type { BookPage } from '@/types/project';

// Atomic inline nodes prevent deleting just one digit of a reference.
export const SceneReference = Node.create({
  name: 'sceneReference',
  group: 'inline',
  inline: true,
  atom: true,
  addAttributes() {
    return {
      target: { default: '', parseHTML: el => el.getAttribute('data-scene-ref') },
      label: { default: '?', parseHTML: el => el.textContent },
    };
  },
  parseHTML() { return [{ tag: 'span[data-scene-ref]' }]; },
  renderHTML({ node }) {
    return ['span', { 'data-scene-ref': node.attrs.target }, String(node.attrs.label)];
  },
  renderText({ node }) { return String(node.attrs.label); },
});

export function ReferencePicker({ done }: { done: (scene?: BookPage) => void }) {
  const { currentProject } = useProjectStore();
  const [query, setQuery] = useState('');
  const [index, setIndex] = useState(0);
  const matches = searchScenes(currentProject.pages, query).filter(page => !page.unnumbered);
  return <Dialog open onOpenChange={open => { if (!open) done(); }}>
    <DialogContent onCloseAutoFocus={e => e.preventDefault()}>
      <DialogTitle>Enlazar a una escena</DialogTitle>
      <DialogDescription>Se insertará el número. Si barajas el libro, el enlace seguirá llevando a la misma escena.</DialogDescription>
      <Input type="search" autoFocus aria-label="Buscar destino" placeholder="Número, título o texto…" value={query}
        onChange={e => { setIndex(0); setQuery(e.target.value); }}
        onKeyDown={e => {
          if (!matches.length || e.nativeEvent.isComposing) return;
          if (e.key === 'Enter') { e.preventDefault(); done(matches[index]); }
          if (['ArrowDown', 'ArrowUp'].includes(e.key)) {
            e.preventDefault();
            const next = (index + (e.key === 'ArrowDown' ? 1 : -1) + matches.length) % matches.length;
            setIndex(next);
            document.getElementById('ref-option-' + next)?.scrollIntoView({ block: 'nearest' });
          }
        }} />
      <div className="max-h-[45dvh] overflow-y-auto">
        {!matches.length && <p className="text-sm text-muted-foreground">No se encontraron escenas.</p>}
        {matches.map((p, i) => <button key={p.id} id={'ref-option-' + i}
          className={'block w-full text-left px-3 py-2 rounded-md text-sm hover:bg-muted ' + (index === i ? 'bg-primary/10 text-primary' : '')}
          onClick={() => done(p)}>#{p.number} · {p.title}</button>)}
      </div>
    </DialogContent>
  </Dialog>;
}
