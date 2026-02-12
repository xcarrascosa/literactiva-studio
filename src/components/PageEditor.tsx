import { useProjectStore } from '@/stores/ProjectProvider';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Switch } from '@/components/ui/switch';
import { Plus, Trash2, GripVertical, ArrowRight } from 'lucide-react';
import { PageCategory } from '@/types/project';
import { ChoiceConditionsEditor } from '@/components/ChoiceConditionsEditor';

export function PageEditor() {
  const {
    currentProject, selectedPageId, updatePage, deletePage,
    addChoice, updateChoice, deleteChoice, addPage,
  } = useProjectStore();

  if (!currentProject || !selectedPageId) return null;

  const page = currentProject.pages.find(p => p.id === selectedPageId);
  if (!page) return null;

  const otherPages = currentProject.pages.filter(p => p.id !== page.id);
  const wordCount = page.content.trim().split(/\s+/).filter(Boolean).length;

  const handleCreateAndLink = (choiceId: string) => {
    const newPage = addPage(page.position.x + 300, page.position.y + 200);
    updateChoice(page.id, choiceId, { targetPageId: newPage.id });
  };

  return (
    <div className="p-5 space-y-5 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <span className="font-mono text-xs text-muted-foreground">Página #{page.number}</span>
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
          placeholder="Título de la página"
        />
      </div>

      {/* Content */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <Label className="text-xs">Contenido</Label>
          <span className="text-[10px] text-muted-foreground">{wordCount} palabras</span>
        </div>
        <Textarea
          value={page.content}
          onChange={e => updatePage(page.id, { content: e.target.value })}
          className="min-h-[180px] text-sm font-narrative leading-relaxed resize-y"
          placeholder="Escribe el contenido de esta página..."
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
          <p className="text-xs text-muted-foreground italic">Esta página es un final, no tiene decisiones.</p>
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
                    title="Crear nueva página y enlazar"
                    onClick={() => handleCreateAndLink(choice.id)}
                  >
                    <Plus className="h-3 w-3" />
                  </Button>
                </div>
                {/* Conditions & Effects */}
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
