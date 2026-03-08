import { useState, useEffect, useCallback } from 'react';
import { useProjectStore } from '@/stores/ProjectProvider';
import { Project } from '@/types/project';
import { Clock, RotateCcw, Trash2, Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { toast } from 'sonner';

const SNAPSHOTS_KEY_PREFIX = 'literactiva-snapshots-';
const MAX_SNAPSHOTS = 20;

interface Snapshot {
  id: string;
  timestamp: string;
  title: string;
  pageCount: number;
  wordCount: number;
  auto: boolean;
}

function getSnapshotsKey(projectId: string) {
  return `${SNAPSHOTS_KEY_PREFIX}${projectId}`;
}

function getSnapshotDataKey(projectId: string, snapshotId: string) {
  return `${SNAPSHOTS_KEY_PREFIX}${projectId}-data-${snapshotId}`;
}

function loadSnapshots(projectId: string): Snapshot[] {
  try {
    const raw = localStorage.getItem(getSnapshotsKey(projectId));
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
}

function saveSnapshots(projectId: string, snapshots: Snapshot[]) {
  localStorage.setItem(getSnapshotsKey(projectId), JSON.stringify(snapshots));
}

function countWords(project: Project) {
  const div = document.createElement('div');
  return project.pages.reduce((sum, p) => {
    div.innerHTML = p.content;
    const text = (div.textContent || '').trim();
    return sum + (text ? text.split(/\s+/).length : 0);
  }, 0);
}

export function VersionHistoryPanel() {
  const { currentProject, updateCurrent } = useProjectStore();
  const [snapshots, setSnapshots] = useState<Snapshot[]>([]);
  const [restoreId, setRestoreId] = useState<string | null>(null);

  useEffect(() => {
    if (currentProject) {
      setSnapshots(loadSnapshots(currentProject.id));
    }
  }, [currentProject?.id]);

  // Auto-snapshot every 10 minutes
  useEffect(() => {
    if (!currentProject) return;
    const interval = setInterval(() => {
      createSnapshot(true);
    }, 10 * 60 * 1000);
    return () => clearInterval(interval);
  }, [currentProject?.id]);

  const createSnapshot = useCallback((auto = false) => {
    if (!currentProject) return;
    const id = crypto.randomUUID?.() || String(Date.now());
    const snapshot: Snapshot = {
      id,
      timestamp: new Date().toISOString(),
      title: currentProject.title,
      pageCount: currentProject.pages.length,
      wordCount: countWords(currentProject),
      auto,
    };

    // Save project data
    try {
      localStorage.setItem(getSnapshotDataKey(currentProject.id, id), JSON.stringify(currentProject));
    } catch {
      toast.error('No se pudo guardar la instantánea (almacenamiento lleno).');
      return;
    }

    const current = loadSnapshots(currentProject.id);
    const updated = [snapshot, ...current].slice(0, MAX_SNAPSHOTS);

    // Clean up removed snapshot data
    current.slice(MAX_SNAPSHOTS - 1).forEach(s => {
      localStorage.removeItem(getSnapshotDataKey(currentProject.id, s.id));
    });

    saveSnapshots(currentProject.id, updated);
    setSnapshots(updated);
    if (!auto) toast.success('Instantánea creada');
  }, [currentProject]);

  const handleRestore = useCallback((snapshotId: string) => {
    if (!currentProject) return;
    try {
      const raw = localStorage.getItem(getSnapshotDataKey(currentProject.id, snapshotId));
      if (!raw) { toast.error('Datos de instantánea no encontrados'); return; }
      const data = JSON.parse(raw) as Project;

      // Create a backup before restoring
      createSnapshot(false);

      updateCurrent(() => ({
        ...data,
        id: currentProject.id, // Keep current ID
        metadata: { ...data.metadata, modified: new Date().toISOString() },
      }));
      toast.success('Proyecto restaurado desde instantánea');
    } catch {
      toast.error('Error al restaurar');
    }
    setRestoreId(null);
  }, [currentProject, updateCurrent, createSnapshot]);

  const handleDelete = useCallback((snapshotId: string) => {
    if (!currentProject) return;
    localStorage.removeItem(getSnapshotDataKey(currentProject.id, snapshotId));
    const updated = snapshots.filter(s => s.id !== snapshotId);
    saveSnapshots(currentProject.id, updated);
    setSnapshots(updated);
    toast.success('Instantánea eliminada');
  }, [currentProject, snapshots]);

  if (!currentProject) return null;

  return (
    <div className="max-w-2xl mx-auto p-6 space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold flex items-center gap-2">
          <Clock className="h-4 w-4 text-primary" /> Historial de versiones
        </h3>
        <Button size="sm" className="h-7 text-xs gap-1" onClick={() => createSnapshot(false)}>
          <Save className="h-3 w-3" /> Crear instantánea
        </Button>
      </div>

      <p className="text-xs text-muted-foreground">
        Se crean instantáneas automáticas cada 10 minutos. Máximo {MAX_SNAPSHOTS} instantáneas guardadas.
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
                title="Restaurar"
                onClick={() => setRestoreId(snap.id)}
              >
                <RotateCcw className="h-3 w-3" />
              </Button>
              <Button
                variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive"
                title="Eliminar"
                onClick={() => handleDelete(snap.id)}
              >
                <Trash2 className="h-3 w-3" />
              </Button>
            </div>
          ))}
        </div>
      )}

      <AlertDialog open={!!restoreId} onOpenChange={() => setRestoreId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Restaurar instantánea?</AlertDialogTitle>
            <AlertDialogDescription>
              Se creará una copia de seguridad del estado actual antes de restaurar. Los cambios no guardados se perderán.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => restoreId && handleRestore(restoreId)}>
              Restaurar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
