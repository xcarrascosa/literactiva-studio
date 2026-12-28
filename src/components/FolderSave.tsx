import {useEffect,useState} from 'react';
import {FolderOpen,Save} from 'lucide-react';
import {toast} from 'sonner';
import {Button} from './ui/button';
import {Input} from './ui/input';
import {Dialog,DialogContent,DialogTitle,DialogDescription} from './ui/dialog';
import {linked,pickFolder,permit,reveal} from '@/lib/folders';
import {useProjectStore} from '@/stores/ProjectProvider';
import {libraryTitle} from '@/types/project';

export function FolderSave(){
  const {currentProject:book,saveFolder,saveStatus}=useProjectStore();
  const [link,set]=useState<Awaited<ReturnType<typeof linked>>>();
  const [ready,loaded]=useState(false);
  const [busy,wait]=useState(false);
  const [name,change]=useState('');
  const [show,dialog]=useState(false);
  const id=book.id;
  useEffect(()=>{
    let live=true;
    const refresh=()=>linked(id).then(l=>{if(live){set(l);loaded(true)}}).catch(()=>toast.error('No se pudo consultar la carpeta'));
    refresh();
    window.addEventListener('folder-change',refresh);
    return ()=>{live=false;window.removeEventListener('folder-change',refresh)};
  },[id]);
  const choose=()=>{
    change(libraryTitle(book).replace(/[<>:"/\\|?*]/g,'-').slice(0,90));
    dialog(true);
  };
  async function save(create:boolean){
    if(busy||!ready)return;
    if(!link&&!create){choose();return}
    wait(true);
    try {
      const parent=create?await pickFolder():undefined;
      if(!create && await permit(link)!=='granted') throw Error('Se necesita permiso de escritura. Puedes elegir otra carpeta.');
      await saveFolder(parent?{parent,name:name.trim()}:undefined);
      dialog(false);
      toast.success('Proyecto e imágenes guardados en '+(create?name:link.dir.name));
    }catch(error){
      if(error.name!=='AbortError')toast.error(error.message);
    }finally{wait(false)}
  }
  const pending=link && link.modified!==book.metadata.modified;
  return <>
    {link && <Button variant="ghost" size="sm" title={'Mostrar carpeta contenedora · '+link.dir.name} aria-label="Mostrar carpeta contenedora"
      onClick={()=>reveal(link).catch(e=>{if(e.name!=='AbortError')toast.error('No se pudo abrir la carpeta')})}>
      <FolderOpen className="w-4 h-4"/><span className="hidden xl:inline max-w-28 truncate">{link.dir.name}</span>
    </Button>}
    <Button id="folder-save" variant="ghost" size="sm" aria-label="Guardar" disabled={!ready||busy}
      title={link?'Guardar en '+link.dir.name:'Elegir carpeta de proyecto'} onClick={()=>save(false)}>
      <Save className="h-4 w-4"/><span className="hidden sm:inline">Guardar</span>
      {link && <span role="status" className={pending && saveStatus==='saved'?'text-destructive':'text-muted-foreground'}>
        {saveStatus==='saving'?'Guardando…':pending?'Pendiente':'✓'}
      </span>}
    </Button>
    <Button size="sm" variant="ghost" disabled={busy} onClick={choose} title="Cambiar la carpeta activa y conservar la anterior">Guardar como…</Button>
    <Dialog open={show} onOpenChange={v=>!busy&&dialog(v)}><DialogContent>
      <DialogTitle>Guardar en una carpeta de proyecto</DialogTitle>
      <DialogDescription>Elige la carpeta que contendrá el libro. Crearemos dentro una carpeta nueva con el archivo .literactiva, las ilustraciones y las portadas. Los cambios se guardarán allí automáticamente. La biblioteca local conserva el historial.</DialogDescription>
      <label>Nombre de la nueva carpeta<Input maxLength={90} value={name} onChange={e=>change(e.target.value)}/></label>
      {link && <p className="text-sm">La carpeta anterior «{link.dir.name}» quedará como copia independiente.</p>}
      <Button disabled={busy||!name.trim()} onClick={()=>save(true)}>{busy?'Guardando…':'Elegir ubicación…'}</Button>
    </DialogContent></Dialog>
  </>;
}
