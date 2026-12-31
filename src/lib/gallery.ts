import type { Project } from '@/types/project';

export function inventory(book: Project) {
  const entries = new Map<string,{url:string;name:string;uses:Set<string>}>();
  function add(url:string, name:string, use?:string) {
    if (!url || !/^(data:image\/(png|jpeg|gif|webp|avif);base64,|https?:|\/)/i.test(url)) return;
    if (!entries.has(url)) entries.set(url,{url,name:name || 'Imagen '+(entries.size+1),uses:new Set()});
    if (use) entries.get(url).uses.add(use);
  }
  function body(html:string,use:string) {
    if (!/<img\b/i.test(html)) return;
    const template=document.createElement('template');
    template.innerHTML=html;
    template.content.querySelectorAll('img').forEach(el=>add(el.getAttribute('src'),el.alt,use));
  }
  book.settings.gallery?.forEach(item=>add(item.url,item.name));
  add(book.cover.backgroundImage,'Portada','Portada');
  for(const [key,c] of Object.entries(book.settings.covers??{})) add(c.backgroundImage,'Portada '+key,'Portada '+key);
  body(book.credits,'Créditos');
  for (const p of book.pages) {
    const label='#'+p.number;
    if (p.choiceIcon) add(p.choiceIcon, 'Icono de decisión', label);
    if (p.image) add(p.image.url,p.image.alt,label);
    body(p.content,label);
  }
  return [...entries.values()];
}
