import { updateBookDetails } from '@/lib/edition';
import { useState, useRef, useCallback } from 'react';
import { useProjectStore } from '@/stores/ProjectProvider';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Switch } from '@/components/ui/switch';
import { ImageIcon, Upload, Trash2, GripVertical, AlertTriangle } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

import type {Edition,CoverConfig} from '@/types/project';
import {defaults,trim} from '@/lib/print/settings';
import {Crop} from './Crop';
const MAX_FILE_SIZE_MB = 15;
const MAX_FILE_SIZE = MAX_FILE_SIZE_MB * 1024 * 1024;
const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const MAX_DIMENSION = 4000;

function validateImageFile(file: File): string | null {
  if (!ACCEPTED_TYPES.includes(file.type)) {
    return `Formato no soportado. Usa JPG, PNG, WebP o GIF.`;
  }
  if (file.size > MAX_FILE_SIZE) {
    return `La imagen es demasiado grande (${(file.size / 1024 / 1024).toFixed(1)} MB). Máximo ${MAX_FILE_SIZE_MB} MB.`;
  }
  return null;
}

function resizeImageIfNeeded(dataUrl: string, maxDim: number): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      if (img.width <= maxDim && img.height <= maxDim) {
        resolve(dataUrl);
        return;
      }
      const scale = Math.min(maxDim / img.width, maxDim / img.height);
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

export function CoverEditor() {
  const { currentProject, updateCurrent } = useProjectStore();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const [format,select]=useState<Edition|''>('');
  const projectId = currentProject?.id;
  const updateCover=useCallback((updates:Partial<CoverConfig>)=>{
    const field=Object.keys(updates)[0];
    updateCurrent(p=>{
      // FileReader and image decoding may finish after a switch of books.
      if (p.id !== projectId) return p;
      if(!format)return {...p,cover:{...p.cover,...updates}};
      const covers={...p.settings.covers};
      covers[format]={...(covers[format]??p.cover),...updates};
      return {...p,settings:{...p.settings,covers}};
    },field==='backgroundImage'?undefined:'cover:'+format+field);
  },[updateCurrent,format,projectId]);
  const [dragging, setDragging] = useState(false);
  const { toast } = useToast();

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
    updateCover({textPosition:{x,y}});
  }, [dragging, updateCover]);

  const handlePointerUp = useCallback(() => {
    setDragging(false);
  }, []);

  if (!currentProject) return null;

  const custom=format && currentProject.settings.covers?.[format];
  const cover=custom || currentProject.cover;
  const size=trim(currentProject.settings.print??defaults);
  const [w,h]=format==='pdf'?[Math.round(size.width*300/72),Math.round(size.height*300/72)]:
    format==='epub'||format==='kdp'?[1600,2560]:[1200,1800];
  const showText = cover.showTextOverlay ?? true;
  const pos = cover.textPosition ?? { x: 50, y: 50 };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    const error = validateImageFile(file);
    if (error) {
      toast({ title: 'Error de imagen', description: error, variant: 'destructive' });
      e.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = async (ev) => {
      const raw = ev.target?.result as string;
      const resized = await resizeImageIfNeeded(raw, MAX_DIMENSION);
      updateCover({ backgroundImage: resized });
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleImageUrl = () => {
    const url = prompt('URL de la imagen de portada:');
    if (url) {
      if (!/^https?:\/\/.+/.test(url)) {
        toast({ title: 'URL inválida', description: 'Introduce una URL válida (https://...)', variant: 'destructive' });
        return;
      }
      updateCover({ backgroundImage: url });
    }
  };

  const hasAnyText = cover.titleText || cover.subtitleText || cover.authorText;

  return (
    <div className="flex flex-col md:flex-row gap-6 p-6 h-full overflow-auto">
      {/* Preview */}
      <div className="md:flex-1 flex items-start justify-center">
        <div
          ref={previewRef}
          className="w-[360px] max-w-full rounded-xl overflow-hidden shadow-2xl border border-border relative bg-muted"
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          style={{aspectRatio:w/h,...(cover.backgroundImage ? {
            backgroundImage: `url(${cover.backgroundImage})`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
          } : {})}}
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
      <div className="w-full md:w-[320px] space-y-5 shrink-0">
        <div>
          <h3 className="text-sm font-semibold mb-1">Editor de Portada</h3>
          <select aria-label="Portada por formato" className="w-full rounded border p-2 text-sm bg-card" value={format} onChange={e=>select(e.target.value as Edition)}>
            <option value="">General</option>{Object.entries({html:'HTML',itch:'itch.io',epub:'EPUB',kdp:'Kindle',pdf:'PDF',word:'Word'}).map(([k,label])=><option key={k} value={k}>{label}{currentProject.settings.covers?.[k]?' · personalizada':''}</option>)}
          </select>
          <p className="text-xs my-2">Tamaño orientativo · {w} × {h} px {format==='pdf'?'para el frontal a 300 ppp según el formato guardado, sin sangrado ni lomo.':''}</p>
          {format && !custom && <p className="text-xs">Usa la general. Cualquier cambio aquí crea una portada exclusiva para esta edición.</p>}
          {custom && <button className="text-xs underline" onClick={()=>updateCurrent(p=>{
            const covers={...p.settings.covers};delete covers[format];
            return {...p,settings:{...p.settings,covers}};
          })}>Volver a la portada general</button>}
          {cover.backgroundImage && <Crop key={format+cover.backgroundImage.slice(-40)} src={cover.backgroundImage} w={w} h={h} apply={backgroundImage=>updateCover({backgroundImage})}/>}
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
          <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="hidden" onChange={handleImageUpload} />
          <p className="text-[10px] text-muted-foreground flex items-center gap-1">
            <AlertTriangle className="h-3 w-3" /> Máx. {MAX_FILE_SIZE_MB} MB · JPG, PNG, WebP o GIF
          </p>
        </div>

        <Separator />

        <div className="space-y-1">
          <Label htmlFor="book-author">Autor del libro</Label>
          <Input id="book-author" value={currentProject.author} onChange={event => {
            const author = event.target.value;
            updateCurrent(p => updateBookDetails(p, {author}), 'book-author');
          }} />
          <p className="text-xs text-muted-foreground">Este nombre se incluye en los datos de las exportaciones, incluso si ocultas el texto de portada.</p>
        </div>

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
                maxLength={100}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Subtítulo</Label>
              <Input
                value={cover.subtitleText}
                onChange={e => updateCover({ subtitleText: e.target.value })}
                className="h-8 text-sm"
                placeholder="Una frase descriptiva..."
                maxLength={200}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Autor en esta portada</Label>
              <Input
                value={cover.authorText}
                onChange={e => updateCover({ authorText: e.target.value })}
                className="h-8 text-sm"
                placeholder="Nombre en la portada"
                maxLength={100}
              />
            </div>
            {cover.authorText !== currentProject.author && (
              <p role="status" className="text-sm">El nombre de portada difiere del autor del libro. Revisa ambos antes de publicar.</p>
            )}
            <p className="text-[10px] text-muted-foreground">
              Arrastra el cuadro negro en la vista previa para reposicionar el texto.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
