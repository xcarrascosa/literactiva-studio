import { provisionalTitle } from '@/lib/edition';
import { useProjectStore } from '@/stores/ProjectProvider';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { pageReferences, refreshReferences } from '@/lib/sceneReferences';
import { Copy, Plus, Trash2, ArrowUp, ArrowDown, ArrowRight, ImageIcon, X } from 'lucide-react';
import { BookPage, PageCategory, PageImage } from '@/types/project';
import { RichTextEditor } from '@/components/RichTextEditor';
import { memo, useState } from 'react';

const Destinations = memo(function Destinations({ pages }: { pages: BookPage[] }) {
  return <>{pages.map(p => <option key={p.id} value={p.id}>#{p.number} {p.title}</option>)}</>;
}, (prev, next) => prev.pages.length === next.pages.length && prev.pages.every((page, i) => {
  const other = next.pages[i];
  return page.id === other.id && page.number === other.number && page.title === other.title;
}));

export function PageEditor({ onExpand, onToggleList, focus }: { onExpand?: () => void; onToggleList?: () => void; focus?: boolean }) {
  const {
    currentProject, selectedPageId, updateCurrent, updatePage, deletePage,
    addChoice, updateChoice, deleteChoice, addPage, duplicatePage, selectPage,
  } = useProjectStore();
  const [showImageForm, setShowImageForm] = useState(false);
  const [imageUrl, setImageUrl] = useState('');

  if (!currentProject || !selectedPageId) return null;

  const page = currentProject.pages.find(p => p.id === selectedPageId);
  if (!page) return null;

  const otherPages = currentProject.pages.filter(p => p.id !== page.id);

  const duplicateNumber = otherPages.some(p => p.number === page.number);
  const numbers = new Set(currentProject.pages.map(p => p.number));
  let freeNumber = 1;
  if (duplicateNumber) while (numbers.has(freeNumber)) freeNumber++;

  const inlineCount = otherPages.reduce((n, p) => n + pageReferences(p).filter(id => id === page.id).length, 0);
  const incoming = otherPages.reduce((n, p) => n + p.choices.filter(c => c.targetPageId === page.id).length, 0);
  const move = (from: number, to: number) => {
    const choices = page.choices.slice();
    choices.splice(to, 0, ...choices.splice(from, 1));
    updatePage(page.id, { choices });
  };

  const handleCreateAndLink = (choiceId: string) => {
    addPage(page.position.x + 300, page.position.y + 200, { source: page.id, choice: choiceId });
  };

  const validateImage = (file: File): string | null => {
    const validTypes = ['image/jpeg', 'image/png'];
    if (!validTypes.includes(file.type)) {
      return `Formato no soportado: ${file.type}. Usa JPG o PNG.`;
    }
    if (file.size > 5 * 1024 * 1024) {
      return `La imagen es demasiado grande (${(file.size / 1024 / 1024).toFixed(1)} MB). Máximo 5 MB.`;
    }
    return null;
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const error = validateImage(file);
    if (error) { alert(error); e.target.value = ''; return; }
    const reader = new FileReader();
    reader.onload = (ev) => {
      updatePage(page.id, { image: { url: ev.target?.result as string, position: 'after-title' } });
    };
    reader.readAsDataURL(file);
    e.target.value = '';
    setShowImageForm(false);
  };

  const handleAddImage = () => {
    if (imageUrl.trim()) {
      updatePage(page.id, { image: { url: imageUrl.trim(), position: 'after-title' } });
      setImageUrl('');
      setShowImageForm(false);
    }
  };

  return (
    <div className={onExpand ? 'p-3 space-y-3' : 'p-4 sm:p-6 space-y-5 animate-fade-in max-w-3xl mx-auto'}>
      {/* Header */}
      <div className="flex flex-wrap items-center gap-1">
        <span className="font-mono text-xs text-muted-foreground mr-auto">{page.unnumbered ? 'Sin número' : 'Escena #' + page.number}</span>
        {onExpand && <Button variant="outline" size="sm" onClick={onExpand}>Escribir</Button>}
        {onToggleList && <Button variant="outline" size="sm" className="hidden md:flex" onClick={onToggleList}>{focus ? 'Mostrar lista' : 'Ocultar lista'}</Button>}
        <Button variant="ghost" size="sm" className="px-2" onClick={() => duplicatePage(page)}>
          <Copy className="h-3.5 w-3.5 mr-1" /> Duplicar
        </Button>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="ghost" size="icon" className="text-destructive h-8 w-8" aria-label="Eliminar escena" title="Eliminar escena">
              <Trash2 className="h-4 w-4" />
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>¿Eliminar la escena #{page.number} «{page.title}»?</AlertDialogTitle>
              <AlertDialogDescription>
                {inlineCount > 0 && 'Referencias del texto que se quedarán sin destino: ' + inlineCount + '. '}
                {incoming > 0 && 'Decisiones que se quedarán sin destino: ' + incoming + '. '}
                {page === currentProject.pages[0] && otherPages.length > 0 && 'La aventura comenzará en la escena #' + otherPages[0].number + '. '}
                Puedes deshacerlo mientras el proyecto siga abierto.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter><AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction onClick={() => deletePage(page.id)}>Eliminar escena</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>

      {duplicateNumber && <div className="rounded border border-destructive p-3 text-sm space-y-2">
        <p>Otra escena también tiene el número {page.number}. Puedes cambiar el de esta escena sin perder sus enlaces.</p>
        <Button size="sm" variant="outline" onClick={() => updateCurrent(book => ({
          ...book, pages: refreshReferences(book.pages.map(p => p.id !== page.id ? p : {
            ...p, number: freeNumber, title: provisionalTitle(p) ? 'Escena ' + freeNumber : p.title,
          })),
        }))}>Asignar el número {freeNumber}</Button>
      </div>}

      {/* Title */}
      <div className="space-y-3">
        <Label htmlFor="scene-title" className="text-base font-display">Título</Label>
        <Input
          id="scene-title" value={page.title}
          onChange={e => updatePage(page.id, { title: e.target.value })}
          className="h-12 text-xl font-display"
          placeholder="Título de la escena"
        />
        {!page.unnumbered && provisionalTitle(page) && <p className="text-xs text-muted-foreground">
          Título provisional. Al exportar se usará la numeración elegida. Escribe un título para añadirlo al número.
        </p>}
      </div>

      {/* Page Image */}
      {page.image && (
        <details key={'art-' + page.id} className="space-y-2">
          <summary className="cursor-pointer rounded-md bg-muted/50 px-2 py-1 text-sm">
            <img className="inline-block w-10 h-10 rounded object-cover mx-2" src={page.image.url} alt="" />
            Ajustar ilustración
          </summary>
          <div className="flex items-center justify-between">
            <Label className="text-sm">Imagen</Label>
            <Button variant="ghost" size="sm" className="h-7 text-sm text-destructive" onClick={() => updatePage(page.id, { image: null })}>
              <X className="h-3.5 w-3.5 mr-1" /> Quitar
            </Button>
          </div>
          <img src={page.image.url} alt={page.image.alt || ''} className="w-full max-h-48 object-contain" />
          <Label htmlFor="image-alt">Texto alternativo</Label>
          <Input id="image-alt" value={page.image.alt ?? ''} placeholder="Déjalo vacío si la imagen es decorativa"
            onChange={e => updatePage(page.id, { image: { ...page.image!, alt: e.target.value } })} />
          <Select
            value={page.image.position}
            onValueChange={v => updatePage(page.id, { image: { ...page.image!, position: v as PageImage['position'] } })}
          >
            <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="before-title">Antes del título</SelectItem>
              <SelectItem value="after-title">Después del título</SelectItem>
              <SelectItem value="end-of-text">Al final del texto</SelectItem>
            </SelectContent>
          </Select>
        </details>
      )}

      {!page.image && !showImageForm && (
        <Button variant="outline" size="sm" className="h-8 text-sm gap-1.5" onClick={() => setShowImageForm(true)}>
          <ImageIcon className="h-3.5 w-3.5" /> Ilustración de escena
        </Button>
      )}

      {showImageForm && !page.image && (
        <div className="rounded-lg border border-border bg-muted/30 p-3 space-y-2">
          <div className="flex gap-2">
            <Input data-local-undo value={imageUrl} onChange={e => setImageUrl(e.target.value)} placeholder="URL de la imagen" className="h-8 text-sm flex-1 min-w-0 [&>span]:truncate" />
            <Button size="sm" className="h-8 text-sm" onClick={handleAddImage} disabled={!imageUrl.trim()}>Añadir</Button>
          </div>
          <div className="flex gap-2">
            <label className="cursor-pointer text-sm text-primary hover:underline flex items-center gap-1">
              <ImageIcon className="h-3.5 w-3.5" /> Subir archivo
              <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
            </label>
            <Button variant="ghost" size="sm" className="h-7 text-sm ml-auto" onClick={() => setShowImageForm(false)}>Cancelar</Button>
          </div>
        </div>
      )}

      {/* Rich Text Content */}
      <div className="space-y-3">
        <Label className="text-base font-display">Contenido</Label>
        <RichTextEditor key={page.id} allowReferences
          content={page.content}
          onChange={html => updatePage(page.id, { content: html })}
          placeholder="Escribe el contenido de esta escena..."
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <label className="text-sm space-y-2">Categoría
          <select aria-label="Categoría" className="block h-9 w-full text-sm bg-background rounded-md border px-2"
            value={page.isEnding ? (page.category === 'death' ? 'death' : page.category === 'checkpoint' ? 'lastCheckpoint' : 'ending') : page.category === 'checkpoint' ? 'checkpoint' : 'normal'}
            onChange={e => {
              const value = e.target.value;
              updatePage(page.id, { category: value === 'lastCheckpoint' ? 'checkpoint' : value as PageCategory,
                isEnding: ['death', 'ending', 'lastCheckpoint'].includes(value) });
            }}>
            <option value="normal">Normal</option>
            <option value="ending">Final</option>
            <option value="death">Muerte</option>
            <option value="checkpoint">Checkpoint</option>
            <option value="lastCheckpoint">Continuará (fin)</option>
          </select>
        </label>
        <label className="text-sm space-y-2">Estado
          <select aria-label="Estado de la escena" className="block h-9 w-full text-sm bg-background rounded-md border px-2"
            value={page.reviewed ? 'reviewed' : 'draft'} onChange={e => updatePage(page.id, { reviewed: e.target.value === 'reviewed' })}>
            <option value="draft">Borrador</option>
            <option value="reviewed">Revisada</option>
          </select>
        </label>
      </div>
      {page.category === 'checkpoint' && !page.isEnding && <p className="text-sm text-muted-foreground">Checkpoint destaca esta escena en el mapa. No guarda la partida.</p>}
      <details className="text-sm space-y-2" key={'notes-' + page.id}>
        <summary className="cursor-pointer font-medium">Zona y notas del autor{page.zone ? ' · ' + page.zone : ''}{page.notes ? ' · Con notas' : ''}</summary>
        <Label htmlFor="zone" className="block">Capítulo o zona del mapa</Label>
        <Input id="zone" list="zones" value={page.zone || ''} onChange={e => updatePage(page.id, { zone: e.target.value })} />
        <datalist id="zones">{[...new Set(otherPages.map(p => p.zone).filter(Boolean))].map(z => <option key={z}>{z}</option>)}</datalist>
        <Label className="block" htmlFor="notes">Notas privadas</Label>
        <textarea id="notes" className="w-full bg-background rounded-md border p-3" rows={4} value={page.notes || ''}
          onChange={e => updatePage(page.id, { notes: e.target.value })} />
        <p className="text-muted-foreground">Solo para la edición. Las notas se guardan en la biblioteca, en .literactiva y en JSON. Se excluyen del libro publicado y de Word.</p>
      </details>
      <Separator />

      <details className="text-sm space-y-3" key={'extras-' + page.id}>
        <summary className="cursor-pointer font-medium">Pistas y presentación{page.hint?.text ? ' · Con pista' : ''}</summary>
        <label className="flex items-center gap-2">
          <input type="checkbox" className="accent-primary" checked={!!page.unnumbered}
            onChange={e => updatePage(page.id, { unnumbered: e.target.checked, pinned: undefined })} />
          Página sin número (prólogo, reglas o interludio)
        </label>
        <p className="text-muted-foreground">Al barajar, estas páginas mantienen su posición. Usa un título para identificarlas.</p>
        <Label className="block" htmlFor="hint-label">Título de la pista</Label>
        <Input id="hint-label" placeholder="Pista" value={page.hint?.label ?? ''}
          onChange={e => updatePage(page.id, { hint: { label: e.target.value, text: page.hint?.text ?? '' } })} />
        <Label className="block" htmlFor="hint-text">Pista opcional para el lector</Label>
        <textarea id="hint-text" className="w-full bg-background rounded-md border p-3" rows={3}
          value={page.hint?.text ?? ''} placeholder="Déjala vacía si no hay pista."
          onChange={e => updatePage(page.id, { hint: { label: page.hint?.label ?? '', text: e.target.value } })} />
        <p className="text-muted-foreground">En la web el lector puede desplegarla. En EPUB y PDF tendrá enlaces de ida y vuelta.</p>
        <label className="block">Icono de las decisiones
          <input type="file" className="block w-full mt-2" accept="image/gif,image/png,image/jpeg,image/webp" onChange={e => {
            const file = e.target.files?.[0];
            if (!file) return;
            if (file.size > 1024 * 1024 || !/^image\/(gif|png|jpeg|webp)$/.test(file.type)) return alert('Elige una imagen de hasta 1 MB.');
            const reader = new FileReader();
            reader.onload = () => updatePage(page.id, { choiceIcon: String(reader.result) });
            reader.readAsDataURL(file);
            e.target.value = '';
          }} />
        </label>
        {page.choiceIcon && <Button variant="outline" size="sm" onClick={() => updatePage(page.id, { choiceIcon: undefined })}>
          <img alt="" className="w-6 h-6 mr-2 object-contain" src={page.choiceIcon} /> Quitar icono
        </Button>}
      </details>
      {/* Choices */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <Label className="text-sm font-semibold">Decisiones</Label>
          <Button
            variant="ghost" size="sm" className="h-8 text-sm gap-1.5"
            onClick={() => addChoice(page.id)}
            disabled={page.isEnding}
          >
            <Plus className="h-3.5 w-3.5" /> Añadir
          </Button>
        </div>

        {page.isEnding && (
          <p className="text-sm text-muted-foreground italic">{page.choices.length ? 'Las decisiones quedan desactivadas en los finales. Cambia a Normal o Checkpoint para recuperarlas.' : 'La aventura termina en esta escena.'}</p>
        )}

        {!page.isEnding && !!page.choices.length && <p className="text-xs text-muted-foreground">
          Escribe <code>{'{n}'}</code> para incluir el número del destino en el texto de una decisión. Se actualizará al barajar.
        </p>}
        {!page.isEnding && page.choices.map((choice, i) => (
          <div key={choice.id} className="rounded-lg border border-border bg-surface p-3 space-y-2">
            <div className="flex items-start gap-2">
              {page.choices.length > 1 && <div className="flex flex-col">
                <Button size="icon" variant="ghost" className="h-8 w-7" disabled={!i} aria-label={'Subir decisión ' + (i+1)} onClick={() => move(i,i-1)}><ArrowUp /></Button>
                <Button size="icon" variant="ghost" className="h-8 w-7" disabled={i === page.choices.length - 1} aria-label={'Bajar decisión ' + (i+1)} onClick={() => move(i,i+1)}><ArrowDown /></Button>
              </div>}
              <div className="flex-1 min-w-0 space-y-2">
                <Input
                  aria-label={'Decisión ' + (i+1)}
                  value={choice.text}
                  onChange={e => updateChoice(page.id, choice.id, { text: e.target.value })}
                  placeholder={`Opción ${i + 1}: "Ir al norte..."`}
                  className="h-8 text-sm"
                />
                <div className="flex items-center gap-2">
                  <ArrowRight className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                  <select value={choice.targetPageId || ''} aria-label={'Destino de la decisión ' + (i+1)}
                    className="h-8 text-sm flex-1 min-w-0 bg-background border rounded-md px-2"
                    onChange={e => updateChoice(page.id, choice.id, { targetPageId: e.target.value || null })}>
                    <option value="">Sin destino</option>
                    <Destinations pages={otherPages} />
                  </select>
                  {choice.targetPageId && otherPages.some(p => p.id === choice.targetPageId) && (
                    <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0"
                      title="Ir a la escena de destino" onClick={() => selectPage(choice.targetPageId)}>
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  )}
                  <Button
                    variant="ghost" size="icon" className="h-8 w-8 shrink-0"
                    title="Crear nueva escena y enlazar"
                    onClick={() => handleCreateAndLink(choice.id)}
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
              <Button
                variant="ghost" size="icon"
                className="h-7 w-7 text-destructive hover:text-destructive shrink-0"
                aria-label={'Eliminar decisión ' + (i+1)}
                onClick={() => deleteChoice(page.id, choice.id)}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
