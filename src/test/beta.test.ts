import {it,expect} from 'vitest';
import {createDefaultProject,createDefaultPage} from '@/types/project';
import {inventory} from '@/lib/gallery';
import {edition,sceneLabel} from '@/lib/edition';
import {readProjectFile,makeProjectFile} from '@/lib/projectFile';

it('retains the gallery, edition overrides and map connections in portable books',async()=>{
  const book=createDefaultProject('Isla','','','Otro');
  const url='data:image/png;base64,AAAA';
  book.settings.gallery=[{name:'Isla',url},{name:'Mar',url:'data:image/png;base64,BBBB'}];
  book.settings.prefix='';
  book.settings.covers={kdp:{...book.cover,backgroundImage:url}};
  const next=createDefaultPage(2,0,300);
  book.pages.push(next);
  book.pages[0].choices.push({id:'c',text:'Viajar',fromSide:'right',toSide:'top',targetPageId:next.id});
  book.pages[0].content='<p>Inicio</p><img src="'+url+'">';
  next.image={url,position:'after-title'};
  const copy=readProjectFile(await makeProjectFile(book));
  expect(edition(copy,'kdp').cover.backgroundImage).toBe(url);
  expect(edition(copy,'word').cover.backgroundImage).toBeNull();
  expect(copy.pages[0].choices[0].fromSide).toBe('right');
  expect(sceneLabel(copy,2)).toBe('2');
  const items=inventory(copy);
  expect(items).toHaveLength(2);
  expect([...items[0].uses]).toEqual(['Portada kdp','#1','#2']);
  expect(items[1].uses.size).toBe(0);
});
