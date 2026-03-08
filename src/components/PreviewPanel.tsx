import { useState, useMemo } from 'react';
import { useProjectStore } from '@/stores/ProjectProvider';
import { BookOpen, ArrowRight, Package, Hash } from 'lucide-react';
import { cn } from '@/lib/utils';

export function PreviewPanel() {
  const { currentProject } = useProjectStore();
  const [currentPageId, setCurrentPageId] = useState<string | null>(null);
  const [inventory, setInventory] = useState<string[]>([]);
  const [gameVars, setGameVars] = useState<Record<string, string | number | boolean>>({});

  const initState = () => {
    setInventory([]);
    const vars: Record<string, string | number | boolean> = {};
    currentProject?.variables.forEach(v => { vars[v.id] = v.defaultValue; });
    setGameVars(vars);
  };

  if (!currentProject || currentProject.pages.length === 0) {
    return (
      <div className="flex items-center justify-center h-full text-muted-foreground text-sm">
        No hay escenas para previsualizar
      </div>
    );
  }

  const activePage = currentPageId
    ? currentProject.pages.find(p => p.id === currentPageId)
    : null;

  const getItemName = (id: string) => currentProject.items.find(i => i.id === id);
  const getVarName = (id: string) => currentProject.variables.find(v => v.id === id);

  const evaluateConditions = (conditions: any[]) => {
    return conditions.every((cond: any) => {
      if (cond.type === 'hasItem') return inventory.includes(cond.itemId);
      if (cond.type === 'variable') {
        const val = gameVars[cond.variableId];
        const target = cond.value;
        switch (cond.operator) {
          case '==': return val == target;
          case '!=': return val != target;
          case '>': return Number(val) > Number(target);
          case '<': return Number(val) < Number(target);
          case '>=': return Number(val) >= Number(target);
          case '<=': return Number(val) <= Number(target);
        }
      }
      return true;
    });
  };

  const applyEffects = (effects: any[]) => {
    const newInv = [...inventory];
    const newVars = { ...gameVars };
    effects.forEach((eff: any) => {
      if (eff.type === 'giveItem' && !newInv.includes(eff.itemId)) newInv.push(eff.itemId);
      if (eff.type === 'removeItem') {
        const idx = newInv.indexOf(eff.itemId);
        if (idx >= 0) newInv.splice(idx, 1);
      }
      if (eff.type === 'modifyVariable') {
        if (eff.operation === 'set') newVars[eff.variableId] = eff.value;
        else if (eff.operation === 'add') newVars[eff.variableId] = Number(newVars[eff.variableId] || 0) + Number(eff.value);
        else if (eff.operation === 'subtract') newVars[eff.variableId] = Number(newVars[eff.variableId] || 0) - Number(eff.value);
      }
    });
    setInventory(newInv);
    setGameVars(newVars);
  };

  const handleChoice = (choice: any) => {
    if (choice.effects?.length > 0) applyEffects(choice.effects);
    if (choice.targetPageId) setCurrentPageId(choice.targetPageId);
  };

  const hasGameSystem = currentProject.items.length > 0 || currentProject.variables.length > 0;

  return (
    <div className="max-w-2xl mx-auto py-10 px-6">
      {/* Game panel */}
      {hasGameSystem && currentPageId && (
        <div className="mb-6 rounded-lg border border-border bg-card p-4 animate-fade-in">
          <h4 className="text-xs font-semibold text-primary mb-3">Estado del jugador</h4>
          {currentProject.variables.length > 0 && (
            <div className="mb-3">
              <span className="text-[10px] text-muted-foreground font-semibold uppercase tracking-wider">Stats</span>
              <div className="mt-1 space-y-1">
                {currentProject.variables.map(v => (
                  <div key={v.id} className="flex justify-between text-xs">
                    <span className="text-muted-foreground flex items-center gap-1"><Hash className="h-3 w-3" /> {v.name}</span>
                    <span className="font-mono text-foreground">{String(gameVars[v.id] ?? v.defaultValue)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
          {currentProject.items.length > 0 && (
            <div>
              <span className="text-[10px] text-muted-foreground font-semibold uppercase tracking-wider">Inventario</span>
              <div className="mt-1 flex flex-wrap gap-1">
                {inventory.length === 0 ? (
                  <span className="text-[10px] text-muted-foreground italic">Vacío</span>
                ) : inventory.map((id, i) => {
                  const item = getItemName(id);
                  if (!item) return null;
                  return (
                    <span key={i} className="text-xs px-2 py-0.5 rounded bg-primary/10 text-primary flex items-center gap-1">
                      {item.icon} {item.name}
                    </span>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {!currentPageId && (
        <div className="text-center mb-10 pb-8 border-b border-border">
          <BookOpen className="h-8 w-8 text-primary mx-auto mb-4" />
          <h1 className="text-2xl font-bold font-narrative mb-2">{currentProject.title}</h1>
          {currentProject.description && (
            <p className="text-muted-foreground italic mb-2">{currentProject.description}</p>
          )}
          <p className="text-sm text-muted-foreground">por {currentProject.author || 'Anónimo'}</p>
          <button
            onClick={() => { initState(); setCurrentPageId(currentProject.pages[0].id); }}
            className="mt-6 px-6 py-3 rounded-lg bg-primary text-primary-foreground font-medium hover:bg-primary/90 transition-colors"
          >
            Comenzar la aventura
          </button>
        </div>
      )}

      {currentPageId && activePage && (
        <div className="animate-fade-in">
          <div className="text-xs text-muted-foreground mb-2">Escena {activePage.number}</div>
          {activePage.image?.position === 'before-title' && (
            <div className="mb-4">
              <img src={activePage.image.url} alt={activePage.title || ''} className="w-full rounded-lg border border-border" style={{ objectFit: 'cover', maxHeight: '300px' }} />
            </div>
          )}
          {activePage.title && (
            <h2 className="text-xl font-bold font-narrative mb-4">{activePage.title}</h2>
          )}
          {activePage.image?.position === 'after-title' && (
            <div className="mb-6">
              <img src={activePage.image.url} alt={activePage.title || ''} className="w-full rounded-lg border border-border" style={{ objectFit: 'cover', maxHeight: '300px' }} />
            </div>
          )}
          <div
            className="font-narrative leading-relaxed text-foreground/90 mb-8 prose prose-invert prose-sm max-w-none"
            dangerouslySetInnerHTML={{ __html: activePage.content || '<p class="text-muted-foreground italic">(sin contenido)</p>' }}
          />
          {activePage.image?.position === 'end-of-text' && (
            <div className="mb-6">
              <img src={activePage.image.url} alt={activePage.title || ''} className="w-full rounded-lg border border-border" style={{ objectFit: 'cover', maxHeight: '300px' }} />
            </div>
          )}

          {activePage.isEnding ? (
            <div className="text-center py-6">
              <p className="text-primary font-narrative italic text-lg mb-4">— FIN —</p>
              <button
                onClick={() => { setCurrentPageId(null); initState(); }}
                className="text-sm text-muted-foreground hover:text-foreground transition-colors underline"
              >
                Volver al inicio
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {activePage.choices
                .filter(c => !c.conditions?.length || evaluateConditions(c.conditions))
                .map(choice => (
                <button
                  key={choice.id}
                  onClick={() => handleChoice(choice)}
                  disabled={!choice.targetPageId}
                  className={cn(
                    "w-full text-left px-4 py-3 rounded-lg border transition-all flex items-center gap-3",
                    choice.targetPageId
                      ? "border-border hover:border-primary/50 hover:bg-primary/5 cursor-pointer"
                      : "border-border/50 text-muted-foreground cursor-not-allowed opacity-50"
                  )}
                >
                  <ArrowRight className="h-4 w-4 shrink-0 text-primary" />
                  <span className="text-sm">{choice.text || '(opción vacía)'}</span>
                  {choice.effects && choice.effects.length > 0 && (
                    <span className="ml-auto flex gap-1">
                      {choice.effects.map((e, i) => {
                        if (e.type === 'giveItem') { const item = getItemName(e.itemId); return item ? <span key={i} className="text-[10px]">+{item.icon}</span> : null; }
                        if (e.type === 'removeItem') { const item = getItemName(e.itemId); return item ? <span key={i} className="text-[10px]">-{item.icon}</span> : null; }
                        return null;
                      })}
                    </span>
                  )}
                </button>
              ))}
              {activePage.choices.length === 0 && (
                <p className="text-sm text-muted-foreground italic">No hay opciones definidas.</p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
