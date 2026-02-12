import { useState } from 'react';
import { useProjectStore } from '@/stores/ProjectProvider';
import { Genre } from '@/types/project';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';

const genres: Genre[] = ['Fantasía', 'Ciencia Ficción', 'Terror', 'Aventura', 'Misterio', 'Infantil', 'Otro'];

interface Props {
  open: boolean;
  onClose: () => void;
}

export function NewProjectModal({ open, onClose }: Props) {
  const { createProject, openProject } = useProjectStore();
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [description, setDescription] = useState('');
  const [genre, setGenre] = useState<Genre>('Fantasía');

  const handleCreate = () => {
    if (!title.trim()) return;
    const p = createProject(title.trim(), author.trim(), description.trim(), genre);
    openProject(p.id);
    onClose();
    setTitle(''); setAuthor(''); setDescription(''); setGenre('Fantasía');
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Nuevo LibroJuego</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <Label>Título *</Label>
            <Input placeholder="La cueva del dragón" value={title} onChange={e => setTitle(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label>Autor</Label>
            <Input placeholder="Tu nombre" value={author} onChange={e => setAuthor(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label>Descripción</Label>
            <Textarea placeholder="Una breve descripción de tu historia..." value={description} onChange={e => setDescription(e.target.value)} rows={3} />
          </div>
          <div className="space-y-2">
            <Label>Género</Label>
            <Select value={genre} onValueChange={v => setGenre(v as Genre)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {genres.map(g => <SelectItem key={g} value={g}>{g}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button onClick={handleCreate} disabled={!title.trim()}>Crear Proyecto</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
