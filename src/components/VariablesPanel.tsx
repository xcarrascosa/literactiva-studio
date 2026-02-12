import { useState } from 'react';
import { useProjectStore } from '@/stores/ProjectProvider';
import { GameVariable, VariableType } from '@/types/project';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Plus, Trash2, Edit2, Check, X, Hash, ToggleLeft, Type } from 'lucide-react';
import { cn } from '@/lib/utils';

const typeMeta: Record<VariableType, { label: string; icon: React.ReactNode; color: string }> = {
  number: { label: 'Numérica', icon: <Hash className="h-3.5 w-3.5" />, color: 'text-accent' },
  boolean: { label: 'Booleana', icon: <ToggleLeft className="h-3.5 w-3.5" />, color: 'text-warning' },
  text: { label: 'Texto', icon: <Type className="h-3.5 w-3.5" />, color: 'text-success' },
};

function toKey(name: string): string {
  return name
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9 ]/g, '')
    .split(' ')
    .map((w, i) => i === 0 ? w.toLowerCase() : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join('');
}

export function VariablesPanel() {
  const { currentProject, addVariable, updateVariable, deleteVariable } = useProjectStore();
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [key, setKey] = useState('');
  const [type, setType] = useState<VariableType>('number');
  const [defaultValue, setDefaultValue] = useState<string>('0');
  const [autoKey, setAutoKey] = useState(true);

  if (!currentProject) return null;

  const resetForm = () => {
    setName(''); setKey(''); setType('number'); setDefaultValue('0');
    setShowForm(false); setEditingId(null); setAutoKey(true);
  };

  const handleNameChange = (v: string) => {
    setName(v);
    if (autoKey) setKey(toKey(v));
  };

  const getTypedDefault = (): string | number | boolean => {
    if (type === 'number') return Number(defaultValue) || 0;
    if (type === 'boolean') return defaultValue === 'true';
    return defaultValue;
  };

  const handleSave = () => {
    if (!name.trim() || !key.trim()) return;
    if (editingId) {
      updateVariable(editingId, { name: name.trim(), key: key.trim(), type, defaultValue: getTypedDefault() });
    } else {
      addVariable({ name: name.trim(), key: key.trim(), type, defaultValue: getTypedDefault() });
    }
    resetForm();
  };

  const handleEdit = (v: GameVariable) => {
    setName(v.name); setKey(v.key); setType(v.type);
    setDefaultValue(String(v.defaultValue));
    setEditingId(v.id); setShowForm(true); setAutoKey(false);
  };

  const getUsageCount = (varId: string) => {
    let count = 0;
    currentProject.pages.forEach(p => {
      p.choices.forEach(c => {
        c.conditions.forEach(cond => { if (cond.type === 'variable' && cond.variableId === varId) count++; });
        c.effects.forEach(eff => { if (eff.type === 'modifyVariable' && eff.variableId === varId) count++; });
      });
    });
    return count;
  };

  return (
    <div className="p-5 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold">Variables</h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            {currentProject.variables.length} variable{currentProject.variables.length !== 1 ? 's' : ''}
          </p>
        </div>
        <Button variant="ghost" size="sm" className="h-7 text-xs gap-1" onClick={() => { resetForm(); setShowForm(true); }}>
          <Plus className="h-3 w-3" /> Nueva
        </Button>
      </div>

      {showForm && (
        <div className="rounded-lg border border-border bg-surface p-4 space-y-3 animate-fade-in">
          <div className="flex gap-3">
            <div className="space-y-1.5 flex-1">
              <Label className="text-xs">Nombre *</Label>
              <Input value={name} onChange={e => handleNameChange(e.target.value)} placeholder="Vida" className="h-8 text-sm" />
            </div>
            <div className="space-y-1.5 flex-1">
              <Label className="text-xs">Clave (código)</Label>
              <Input
                value={key}
                onChange={e => { setKey(e.target.value); setAutoKey(false); }}
                placeholder="vida"
                className="h-8 text-sm font-mono"
              />
            </div>
          </div>
          <div className="flex gap-3">
            <div className="space-y-1.5 flex-1">
              <Label className="text-xs">Tipo</Label>
              <Select value={type} onValueChange={v => {
                setType(v as VariableType);
                if (v === 'number') setDefaultValue('0');
                else if (v === 'boolean') setDefaultValue('false');
                else setDefaultValue('');
              }}>
                <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(typeMeta).map(([k, v]) => (
                    <SelectItem key={k} value={k}>
                      <span className="flex items-center gap-1.5">{v.icon} {v.label}</span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5 flex-1">
              <Label className="text-xs">Valor por defecto</Label>
              {type === 'boolean' ? (
                <Select value={defaultValue} onValueChange={setDefaultValue}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="false">false</SelectItem>
                    <SelectItem value="true">true</SelectItem>
                  </SelectContent>
                </Select>
              ) : (
                <Input
                  value={defaultValue}
                  onChange={e => setDefaultValue(e.target.value)}
                  type={type === 'number' ? 'number' : 'text'}
                  className="h-8 text-sm"
                />
              )}
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={resetForm}>
              <X className="h-3 w-3 mr-1" /> Cancelar
            </Button>
            <Button size="sm" className="h-7 text-xs" onClick={handleSave} disabled={!name.trim() || !key.trim()}>
              <Check className="h-3 w-3 mr-1" /> {editingId ? 'Actualizar' : 'Crear'}
            </Button>
          </div>
        </div>
      )}

      <div className="space-y-2">
        {currentProject.variables.map(v => {
          const meta = typeMeta[v.type];
          const usage = getUsageCount(v.id);
          return (
            <div key={v.id} className="rounded-lg border border-border bg-card p-3 flex items-center gap-3 group">
              <span className={cn("shrink-0", meta.color)}>{meta.icon}</span>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium">{v.name}</span>
                  <code className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground font-mono">{v.key}</code>
                </div>
                <div className="flex items-center gap-2 text-[10px] text-muted-foreground mt-0.5">
                  <span>{meta.label}</span>
                  <span>· Defecto: {String(v.defaultValue)}</span>
                  {usage > 0 && <span>· {usage} uso{usage > 1 ? 's' : ''}</span>}
                </div>
              </div>
              <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => handleEdit(v)}>
                  <Edit2 className="h-3 w-3" />
                </Button>
                <Button variant="ghost" size="icon" className="h-6 w-6 text-destructive hover:text-destructive"
                  onClick={() => deleteVariable(v.id)}>
                  <Trash2 className="h-3 w-3" />
                </Button>
              </div>
            </div>
          );
        })}
        {currentProject.variables.length === 0 && !showForm && (
          <p className="text-xs text-muted-foreground text-center py-6">
            No hay variables. Define estados como vida, oro o flags booleanas.
          </p>
        )}
      </div>
    </div>
  );
}
