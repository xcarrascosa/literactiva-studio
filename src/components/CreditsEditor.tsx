import { useProjectStore } from '@/stores/ProjectProvider';
import { RichTextEditor } from '@/components/RichTextEditor';

export function CreditsEditor() {
  const { currentProject, updateCurrent } = useProjectStore();

  if (!currentProject) return null;

  return (
    <div className="max-w-2xl mx-auto p-6 space-y-4">
      <div>
        <h3 className="text-sm font-semibold mb-1">Página de Créditos</h3>
        <p className="text-xs text-muted-foreground">
          Esta página aparecerá entre la portada y el contenido del libro en las exportaciones PDF y ePub, y como una página clicable en HTML.
        </p>
      </div>
      <RichTextEditor
        content={currentProject.credits || ''}
        onChange={(html) => updateCurrent(p => ({ ...p, credits: html }), 'credits')}
      />
    </div>
  );
}
