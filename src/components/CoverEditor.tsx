import { useState, useRef } from 'react';
import { useProjectStore } from '@/stores/ProjectProvider';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { ImageIcon, Upload, Trash2, Palette } from 'lucide-react';
import { cn } from '@/lib/utils';

const templates = [
  { id: 'fantasy', name: 'Fantasía Épica', bg: 'from-purple-900 via-indigo-900 to-slate-900', titleColor: 'text-amber-300', subtitleColor: 'text-purple-200' },
  { id: 'horror', name: 'Terror Oscuro', bg: 'from-red-950 via-gray-900 to-black', titleColor: 'text-red-400', subtitleColor: 'text-gray-400' },
  { id: 'scifi', name: 'Ciencia Ficción', bg: 'from-cyan-900 via-blue-950 to-slate-900', titleColor: 'text-cyan-300', subtitleColor: 'text-blue-200' },
  { id: 'adventure', name: 'Aventura Clásica', bg: 'from-amber-900 via-orange-900 to-stone-900', titleColor: 'text-amber-200', subtitleColor: 'text-orange-200' },
  { id: 'minimal', name: 'Minimalista', bg: 'from-zinc-900 via-neutral-900 to-stone-900', titleColor: 'text-white', subtitleColor: 'text-zinc-400' },
  { id: 'children', name: 'Infantil', bg: 'from-pink-800 via-purple-800 to-indigo-800', titleColor: 'text-yellow-300', subtitleColor: 'text-pink-200' },
];

export function CoverEditor() {
  const { currentProject, updateCurrent } = useProjectStore();
  const [selectedTemplate, setSelectedTemplate] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!currentProject) return null;

  const cover = currentProject.cover;
  const template = templates.find(t => t.id === selectedTemplate);

  const updateCover = (updates: Partial<typeof cover>) => {
    updateCurrent(p => ({ ...p, cover: { ...p.cover, ...updates } }));
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      updateCover({ backgroundImage: ev.target?.result as string });
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleImageUrl = () => {
    const url = prompt('URL de la imagen de portada:');
    if (url) updateCover({ backgroundImage: url });
  };

  return (
    <div className="flex gap-6 p-6 h-full overflow-auto">
      {/* Preview */}
      <div className="flex-1 flex items-start justify-center">
        <div
          className={cn(
            "w-[360px] aspect-[2/3] rounded-xl overflow-hidden shadow-2xl border border-border relative flex flex-col items-center justify-center text-center p-8",
            !cover.backgroundImage && (template?.bg || 'from-purple-900 via-indigo-900 to-slate-900'),
            !cover.backgroundImage && 'bg-gradient-to-b'
          )}
          style={cover.backgroundImage ? {
            backgroundImage: `linear-gradient(to bottom, rgba(0,0,0,0.3), rgba(0,0,0,0.7)), url(${cover.backgroundImage})`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
          } : undefined}
        >
          <div className="relative z-10 flex flex-col items-center gap-4">
            <h1 className={cn(
              "text-3xl font-bold font-narrative leading-tight",
              template?.titleColor || 'text-amber-300'
            )}>
              {cover.titleText || 'Título'}
            </h1>
            {cover.subtitleText && (
              <p className={cn(
                "text-sm italic max-w-[280px]",
                template?.subtitleColor || 'text-purple-200'
              )}>
                {cover.subtitleText}
              </p>
            )}
            <div className="mt-auto pt-8">
              <p className="text-sm text-white/70">{cover.authorText || 'Autor'}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="w-[320px] space-y-5 shrink-0">
        <div>
          <h3 className="text-sm font-semibold mb-1">Editor de Portada</h3>
          <p className="text-xs text-muted-foreground">Personaliza la portada de tu librojuego</p>
        </div>

        <Separator />

        {/* Text fields */}
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label className="text-xs">Título</Label>
            <Input
              value={cover.titleText}
              onChange={e => updateCover({ titleText: e.target.value })}
              className="h-8 text-sm"
              placeholder="Título del libro"
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Subtítulo</Label>
            <Input
              value={cover.subtitleText}
              onChange={e => updateCover({ subtitleText: e.target.value })}
              className="h-8 text-sm"
              placeholder="Una frase descriptiva..."
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Autor</Label>
            <Input
              value={cover.authorText}
              onChange={e => updateCover({ authorText: e.target.value })}
              className="h-8 text-sm"
              placeholder="Tu nombre"
            />
          </div>
        </div>

        <Separator />

        {/* Background image */}
        <div className="space-y-2">
          <Label className="text-xs flex items-center gap-1.5"><ImageIcon className="h-3.5 w-3.5" /> Imagen de fondo</Label>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" className="h-7 text-xs gap-1 flex-1" onClick={() => fileInputRef.current?.click()}>
              <Upload className="h-3 w-3" /> Subir
            </Button>
            <Button variant="outline" size="sm" className="h-7 text-xs gap-1 flex-1" onClick={handleImageUrl}>
              <ImageIcon className="h-3 w-3" /> URL
            </Button>
            {cover.backgroundImage && (
              <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => updateCover({ backgroundImage: null })}>
                <Trash2 className="h-3 w-3" />
              </Button>
            )}
          </div>
          <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
        </div>

        <Separator />

        {/* Templates */}
        <div className="space-y-2">
          <Label className="text-xs flex items-center gap-1.5"><Palette className="h-3.5 w-3.5" /> Plantillas</Label>
          <div className="grid grid-cols-2 gap-2">
            {templates.map(t => (
              <button
                key={t.id}
                onClick={() => setSelectedTemplate(t.id)}
                className={cn(
                  "rounded-lg h-16 bg-gradient-to-b text-[10px] font-medium transition-all border-2 flex items-end p-2",
                  t.bg,
                  selectedTemplate === t.id ? 'border-primary ring-1 ring-primary' : 'border-transparent hover:border-border'
                )}
              >
                <span className={t.titleColor}>{t.name}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
