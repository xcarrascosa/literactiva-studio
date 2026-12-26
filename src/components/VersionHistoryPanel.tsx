import { useState } from 'react';
import { useProjectStore } from '@/stores/ProjectProvider';
import { MAX_SNAPSHOTS } from '@/lib/projectStorage';
import { Clock, RotateCcw, Trash2, Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
export function VersionHistoryPanel() {
  const { currentProject, snapshots, createSnapshot, restoreSnapshot, deleteSnapshot } = useProjectStore();
  const [restoreId, setRestoreId] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const run = async (task: () => Promise<void>) => {
    setBusy(true);
    try { await task(); } finally { setBusy(false); }
  };

  if (!currentProject) return null;

  return (
    <div className="max-w-2xl mx-auto p-6 space-y-6 animate-fade-in">
      <div className="flex flex-wrap gap-3 items-center justify-between">
        <h3 className="text-sm font-semibold flex items-center gap-2">
          <Clock className="h-4 w-4 text-primary" /> Historial de versiones
        </h3>
        <Button size="sm" className="h-7 text-xs gap-1" disabled={busy} onClick={() => run(createSnapshot)}>
          <Save className="h-3 w-3" /> Crear instantánea
        </Button>
      </div>

      <p className="text-xs text-muted-foreground">
        Mientras trabajas, se guarda una versión cada 10 minutos si hay cambios. Se conservan las últimas {MAX_SNAPSHOTS} en este navegador. Exportar guarda una copia externa de la versión actual.
      </p>

      {snapshots.length === 0 ? (
        <div className="rounded-lg border border-border bg-card p-8 text-center">
          <Clock className="h-8 w-8 text-muted-foreground mx-auto mb-3" />
          <p className="text-sm text-muted-foreground">No hay instantáneas aún.</p>
          <p className="text-xs text-muted-foreground mt-1">Crea una manualmente o espera a que se genere automáticamente.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {snapshots.map(snap => (
            <div key={snap.id} className="rounded-lg border border-border bg-card p-3 flex items-center gap-3">
              <Clock className="h-4 w-4 text-muted-foreground shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium">{snap.title}</span>
                  {snap.auto && (
                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground">Auto</span>
                  )}
                </div>
                <p className="text-[10px] text-muted-foreground">
                  {new Date(snap.timestamp).toLocaleString('es')} · {snap.pageCount} esc. · {snap.wordCount} palabras
                </p>
              </div>
              <Button
                variant="ghost" size="icon" className="h-7 w-7"
                disabled={busy} title="Restaurar"
                onClick={() => setRestoreId(snap.id)}
              >
                <RotateCcw className="h-3 w-3" />
              </Button>
              <Button
                variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive"
                disabled={busy} title="Eliminar versión"
                onClick={() => setDeleteId(snap.id)}
              >
                <Trash2 className="h-3 w-3" />
              </Button>
            </div>
          ))}
        </div>
      )}

      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar esta versión?</AlertDialogTitle>
            <AlertDialogDescription>El libro actual se conservará. Esta versión se eliminará definitivamente.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => deleteId && run(() => deleteSnapshot(deleteId))}>Eliminar versión</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog open={!!restoreId} onOpenChange={() => setRestoreId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Restaurar instantánea?</AlertDialogTitle>
            <AlertDialogDescription>
              Se creará una copia de seguridad del estado actual antes de restaurar. Si la copia falla, se mantendrá el texto actual.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => restoreId && run(() => restoreSnapshot(restoreId))}>
              Restaurar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
