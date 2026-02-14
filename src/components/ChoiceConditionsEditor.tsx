import { useState } from 'react';
import { useProjectStore } from '@/stores/ProjectProvider';
import { ChoiceCondition, ChoiceEffect, ConditionOperator, Choice } from '@/types/project';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Plus, X, Package, Hash, ShieldCheck, Zap } from 'lucide-react';

interface Props {
  pageId: string;
  choice: Choice;
}

export function ChoiceConditionsEditor({ pageId, choice }: Props) {
  const { currentProject, addCondition, removeCondition, addEffect, removeEffect } = useProjectStore();
  const [showCondForm, setShowCondForm] = useState(false);
  const [showEffectForm, setShowEffectForm] = useState(false);

  // Condition form state
  const [condType, setCondType] = useState<'hasItem' | 'variable'>('hasItem');
  const [condItemId, setCondItemId] = useState('');
  const [condVarId, setCondVarId] = useState('');
  const [condOp, setCondOp] = useState<ConditionOperator>('==');
  const [condValue, setCondValue] = useState('');

  // Effect form state
  const [effType, setEffType] = useState<'giveItem' | 'removeItem' | 'modifyVariable'>('giveItem');
  const [effItemId, setEffItemId] = useState('');
  const [effVarId, setEffVarId] = useState('');
  const [effOp, setEffOp] = useState<'set' | 'add' | 'subtract'>('add');
  const [effValue, setEffValue] = useState('');

  if (!currentProject) return null;
  const { items, variables } = currentProject;

  const handleAddCondition = () => {
    if (condType === 'hasItem' && condItemId) {
      addCondition(pageId, choice.id, { type: 'hasItem', itemId: condItemId });
    } else if (condType === 'variable' && condVarId) {
      const v = variables.find(vr => vr.id === condVarId);
      let val: string | number | boolean = condValue;
      if (v?.type === 'number') val = Number(condValue) || 0;
      if (v?.type === 'boolean') val = condValue === 'true';
      addCondition(pageId, choice.id, { type: 'variable', variableId: condVarId, operator: condOp, value: val });
    }
    setShowCondForm(false);
    setCondItemId(''); setCondVarId(''); setCondValue('');
  };

  const handleAddEffect = () => {
    if ((effType === 'giveItem' || effType === 'removeItem') && effItemId) {
      addEffect(pageId, choice.id, { type: effType, itemId: effItemId });
    } else if (effType === 'modifyVariable' && effVarId) {
      const v = variables.find(vr => vr.id === effVarId);
      let val: string | number | boolean = effValue;
      if (v?.type === 'number') val = Number(effValue) || 0;
      if (v?.type === 'boolean') val = effValue === 'true';
      addEffect(pageId, choice.id, { type: 'modifyVariable', variableId: effVarId, operation: effOp, value: val });
    }
    setShowEffectForm(false);
    setEffItemId(''); setEffVarId(''); setEffValue('');
  };

  const getItemName = (id: string) => items.find(i => i.id === id)?.name || '?';
  const getVarName = (id: string) => variables.find(v => v.id === id)?.name || '?';

  const opLabels: Record<string, string> = { '==': '=', '!=': '≠', '>': '>', '<': '<', '>=': '≥', '<=': '≤' };
  const effOpLabels: Record<string, string> = { set: '=', add: '+', subtract: '−' };

  const hasItemsOrVars = items.length > 0 || variables.length > 0;

  if (!hasItemsOrVars) return null;

  return (
    <div className="space-y-2 mt-2">
      {/* Conditions */}
      {choice.conditions.length > 0 && (
        <div className="space-y-1">
          <span className="text-[10px] font-semibold text-muted-foreground flex items-center gap-1">
            <ShieldCheck className="h-3 w-3" /> Condiciones
          </span>
          {choice.conditions.map((cond, i) => (
            <div key={i} className="flex items-center gap-1.5 text-[10px] bg-primary/5 rounded px-2 py-1">
              {cond.type === 'hasItem' ? (
                <span className="flex items-center gap-1"><Package className="h-3 w-3 text-accent" /> Requiere: <strong>{getItemName(cond.itemId)}</strong></span>
              ) : (
                <span className="flex items-center gap-1">
                  <Hash className="h-3 w-3 text-warning" />
                  {getVarName(cond.variableId)} {opLabels[cond.operator]} {String(cond.value)}
                </span>
              )}
              <button onClick={() => removeCondition(pageId, choice.id, i)} className="ml-auto text-muted-foreground hover:text-destructive">
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Effects */}
      {choice.effects.length > 0 && (
        <div className="space-y-1">
          <span className="text-[10px] font-semibold text-muted-foreground flex items-center gap-1">
            <Zap className="h-3 w-3" /> Efectos
          </span>
          {choice.effects.map((eff, i) => (
            <div key={i} className="flex items-center gap-1.5 text-[10px] bg-accent/5 rounded px-2 py-1">
              {eff.type === 'giveItem' && <span className="flex items-center gap-1 text-success">+ {getItemName(eff.itemId)}</span>}
              {eff.type === 'removeItem' && <span className="flex items-center gap-1 text-destructive">− {getItemName(eff.itemId)}</span>}
              {eff.type === 'modifyVariable' && (
                <span className="flex items-center gap-1">
                  <Hash className="h-3 w-3" /> {getVarName(eff.variableId)} {effOpLabels[eff.operation]} {String(eff.value)}
                </span>
              )}
              <button onClick={() => removeEffect(pageId, choice.id, i)} className="ml-auto text-muted-foreground hover:text-destructive">
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Add buttons */}
      <div className="flex gap-1 flex-wrap">
        {!showCondForm && (
          <Button variant="ghost" size="sm" className="h-6 text-[10px] gap-1 px-2" onClick={() => setShowCondForm(true)}>
            <ShieldCheck className="h-3 w-3" /> + Condición
          </Button>
        )}
        {!showEffectForm && (
          <Button variant="ghost" size="sm" className="h-6 text-[10px] gap-1 px-2" onClick={() => setShowEffectForm(true)}>
            <Zap className="h-3 w-3" /> + Efecto
          </Button>
        )}
      </div>

      {/* Condition form */}
      {showCondForm && (
        <div className="rounded border border-border bg-muted/50 p-2 space-y-2 animate-fade-in">
          <div className="flex gap-2">
            <Select value={condType} onValueChange={v => setCondType(v as any)}>
              <SelectTrigger className="h-6 text-[10px] w-28"><SelectValue /></SelectTrigger>
              <SelectContent>
                {items.length > 0 && <SelectItem value="hasItem">Requiere item</SelectItem>}
                {variables.length > 0 && <SelectItem value="variable">Variable</SelectItem>}
              </SelectContent>
            </Select>
            {condType === 'hasItem' && items.length > 0 && (
              <Select value={condItemId} onValueChange={setCondItemId}>
                <SelectTrigger className="h-6 text-[10px] flex-1"><SelectValue placeholder="Seleccionar..." /></SelectTrigger>
                <SelectContent>
                  {items.map(i => <SelectItem key={i.id} value={i.id}>{i.icon} {i.name}</SelectItem>)}
                </SelectContent>
              </Select>
            )}
            {condType === 'variable' && variables.length > 0 && (
              <>
                <Select value={condVarId} onValueChange={setCondVarId}>
                  <SelectTrigger className="h-6 text-[10px] flex-1"><SelectValue placeholder="Variable..." /></SelectTrigger>
                  <SelectContent>
                    {variables.map(v => <SelectItem key={v.id} value={v.id}>{v.name}</SelectItem>)}
                  </SelectContent>
                </Select>
                {(() => {
                  const selectedVar = variables.find(v => v.id === condVarId);
                  const isBool = selectedVar?.type === 'boolean';
                  const opsForType = isBool ? ['==', '!='] : ['==', '!=', '>', '<', '>=', '<='];
                  return (
                    <>
                      <Select value={condOp} onValueChange={v => setCondOp(v as ConditionOperator)}>
                        <SelectTrigger className="h-6 text-[10px] w-14"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {opsForType.map(op => (
                            <SelectItem key={op} value={op}>{opLabels[op]}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {isBool ? (
                        <Select value={condValue} onValueChange={setCondValue}>
                          <SelectTrigger className="h-6 text-[10px] w-20"><SelectValue placeholder="valor" /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="true">true</SelectItem>
                            <SelectItem value="false">false</SelectItem>
                          </SelectContent>
                        </Select>
                      ) : (
                        <Input value={condValue} onChange={e => setCondValue(e.target.value)} className="h-6 text-[10px] w-16" placeholder="valor" />
                      )}
                    </>
                  );
                })()}
              </>
            )}
          </div>
          <div className="flex justify-end gap-1">
            <Button variant="ghost" size="sm" className="h-6 text-[10px]" onClick={() => setShowCondForm(false)}>Cancelar</Button>
            <Button size="sm" className="h-6 text-[10px]" onClick={handleAddCondition}>Añadir</Button>
          </div>
        </div>
      )}

      {/* Effect form */}
      {showEffectForm && (
        <div className="rounded border border-border bg-muted/50 p-2 space-y-2 animate-fade-in">
          <div className="flex gap-2">
            <Select value={effType} onValueChange={v => setEffType(v as any)}>
              <SelectTrigger className="h-6 text-[10px] w-32"><SelectValue /></SelectTrigger>
              <SelectContent>
                {items.length > 0 && <SelectItem value="giveItem">Dar item</SelectItem>}
                {items.length > 0 && <SelectItem value="removeItem">Quitar item</SelectItem>}
                {variables.length > 0 && <SelectItem value="modifyVariable">Modificar variable</SelectItem>}
              </SelectContent>
            </Select>
            {(effType === 'giveItem' || effType === 'removeItem') && items.length > 0 && (
              <Select value={effItemId} onValueChange={setEffItemId}>
                <SelectTrigger className="h-6 text-[10px] flex-1"><SelectValue placeholder="Item..." /></SelectTrigger>
                <SelectContent>
                  {items.map(i => <SelectItem key={i.id} value={i.id}>{i.icon} {i.name}</SelectItem>)}
                </SelectContent>
              </Select>
            )}
            {effType === 'modifyVariable' && variables.length > 0 && (
              <>
                <Select value={effVarId} onValueChange={setEffVarId}>
                  <SelectTrigger className="h-6 text-[10px] flex-1"><SelectValue placeholder="Variable..." /></SelectTrigger>
                  <SelectContent>
                    {variables.map(v => <SelectItem key={v.id} value={v.id}>{v.name}</SelectItem>)}
                  </SelectContent>
                </Select>
                {(() => {
                  const selectedVar = variables.find(v => v.id === effVarId);
                  const isBool = selectedVar?.type === 'boolean';
                  return (
                    <>
                      <Select value={effOp} onValueChange={v => setEffOp(v as any)}>
                        <SelectTrigger className="h-6 text-[10px] w-14"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="set">= (fijar)</SelectItem>
                          {!isBool && <SelectItem value="add">+ (sumar)</SelectItem>}
                          {!isBool && <SelectItem value="subtract">− (restar)</SelectItem>}
                        </SelectContent>
                      </Select>
                      {isBool ? (
                        <Select value={effValue} onValueChange={setEffValue}>
                          <SelectTrigger className="h-6 text-[10px] w-20"><SelectValue placeholder="valor" /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="true">true</SelectItem>
                            <SelectItem value="false">false</SelectItem>
                          </SelectContent>
                        </Select>
                      ) : (
                        <Input value={effValue} onChange={e => setEffValue(e.target.value)} className="h-6 text-[10px] w-16" placeholder="valor" />
                      )}
                    </>
                  );
                })()}
              </>
            )}
          </div>
          <div className="flex justify-end gap-1">
            <Button variant="ghost" size="sm" className="h-6 text-[10px]" onClick={() => setShowEffectForm(false)}>Cancelar</Button>
            <Button size="sm" className="h-6 text-[10px]" onClick={handleAddEffect}>Añadir</Button>
          </div>
        </div>
      )}
    </div>
  );
}
