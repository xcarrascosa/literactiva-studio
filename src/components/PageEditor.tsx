import { useProjectStore } from '@/stores/ProjectProvider';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Switch } from '@/components/ui/switch';
import { Plus, Trash2, GripVertical, ArrowRight, ImageIcon, X } from 'lucide-react';
import { PageCategory } from '@/types/project';
import { ChoiceConditionsEditor } from '@/components/ChoiceConditionsEditor';
import { RichTextEditor } from '@/components/RichTextEditor';
import { useState } from 'react';

export function PageEditor() {
  const {
    currentProject, selectedPageId, updatePage, deletePage,
    addChoice, updateChoice, deleteChoice, addPage,
  } = useProjectStore();
  const [showImageForm, setShowImageForm] = useState(false);
  const [imageUrl, setImageUrl] = useState('');

  if (!currentProject || !selectedPageId) return null;

  const page = currentProject.pages.find(p => p.id === selectedPageId);
  if (!page) return null;

  const otherPages = currentProject.pages.filter(p => p.id !== page.id);

  const handleCreateAndLink = (choiceId: string) => {
    const newPage = addPage(page.position.x + 300, page.position.y + 200);
    updateChoice(page.id, choiceId, { targetPageId: newPage.id });
  };

  const handleAddImage = () => {
    if (imageUrl.trim()) {
      updatePage(page.id, { image: { url: imageUrl.trim(), position: 'top' } });
      setImageUrl('');
      setShowImageForm(false);
    }
  };

  const validateImage = (file: File): string | null => {
    const validTypes = ['image/jpeg', 'image/png'];
    if (!validTypes.includes(file.type)) {
      return `Formato no soportado: ${file.type}. Usa JPG o PNG.`;
    }
    const maxSizeMB = 5;
    if (file.size > maxSizeMB * 1024 * 1024) {
      return `La imagen es demasiado grande (${(file.size / 1024 / 1024).toFixed(1)} MB). El máximo recomendado es ${maxSizeMB} MB.`;
    }
    const minSize = 10 * 1024; // 10KB
    if (file.size < minSize) {
      return `La imagen es demasiado pequeña (${(file.size / 1024).toFixed(0)} KB). Puede que no tenga suficiente resolución.`;
    }
    return null;
  };

  const validateImageUrl = (url: string): string | null => {
    const ext = url.split('?')[0].split('.').pop()?.toLowerCase();
    if (ext && !['jpg', 'jpeg', 'png'].includes(ext)) {
      return `El formato de imagen podría no ser compatible. Se recomienda JPG o PNG.`;
    }
    return null;
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const error = validateImage(file);
    if (error) {
      alert(error);
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      updatePage(page.id, { image: { url: ev.target?.result as string, position: 'top' } });
    };
    reader.readAsDataURL(file);
    e.target.value = '';
    setShowImageForm(false);
  };

  const handleAddImage = () => {
    if (imageUrl.trim()) {
      const warning = validateImageUrl(imageUrl.trim());
      if (warning) {
        if (!confirm(warning + '\n\n¿Continuar de todos modos?')) return;
      }
      updatePage(page.id, { image: { url: imageUrl.trim(), position: 'top' } });
      setImageUrl('');
      setShowImageForm(false);
    }
  };

  return (
    <div className="p-5 space-y-5 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <span className="font-mono text-xs text-muted-foreground">Escena #{page.number}</span>
        <Button
          variant="ghost" size="sm"
          className="text-destructive hover:text-destructive h-7 text-xs"
          onClick={() => deletePage(page.id)}
        >
          <Trash2 className="h-3 w-3 mr-1" /> Eliminar
        </Button>
      </div>

      {/* Title */}
      <div className="space-y-1.5">
        <Label className="text-xs">Título</Label>
        <Input
          value={page.title}
          onChange={e => updatePage(page.id, { title: e.target.value })}
          className="h-8 text-sm"
          placeholder="Título de la escena"
        />
      </div>

      {/* Page Image */}
      {page.image && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label className="text-xs">Imagen</Label>
            <Button variant="ghost" size="sm" className="h-6 text-xs text-destructive" onClick={() => updatePage(page.id, { image: null })}>
              <X className="h-3 w-3 mr-1" /> Quitar
            </Button>
          </div>
          <div className="rounded-lg overflow-hidden border border-border">
            <img src={page.image.url} alt="" className="w-full max-h-40 object-cover" />
          </div>
          <Select
            value={page.image.position}
            onValueChange={v => updatePage(page.id, { image: { ...page.image!, position: v as any } })}
          >
            <SelectTrigger className="h-7 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="top">Arriba</SelectItem>
              <SelectItem value="center">Centro</SelectItem>
              <SelectItem value="bottom">Abajo</SelectItem>
            </SelectContent>
          </Select>
        </div>
      )}

      {!page.image && !showImageForm && (
        <Button variant="outline" size="sm" className="h-7 text-xs gap-1" onClick={() => setShowImageForm(true)}>
          <ImageIcon className="h-3 w-3" /> Añadir imagen
        </Button>
      )}

      {showImageForm && !page.image && (
        <div className="rounded-lg border border-border bg-muted/30 p-3 space-y-2">
          <div className="flex gap-2">
            <Input value={imageUrl} onChange={e => setImageUrl(e.target.value)} placeholder="URL de la imagen" className="h-7 text-xs flex-1" />
            <Button size="sm" className="h-7 text-xs" onClick={handleAddImage} disabled={!imageUrl.trim()}>Añadir</Button>
          </div>
          <div className="flex gap-2">
            <label className="cursor-pointer text-xs text-primary hover:underline flex items-center gap-1">
              <ImageIcon className="h-3 w-3" /> Subir archivo
              <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
            </label>
            <Button variant="ghost" size="sm" className="h-6 text-xs ml-auto" onClick={() => setShowImageForm(false)}>Cancelar</Button>
          </div>
        </div>
      )}

      {/* Rich Text Content */}
      <div className="space-y-1.5">
        <Label className="text-xs">Contenido</Label>
        <RichTextEditor
          content={page.content}
          onChange={html => updatePage(page.id, { content: html })}
          placeholder="Escribe el contenido de esta escena..."
        />
      </div>

      {/* Category & Ending */}
      <div className="flex items-center gap-4">
        <div className="space-y-1.5 flex-1">
          <Label className="text-xs">Categoría</Label>
          <Select
            value={page.category}
            onValueChange={v => updatePage(page.id, { category: v as PageCategory })}
          >
            <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="normal">Normal</SelectItem>
              <SelectItem value="ending">Final</SelectItem>
              <SelectItem value="death">Muerte</SelectItem>
              <SelectItem value="checkpoint">Checkpoint</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-center gap-2 pt-5">
          <Switch
            checked={page.isEnding}
            onCheckedChange={v => updatePage(page.id, { isEnding: v })}
            id="ending"
          />
          <Label htmlFor="ending" className="text-xs">Fin</Label>
        </div>
      </div>

      <Separator />

      {/* Choices */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <Label className="text-xs font-semibold">Decisiones</Label>
          <Button
            variant="ghost" size="sm" className="h-7 text-xs gap-1"
            onClick={() => addChoice(page.id)}
            disabled={page.isEnding}
          >
            <Plus className="h-3 w-3" /> Añadir
          </Button>
        </div>

        {page.isEnding && (
          <p className="text-xs text-muted-foreground italic">Esta escena es un final, no tiene decisiones.</p>
        )}

        {page.choices.map((choice, i) => (
          <div key={choice.id} className="rounded-lg border border-border bg-surface p-3 space-y-2">
            <div className="flex items-start gap-2">
              <GripVertical className="h-4 w-4 text-muted-foreground mt-1 shrink-0 cursor-grab" />
              <div className="flex-1 space-y-2">
                <Input
                  value={choice.text}
                  onChange={e => updateChoice(page.id, choice.id, { text: e.target.value })}
                  placeholder={`Opción ${i + 1}: "Ir al norte..."`}
                  className="h-7 text-xs"
                />
                <div className="flex items-center gap-2">
                  <ArrowRight className="h-3 w-3 text-muted-foreground shrink-0" />
                  <Select
                    value={choice.targetPageId || '_none'}
                    onValueChange={v => updateChoice(page.id, choice.id, { targetPageId: v === '_none' ? null : v })}
                  >
                    <SelectTrigger className="h-7 text-xs flex-1">
                      <SelectValue placeholder="Destino..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="_none">Sin destino</SelectItem>
                      {otherPages.map(p => (
                        <SelectItem key={p.id} value={p.id}>#{p.number} {p.title}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button
                    variant="ghost" size="icon" className="h-7 w-7 shrink-0"
                    title="Crear nueva escena y enlazar"
                    onClick={() => handleCreateAndLink(choice.id)}
                  >
                    <Plus className="h-3 w-3" />
                  </Button>
                </div>
                <ChoiceConditionsEditor pageId={page.id} choice={choice} />
              </div>
              <Button
                variant="ghost" size="icon"
                className="h-6 w-6 text-destructive hover:text-destructive shrink-0"
                onClick={() => deleteChoice(page.id, choice.id)}
              >
                <Trash2 className="h-3 w-3" />
              </Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
