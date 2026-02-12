import { useState } from 'react';
import { useProjectStore } from '@/stores/ProjectProvider';
import { GameItem, ItemCategory } from '@/types/project';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Plus, Trash2, Package, Sword, Apple, KeyRound, Edit2, Check, X } from 'lucide-react';
import { cn } from '@/lib/utils';

const categoryMeta: Record<ItemCategory, { label: string; icon: React.ReactNode; color: string }> = {
  object: { label: 'Objeto', icon: <Package className="h-3.5 w-3.5" />, color: 'text-accent' },
  weapon: { label: 'Arma', icon: <Sword className="h-3.5 w-3.5" />, color: 'text-destructive' },
  consumable: { label: 'Consumible', icon: <Apple className="h-3.5 w-3.5" />, color: 'text-success' },
  key: { label: 'Llave', icon: <KeyRound className="h-3.5 w-3.5" />, color: 'text-warning' },
};

const defaultIcons = ['🗝️', '⚔️', '🛡️', '🧪', '📜', '💎', '🔮', '🗡️', '🏹', '🍞', '🧭', '🔦', '💰', '🎒', '🗺️', '⛏️'];

export function ItemsPanel() {
  const { currentProject, addItem, updateItem, deleteItem } = useProjectStore();
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [icon, setIcon] = useState('🗝️');
  const [category, setCategory] = useState<ItemCategory>('object');

  if (!currentProject) return null;

  const resetForm = () => {
    setName(''); setDescription(''); setIcon('🗝️'); setCategory('object');
    setShowForm(false); setEditingId(null);
  };

  const handleSave = () => {
    if (!name.trim()) return;
    if (editingId) {
      updateItem(editingId, { name: name.trim(), description, icon, category });
    } else {
      addItem({ name: name.trim(), description, icon, category });
    }
    resetForm();
  };

  const handleEdit = (item: GameItem) => {
    setName(item.name); setDescription(item.description);
    setIcon(item.icon); setCategory(item.category);
    setEditingId(item.id); setShowForm(true);
  };

  // Count usage across pages
  const getUsageCount = (itemId: string) => {
    let count = 0;
    currentProject.pages.forEach(p => {
      p.choices.forEach(c => {
        c.conditions.forEach(cond => { if (cond.type === 'hasItem' && cond.itemId === itemId) count++; });
        c.effects.forEach(eff => { if ((eff.type === 'giveItem' || eff.type === 'removeItem') && eff.itemId === itemId) count++; });
      });
    });
    return count;
  };

  return (
    <div className="p-5 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold">Items / Objetos</h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            {currentProject.items.length} item{currentProject.items.length !== 1 ? 's' : ''} definido{currentProject.items.length !== 1 ? 's' : ''}
          </p>
        </div>
        <Button variant="ghost" size="sm" className="h-7 text-xs gap-1" onClick={() => { resetForm(); setShowForm(true); }}>
          <Plus className="h-3 w-3" /> Nuevo
        </Button>
      </div>

      {/* Form */}
      {showForm && (
        <div className="rounded-lg border border-border bg-surface p-4 space-y-3 animate-fade-in">
          <div className="space-y-1.5">
            <Label className="text-xs">Nombre *</Label>
            <Input value={name} onChange={e => setName(e.target.value)} placeholder="Llave dorada" className="h-8 text-sm" />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Descripción</Label>
            <Textarea value={description} onChange={e => setDescription(e.target.value)} placeholder="Una llave brillante..." className="text-sm min-h-[60px]" rows={2} />
          </div>
          <div className="flex gap-3">
            <div className="space-y-1.5 flex-1">
              <Label className="text-xs">Categoría</Label>
              <Select value={category} onValueChange={v => setCategory(v as ItemCategory)}>
                <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(categoryMeta).map(([k, v]) => (
                    <SelectItem key={k} value={k}>
                      <span className="flex items-center gap-1.5">{v.icon} {v.label}</span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Icono</Label>
              <div className="flex flex-wrap gap-1 max-w-[180px]">
                {defaultIcons.map(ic => (
                  <button
                    key={ic}
                    onClick={() => setIcon(ic)}
                    className={cn(
                      "w-7 h-7 rounded text-sm flex items-center justify-center transition-all",
                      icon === ic ? "bg-primary/20 ring-1 ring-primary" : "bg-muted hover:bg-muted/80"
                    )}
                  >
                    {ic}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={resetForm}>
              <X className="h-3 w-3 mr-1" /> Cancelar
            </Button>
            <Button size="sm" className="h-7 text-xs" onClick={handleSave} disabled={!name.trim()}>
              <Check className="h-3 w-3 mr-1" /> {editingId ? 'Actualizar' : 'Crear'}
            </Button>
          </div>
        </div>
      )}

      {/* Item List */}
      <div className="space-y-2">
        {currentProject.items.map(item => {
          const meta = categoryMeta[item.category];
          const usage = getUsageCount(item.id);
          return (
            <div key={item.id} className="rounded-lg border border-border bg-card p-3 flex items-start gap-3 group">
              <span className="text-xl mt-0.5">{item.icon}</span>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium">{item.name}</span>
                  <span className={cn("flex items-center gap-1 text-[10px]", meta.color)}>
                    {meta.icon} {meta.label}
                  </span>
                </div>
                {item.description && (
                  <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">{item.description}</p>
                )}
                {usage > 0 && (
                  <p className="text-[10px] text-muted-foreground mt-1">Usado en {usage} lugar{usage > 1 ? 'es' : ''}</p>
                )}
              </div>
              <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => handleEdit(item)}>
                  <Edit2 className="h-3 w-3" />
                </Button>
                <Button
                  variant="ghost" size="icon"
                  className="h-6 w-6 text-destructive hover:text-destructive"
                  onClick={() => deleteItem(item.id)}
                >
                  <Trash2 className="h-3 w-3" />
                </Button>
              </div>
            </div>
          );
        })}
        {currentProject.items.length === 0 && !showForm && (
          <p className="text-xs text-muted-foreground text-center py-6">
            No hay items definidos. Crea objetos que los jugadores puedan recoger y usar.
          </p>
        )}
      </div>
    </div>
  );
}
