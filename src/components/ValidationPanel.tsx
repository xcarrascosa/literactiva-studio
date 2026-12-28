import { useMemo } from 'react';
import { useProjectStore } from '@/stores/ProjectProvider';
import { validateProject, getProjectStats } from '@/lib/validation';
import { AlertTriangle, XCircle, Info, CheckCircle2, BookOpen, FileText, GitBranch, Swords, Image as ImageIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

const issueIcons = {
  error: <XCircle className="h-4 w-4 text-destructive shrink-0" />,
  warning: <AlertTriangle className="h-4 w-4 text-warning shrink-0" />,
  info: <Info className="h-4 w-4 text-accent shrink-0" />,
};

const categoryLabels: Record<string, string> = {
  orphan: 'Inaccesible',
  deadend: 'Sin salida',
  loop: 'Bucle',
  incomplete: 'Incompleta',
  structure: 'Estructura',
};

export function ValidationPanel({ openEditor }: { openEditor: () => void }) {
  const { currentProject, selectPage } = useProjectStore();

  const issues = useMemo(
    () => (currentProject ? validateProject(currentProject) : []),
    [currentProject]
  );

  const stats = useMemo(
    () => (currentProject ? getProjectStats(currentProject) : null),
    [currentProject]
  );

  if (!currentProject) return null;

  const errors = issues.filter(i => i.type === 'error').length;
  const warnings = issues.filter(i => i.type === 'warning').length;

  return (
    <div className="max-w-2xl mx-auto p-6 space-y-8 animate-fade-in">
      {/* Stats Grid */}
      <div>
        <h3 className="text-sm font-semibold mb-4 flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-primary" /> Estadísticas del proyecto
        </h3>
        {stats && (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <StatCard icon={<FileText className="h-4 w-4" />} label="Escenas" value={stats.totalPages} />
            <StatCard icon={<BookOpen className="h-4 w-4" />} label="Palabras" value={stats.totalWords.toLocaleString()} />
            <StatCard icon={<GitBranch className="h-4 w-4" />} label="Decisiones" value={stats.totalChoices} />
            <StatCard icon={<Swords className="h-4 w-4" />} label="Desenlaces" value={stats.endings} />
            <StatCard icon={<BookOpen className="h-4 w-4" />} label="Finales sin muerte" value={stats.endings-stats.deaths} />
            <StatCard icon={<Swords className="h-4 w-4" />} label="Muertes" value={stats.deaths} />
            <StatCard icon={<ImageIcon className="h-4 w-4" />} label="Con imágenes" value={stats.pagesWithImages} />
            <StatCard icon={<GitBranch className="h-4 w-4" />} label="Accesibles desde el inicio" value={stats.reachable} />
            <StatCard icon={<FileText className="h-4 w-4" />} label="Media opciones/esc." value={stats.avgChoicesPerPage} />
          </div>
        )}
      </div>

      {/* Validation */}
      <div>
        <h3 className="text-sm font-semibold mb-4 flex items-center gap-2">
          {errors === 0 && warnings === 0 ? (
            <CheckCircle2 className="h-4 w-4 text-success" />
          ) : errors > 0 ? (
            <XCircle className="h-4 w-4 text-destructive" />
          ) : (
            <AlertTriangle className="h-4 w-4 text-warning" />
          )}
          Validación
          {issues.length > 0 && (
            <span className="text-xs text-muted-foreground font-normal ml-1">
              ({errors} errores, {warnings} avisos)
            </span>
          )}
        </h3>

        {issues.length === 0 ? (
          <div className="rounded-lg border border-success/30 bg-success/5 p-4 text-center">
            <CheckCircle2 className="h-6 w-6 text-success mx-auto mb-2" />
            <p className="text-sm text-success">¡Todo correcto! No se encontraron problemas.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {issues.map((issue, i) => (
              <button
                key={i}
                disabled={!issue.pageId}
                onClick={() => { selectPage(issue.pageId); openEditor(); }}
                className={cn(
                  "w-full text-left rounded-lg border p-3 flex items-start gap-3 transition-colors",
                  issue.type === 'error' && "border-destructive/30 bg-destructive/5 hover:bg-destructive/10",
                  issue.type === 'warning' && "border-warning/30 bg-warning/5 hover:bg-warning/10",
                  issue.type === 'info' && "border-accent/30 bg-accent/5 hover:bg-accent/10",
                  issue.pageId && "cursor-pointer",
                  !issue.pageId && "cursor-default",
                )}
              >
                {issueIcons[issue.type]}
                <div className="flex-1 min-w-0">
                  <p className="text-sm">{issue.message}</p>
                  <span className="text-xs text-muted-foreground mt-0.5 inline-block">
                    {categoryLabels[issue.category]}{issue.pageId && ' · Editar escena →'}
                  </span>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function StatCard({ icon, label, value }: { icon: React.ReactNode; label: string; value: string | number }) {
  return (
    <div className="rounded-lg border border-border bg-card p-3 flex items-center gap-3">
      <div className="text-primary">{icon}</div>
      <div>
        <p className="text-lg font-bold leading-none">{value}</p>
        <p className="text-xs text-muted-foreground mt-0.5">{label}</p>
      </div>
    </div>
  );
}
