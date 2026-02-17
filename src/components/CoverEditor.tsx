import { useState, useRef, useCallback } from 'react';
import { useProjectStore } from '@/stores/ProjectProvider';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Switch } from '@/components/ui/switch';
import { ImageIcon, Upload, Trash2, GripVertical } from 'lucide-react';

export function CoverEditor() {
  const { currentProject, updateCurrent } = useProjectStore();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);

  const handlePointerDown = useCallback((e: React.PointerEvent) => {
    e.preventDefault();
    setDragging(true);
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  }, []);

  const handlePointerMove = useCallback((e: React.PointerEvent) => {
    if (!dragging || !previewRef.current) return;
    const rect = previewRef.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
    updateCurrent(p => ({ ...p, cover: { ...p.cover, textPosition: { x, y } } }));
  }, [dragging, updateCurrent]);

  const handlePointerUp = useCallback(() => {
    setDragging(false);
  }, []);

  if (!currentProject) return null;

  const cover = currentProject.cover;
  const showText = cover.showTextOverlay ?? true;
  const pos = cover.textPosition ?? { x: 50, y: 50 };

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

  const hasAnyText = cover.titleText || cover.subtitleText || cover.authorText;

  return (
    <div className="flex gap-6 p-6 h-full overflow-auto">
      {/* Preview */}
      <div className="flex-1 flex items-start justify-center">
        <div
          ref={previewRef}
          className="w-[360px] aspect-[2/3] rounded-xl overflow-hidden shadow-2xl border border-border relative bg-muted"
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          style={cover.backgroundImage ? {
            backgroundImage: `url(${cover.backgroundImage})`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
          } : undefined}
        >
          {!cover.backgroundImage && (
            <div className="absolute inset-0 flex items-center justify-center text-muted-foreground text-sm">
              Sube una imagen de portada
            </div>
          )}

          {/* Draggable text overlay */}
          {showText && hasAnyText && (
            <div
              className="absolute select-none"
              style={{
                left: `${pos.x}%`,
                top: `${pos.y}%`,
                transform: 'translate(-50%, -50%)',
                cursor: dragging ? 'grabbing' : 'grab',
              }}
              onPointerDown={handlePointerDown}
            >
              <div className="bg-black/90 px-5 py-3 rounded flex flex-col items-center gap-1 min-w-[140px]">
                <GripVertical className="h-3 w-3 text-white/40 mb-1" />
                {cover.titleText && (
                  <h1 className="text-white font-sans text-lg font-bold leading-tight text-center">
                    {cover.titleText}
                  </h1>
                )}
                {cover.subtitleText && (
                  <p className="text-white/80 font-sans text-xs italic text-center">
                    {cover.subtitleText}
                  </p>
                )}
                {cover.authorText && (
                  <p className="text-white/70 font-sans text-[11px] mt-1 text-center">
                    {cover.authorText}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Controls */}
      <div className="w-[320px] space-y-5 shrink-0">
        <div>
          <h3 className="text-sm font-semibold mb-1">Editor de Portada</h3>
          <p className="text-xs text-muted-foreground">Sube una imagen y opcionalmente añade texto</p>
        </div>

        <Separator />

        {/* Background image */}
        <div className="space-y-2">
          <Label className="text-xs flex items-center gap-1.5">
            <ImageIcon className="h-3.5 w-3.5" /> Imagen de portada
          </Label>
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

        {/* Text overlay toggle */}
        <div className="flex items-center justify-between">
          <Label className="text-xs">Mostrar texto sobre la imagen</Label>
          <Switch
            checked={showText}
            onCheckedChange={(v) => updateCover({ showTextOverlay: v })}
          />
        </div>

        {/* Text fields (only when enabled) */}
        {showText && (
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
            <p className="text-[10px] text-muted-foreground">
              Arrastra el cuadro negro en la vista previa para reposicionar el texto.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
