import {useState,useMemo} from 'react';
import {useProjectStore} from '@/stores/ProjectProvider';
import {inventory} from '@/lib/gallery';
import {Dialog,DialogContent,DialogTitle,DialogDescription} from './ui/dialog';
import {Button} from './ui/button';
import {Input} from './ui/input';

async function read(file:File) {
  if(file.size>12*1024*1024 || !/^image\/(png|jpeg|webp|gif)$/i.test(file.type)) throw Error('Usa PNG, JPG, WebP o GIF de hasta 12 MB.');
  const url=await new Promise<string>((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(String(reader.result));
    reader.onerror=()=>reject(Error('Error de lectura'));
    reader.readAsDataURL(file);
  });
  const image=new Image();
  image.src=url;
  await image.decode();
  return {url,name:file.name};
}

export function Gallery({insert,close}:{insert:(src:string,alt:string)=>void; close:()=>void}) {
  const {currentProject:book,updateCurrent}=useProjectStore();
  const items=useMemo(()=>inventory(book),[book]);
  const [src,set]=useState('');
  const [alt,describe]=useState('');
  const [error,warn]=useState('');
  const [busy,wait]=useState(false);
  const itemsSaved=book.settings.gallery??[];
  async function upload(files:File[]) {
    wait(true);warn('');
    try {
      const additions=[];
      for (const file of files) additions.push(await read(file));
      updateCurrent(p=>{
        if(p.id!==book.id)return p;
        const gallery=[...(p.settings.gallery??[])];
        for(const item of additions) if(!gallery.some(g=>g.url===item.url)) gallery.push(item);
        return {...p,settings:{...p.settings,gallery}};
      });
      if(additions.length)set(additions[0].url);
    } catch(e){warn((e as Error).message)} finally{wait(false)}
  }
  return <Dialog open onOpenChange={v=>!v&&close()}><DialogContent className="max-h-[90dvh] overflow-auto">
    <DialogTitle>Imágenes del libro</DialogTitle>
    <DialogDescription>Sube una o varias imágenes y elige cuál insertar en el cursor. Puedes reutilizarlas en distintas escenas.</DialogDescription>
    <Input aria-label="Subir a la galería" type="file" accept="image/png,image/jpeg,image/gif,image/webp" multiple disabled={busy}
      onChange={e=>{void upload(Array.from(e.target.files));e.target.value=''}}/>
    {error && <p role="alert">{error}</p>}
    <div className="grid grid-cols-3 gap-2 max-h-64 overflow-auto">
      {items.map(({url,name,uses},i)=><div key={i} className="min-w-0">
        <button className="rounded border-2 p-1 w-full text-xs aria-pressed:border-primary" aria-pressed={src===url} onClick={()=>set(url)}>
          <img src={url} alt="" className="w-full h-20 object-contain"/><span className="block truncate">{name}</span>
          {[...uses].join(', ')||'Sin usar'}
        </button>
        {!uses.size && <button className="text-xs underline" onClick={()=>{
          if(src===url)set('');
          updateCurrent(p=>({...p,settings:{...p.settings,gallery:itemsSaved.filter(g=>g.url!==url)}}));
        }}>Quitar</button>}
      </div>)}
    </div>
    <Input placeholder="O pega una URL https://…" aria-label="URL de imagen" value={src.startsWith('http')?src:''} onChange={e=>set(e.target.value)}/>
    <Input placeholder="Texto alternativo (opcional)" aria-label="Texto alternativo" value={alt} onChange={e=>describe(e.target.value)}/>
    <Button disabled={busy||!(/^(https?:\/\/\S+|data:image\/.+|\/.+)$/i.test(src))} onClick={()=>{insert(src,alt);close()}}>Insertar en el texto</Button>
  </DialogContent></Dialog>
}
