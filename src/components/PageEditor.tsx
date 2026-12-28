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
import { Switch } from '@/components/ui/switch';
import { Copy, Plus, Trash2, ArrowUp, ArrowDown, ArrowRight, ImageIcon, X } from 'lucide-react';
import { PageCategory, PageImage } from '@/types/project';
import { RichTextEditor } from '@/components/RichTextEditor';
import { useState } from 'react';

export function PageEditor({ onExpand, onToggleList, focus }: { onExpand?: () => void; onToggleList?: () => void; focus?: boolean }) {
  const {
    currentProject, selectedPageId, updatePage, deletePage,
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
    <div className="p-4 sm:p-6 space-y-5 animate-fade-in max-w-3xl mx-auto">
      {/* Header */}
      <div className="flex flex-wrap items-center gap-1">
        <span className="font-mono text-xs text-muted-foreground mr-auto">Escena #{page.number}</span>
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
        <Button size="sm" variant="outline" onClick={() => updatePage(page.id, {
          number: freeNumber,
          ...(provisionalTitle(page) ? { title: 'Escena ' + freeNumber, titleEdited: false } : {}),
        })}>Asignar el número {freeNumber}</Button>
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
        {provisionalTitle(page) && <p className="text-xs text-muted-foreground">
          Título provisional. Al exportar se usará la numeración elegida. Escribe un título para añadirlo al número.
        </p>}
      </div>

      {/* Page Image */}
      {page.image && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label className="text-sm">Imagen</Label>
            <Button variant="ghost" size="sm" className="h-7 text-sm text-destructive" onClick={() => updatePage(page.id, { image: null })}>
              <X className="h-3.5 w-3.5 mr-1" /> Quitar
            </Button>
          </div>
          <div className="rounded-lg overflow-hidden border border-border">
            <img src={page.image.url} alt={page.image.alt || ''} className="w-full max-h-40 object-cover" />
          </div>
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
        </div>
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
        <RichTextEditor
          content={page.content}
          onChange={html => updatePage(page.id, { content: html })}
          placeholder="Escribe el contenido de esta escena..."
        />
      </div>

      {/* Category & Ending */}
      <div className="flex items-center gap-4">
        <div className="space-y-2 flex-1">
          <Label className="text-sm">Categoría</Label>
          <Select
            value={page.category}
            onValueChange={v => updatePage(page.id, { category: v as PageCategory,
              isEnding: v === 'death' || v === 'ending' })}
          >
            <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="normal">Normal</SelectItem>
              <SelectItem value="ending">Final</SelectItem>
              <SelectItem value="death">Muerte</SelectItem>
              <SelectItem value="checkpoint">Checkpoint</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-center gap-2 pt-6">
          <Switch
            checked={page.isEnding}
            onCheckedChange={v => updatePage(page.id, { isEnding: v,
              category: page.category === 'checkpoint' ? 'checkpoint' : v ? 'ending' : 'normal' })}
            id="ending"
          />
          <Label htmlFor="ending" className="text-sm">Fin</Label>
        </div>
      </div>

      <Separator />

      {page.category === 'checkpoint' && <p className="text-sm text-muted-foreground">Checkpoint destaca esta escena en el mapa. No guarda la partida. Activa Fin solo si aquí termina la ruta.</p>}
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
          <p className="text-sm text-muted-foreground italic">{page.choices.length ? 'Las decisiones quedan desactivadas en los finales. Desmarca Fin para recuperarlas.' : 'La aventura termina en esta escena.'}</p>
        )}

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
                  <Select
                    value={choice.targetPageId || '_none'}
                    onValueChange={v => updateChoice(page.id, choice.id, { targetPageId: v === '_none' ? null : v })}
                  >
                    <SelectTrigger aria-label={'Destino de la decisión ' + (i+1)} className="h-8 text-sm flex-1 min-w-0 [&>span]:truncate">
                      <SelectValue placeholder="Destino..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="_none">Sin destino</SelectItem>
                      {otherPages.map(p => (
                        <SelectItem key={p.id} value={p.id}>#{p.number} {p.title}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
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
