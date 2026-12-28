import {useState} from 'react';
import {Button} from './ui/button';
import {toast} from 'sonner';
import {imageToBase64} from '@/lib/imageUtils';

export function Crop({src,w,h,apply}:{src:string;w:number;h:number;apply:(url:string)=>void}) {
  const [x,X]=useState(50),[y,Y]=useState(50),[zoom,Z]=useState(100);
  const [open,show]=useState(false);
  async function crop(){
    try {
      const img=new Image();
      img.src=await imageToBase64(src);
      await img.decode();
      const scale=Math.max(w/img.width,h/img.height)*zoom/100;
      const canvas=document.createElement('canvas');
      canvas.width=w;canvas.height=h;
      const ctx=canvas.getContext('2d');
      ctx.fillStyle='white';ctx.fillRect(0,0,w,h);
      ctx.drawImage(img,(w-img.width*scale)*x/100,(h-img.height*scale)*y/100,img.width*scale,img.height*scale);
      apply(canvas.toDataURL('image/jpeg',0.95));
      show(false);
    } catch {toast.error('No se pudo recortar. Prueba con un archivo local.')}
  }
  return <div className="space-y-2 text-sm">
    <Button size="sm" variant="outline" onClick={()=>show(!open)}>{open?'Cancelar':'Ajustar encuadre'}</Button>
    {open && <>
      <div className="overflow-hidden mx-auto w-40 bg-white" style={{aspectRatio:w/h}}>
        <img src={src} alt="Encuadre" className="w-full h-full object-cover" style={{objectPosition:x+'% '+y+'%',transformOrigin:x+'% '+y+'%',transform:'scale('+zoom/100+')'}}/>
      </div>
      {([['Horizontal',x,X],['Vertical',y,Y],['Zoom',zoom,Z]] as const).map(([label,v,set],i)=>
        <label key={label} className="flex justify-between">{label}<input type="range" min={i===2?100:0} max={i===2?300:100} value={v} onChange={e=>set(+e.target.value)}/></label>)}
      <Button size="sm" onClick={crop}>Aplicar recorte · {w} × {h}</Button>
      <p className="text-xs">El recorte reemplaza la imagen de esta portada. Puedes deshacerlo. Ampliar no añade detalle.</p>
    </>}
  </div>
}
