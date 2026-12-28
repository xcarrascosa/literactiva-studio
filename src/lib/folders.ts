import {openDB} from 'idb';
import {inventory} from './gallery';
import {desktop} from './localFiles';
import {embeddedBook} from './projectFile';
import type {Project} from '@/types/project';

type Dir = FileSystemDirectoryHandle & {
  requestPermission(o:{mode:'readwrite'}):Promise<PermissionState>;
  queryPermission(o:{mode:'readwrite'}):Promise<PermissionState>;
  values():AsyncIterableIterator<FileSystemHandle>;
};
interface Link {dir:Dir; file:string; stamp:string; modified:string}
const api=window as Window & {
  showDirectoryPicker?(o:{mode:'readwrite';startIn?:Dir}):Promise<Dir>;
  showOpenFilePicker?(o:{startIn:Dir}):Promise<FileSystemFileHandle[]>;
};
export const folders=desktop && !!api.showDirectoryPicker;
export const pickFolder=()=>api.showDirectoryPicker({mode:'readwrite'});
const db=()=>openDB('literactiva-folders',1,{upgrade:d=>d.createObjectStore('links')});
async function withLinks<T>(fn:(d:Awaited<ReturnType<typeof db>>)=>Promise<T>){
  const d=await db();
  try{return await fn(d)} finally {d.close()}
}
export const linked=(id:string):Promise<Link|undefined>=>withLinks(d=>d.get('links',id));
const bind=(id:string,link:Link)=>withLinks(d=>d.put('links',link,id));
export const permit=(link:Link)=>link.dir.requestPermission({mode:'readwrite'});
export async function reveal(link:Link){
  await api.showOpenFilePicker({startIn:link.dir});
}
async function stamp(file:FileSystemFileHandle){
  const f=await file.getFile();
  return f.lastModified+'-'+f.size;
}
async function write(handle:FileSystemFileHandle,content:Blob|string){
  const stream=await handle.createWritable();
  try{await stream.write(content);await stream.close()}
  catch(error){await stream.abort().catch(()=>{});throw error}
}
async function illustrations(dir:Dir,book:Project){
  for(const item of inventory(book)){
    const mime=/^data:image\/(png|jpeg|gif|webp|avif);base64,/i.exec(item.url);
    if(!mime)throw Error('Imagen incompatible · '+item.name);
    const blob=await (await fetch(item.url)).blob();
    const hash=await crypto.subtle.digest('SHA-256',await blob.arrayBuffer());
    const key=Array.from(new Uint8Array(hash).slice(0,12),b=>b.toString(16).padStart(2,'0')).join('');
    const cover=[...item.uses].some(u=>u.startsWith('Portada'));
    const sub=await dir.getDirectoryHandle(cover?'Portadas':'Imágenes',{create:true});
    const handle=await sub.getFileHandle((cover?'portada-':'imagen-')+key+'.'+mime[1].toLowerCase(),{create:true});
    if(!(await handle.getFile()).size)await write(handle,blob);
  }
}

// A library commit precedes each mirror write. Never replace a file edited outside Studio.
export async function mirror(book:Project,create?:{parent:Dir;name:string}){
  return navigator.locks.request('literactiva-folder-'+book.id,async()=>{
    let link=await linked(book.id);
    if(!create && !link)return;
    const project=await embeddedBook(book);
    const data=JSON.stringify({format:'literactiva',version:1,project});
    if(create){
      const {parent,name}=create;
      if(!name.trim() || /[<>:"/\\|?*]|[. ]$/.test(name) || /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(name))throw Error('Elige un nombre de carpeta válido.');
      try{
        await parent.getDirectoryHandle(name);
        throw Error('Esa carpeta ya existe. Elige otro nombre para conservar el original.');
      }catch(e){if(e.name!=='NotFoundError')throw e}
      link={dir:await parent.getDirectoryHandle(name,{create:true}) as Dir,file:name+'.literactiva',stamp:'',modified:''};
    }
    const {dir,file}=link;
    if(await dir.queryPermission({mode:'readwrite'})!=='granted')throw Error('Pulsa Guardar para renovar el permiso de la carpeta.');
    await illustrations(dir,project);
    const handle=await dir.getFileHandle(file,{create:!!create});
    if(create?(await handle.getFile()).size!==0:await stamp(handle)!==link.stamp)
      throw Error('El archivo cambió fuera del editor. Usa Guardar como… para conservar ambas versiones.');
    await write(handle,data);
    link.stamp=await stamp(handle);
    link.modified=book.metadata.modified;
    await bind(book.id,link);
    window.dispatchEvent(new Event('folder-change'));
    return link;
  });
}

export async function openFolder(projects:Project[],open:(id:string)=>void,importBook:(s:string)=>Project|null){
  const dir=await pickFolder();
  const files:FileSystemFileHandle[]=[];
  for await (const entry of dir.values()) if(entry.kind==='file' && /\.literactiva$/i.test(entry.name)) files.push(entry as FileSystemFileHandle);
  if(files.length!==1)throw Error('Selecciona la carpeta del libro que contiene un único archivo .literactiva.');
  const handle=files[0];
  const mark=await stamp(handle);
  for(const book of projects){
    const link=await linked(book.id);
    if(link && await dir.isSameEntry(link.dir) && handle.name===link.file){
      if(mark===link.stamp){open(book.id);return}
      if(!confirm('El archivo se ha modificado fuera de Literactiva. ¿Abrirlo como copia independiente? La versión de la biblioteca se conservará.'))return;
      if(!importBook(await (await handle.getFile()).text()))throw Error('Archivo incompatible.');
      return;
    }
  }
  const book=importBook(await (await handle.getFile()).text());
  if(!book)throw Error('Archivo incompatible.');
  await bind(book.id,{dir,file:handle.name,stamp:mark,modified:book.metadata.modified});
  window.dispatchEvent(new Event('folder-change'));
}
