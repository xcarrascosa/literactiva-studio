import { ReferencePicker, SceneReference } from './SceneReference';
import { Gallery } from './Gallery';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import TextAlign from '@tiptap/extension-text-align';
import Image from '@tiptap/extension-image';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Bold, Italic, Underline as UnderlineIcon, Strikethrough,
  Heading1, Heading2, Heading3, List, ListOrdered, Quote,
  AlignLeft, AlignCenter, AlignRight, ImageIcon, Minus, AtSign,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Separator } from '@/components/ui/separator';

interface Props {
  allowReferences?: boolean;
  content: string;
  onChange: (html: string) => void;
  placeholder?: string;
}

  const ToolBtn = ({ active, onClick, children, title }: {
    active?: boolean; onClick: () => void; children: React.ReactNode; title?: string;
  }) => (
    <Button
      variant="ghost"
      size="icon"
      className={cn("h-7 w-7", active && "bg-primary/20 text-primary")}
      onMouseDown={e=>e.preventDefault()} onClick={onClick}
      title={title} aria-label={title} aria-pressed={active}
      type="button"
    >
      {children}
    </Button>
  );

export function RichTextEditor({ content, onChange, placeholder, allowReferences }: Props) {
  const [picking, setPicking] = useState(false);
  const [gallery,showGallery]=useState(false);
  const isUpdatingRef = useRef(false);

  const editor = useEditor({
    shouldRerenderOnTransaction: true,
    extensions: [
      ...(allowReferences ? [SceneReference] : []),
      StarterKit.configure({
        undoRedo: false,
        heading: { levels: [1, 2, 3] },
      }),
      Placeholder.configure({ placeholder: placeholder || 'Escribe aquí...' }),
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      Image.configure({ inline: false, allowBase64: true }),
    ],
    content,
    onUpdate: ({ editor }) => {
      if (!isUpdatingRef.current) {
        onChange(editor.getHTML());
      }
    },
    editorProps: {
      handleKeyDown(view, event) {
        if (!allowReferences || event.key !== '@' || event.isComposing) return false;
        const { $from, empty } = view.state.selection;
        const before = $from.parent.textBetween(0, $from.parentOffset);
        if (empty && /[\p{L}\p{N}_.-]$/u.test(before)) return false;
        setPicking(true);
        return true;
      },
      attributes: {
        role: 'textbox', 'aria-label': 'Texto del manuscrito', 'aria-multiline': 'true',
        class: 'prose prose-invert prose-sm max-w-none min-h-[180px] px-4 py-3 focus:outline-none font-narrative leading-relaxed',
      },
    },
  });

  useEffect(() => {
    if (editor && content !== editor.getHTML()) {
      isUpdatingRef.current = true;
      editor.commands.setContent(content, { emitUpdate: false });
      isUpdatingRef.current = false;
    }
  }, [content, editor]);

  if (!editor) return null;

  const wordCount = editor.storage.characterCount?.words?.() ??
    editor.getText().trim().split(/\s+/).filter(Boolean).length;

  return (
    <div className="writing-area rounded-lg border border-border bg-card">
      {picking && <ReferencePicker done={scene => {
        setPicking(false);
        if (scene) editor.chain().focus().insertContent({
          type: 'sceneReference', attrs: { target: scene.id, label: String(scene.number) },
        }).run();
        else editor.commands.focus();
      }} />}
      {gallery && <Gallery close={()=>showGallery(false)} insert={(src,alt)=>editor.chain().focus().setImage({src,alt}).run()}/>}
      <div className="sticky top-0 z-10 flex flex-wrap items-center gap-0.5 px-2 py-1.5 rounded-t-lg border-b border-border bg-card">
        <ToolBtn active={editor.isActive('bold')} onClick={() => editor.chain().focus().toggleBold().run()} title="Negrita">
          <Bold className="h-3.5 w-3.5" />
        </ToolBtn>
        <ToolBtn active={editor.isActive('italic')} onClick={() => editor.chain().focus().toggleItalic().run()} title="Cursiva">
          <Italic className="h-3.5 w-3.5" />
        </ToolBtn>
        <ToolBtn active={editor.isActive('underline')} onClick={() => editor.chain().focus().toggleUnderline().run()} title="Subrayado">
          <UnderlineIcon className="h-3.5 w-3.5" />
        </ToolBtn>
        <ToolBtn active={editor.isActive('strike')} onClick={() => editor.chain().focus().toggleStrike().run()} title="Tachado">
          <Strikethrough className="h-3.5 w-3.5" />
        </ToolBtn>

        <Separator orientation="vertical" className="h-5 mx-1" />

        <ToolBtn active={editor.isActive('heading', { level: 1 })} onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()} title="Título 1">
          <Heading1 className="h-3.5 w-3.5" />
        </ToolBtn>
        <ToolBtn active={editor.isActive('heading', { level: 2 })} onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()} title="Título 2">
          <Heading2 className="h-3.5 w-3.5" />
        </ToolBtn>
        <ToolBtn active={editor.isActive('heading', { level: 3 })} onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()} title="Título 3">
          <Heading3 className="h-3.5 w-3.5" />
        </ToolBtn>

        <Separator orientation="vertical" className="h-5 mx-1" />

        <ToolBtn active={editor.isActive('bulletList')} onClick={() => editor.chain().focus().toggleBulletList().run()} title="Lista">
          <List className="h-3.5 w-3.5" />
        </ToolBtn>
        <ToolBtn active={editor.isActive('orderedList')} onClick={() => editor.chain().focus().toggleOrderedList().run()} title="Lista numerada">
          <ListOrdered className="h-3.5 w-3.5" />
        </ToolBtn>
        <ToolBtn active={editor.isActive('blockquote')} onClick={() => editor.chain().focus().toggleBlockquote().run()} title="Cita">
          <Quote className="h-3.5 w-3.5" />
        </ToolBtn>

        <Separator orientation="vertical" className="h-5 mx-1" />

        <ToolBtn active={editor.isActive({ textAlign: 'left' })} onClick={() => editor.chain().focus().setTextAlign('left').run()} title="Izquierda">
          <AlignLeft className="h-3.5 w-3.5" />
        </ToolBtn>
        <ToolBtn active={editor.isActive({ textAlign: 'center' })} onClick={() => editor.chain().focus().setTextAlign('center').run()} title="Centro">
          <AlignCenter className="h-3.5 w-3.5" />
        </ToolBtn>
        <ToolBtn active={editor.isActive({ textAlign: 'right' })} onClick={() => editor.chain().focus().setTextAlign('right').run()} title="Derecha">
          <AlignRight className="h-3.5 w-3.5" />
        </ToolBtn>

        <Separator orientation="vertical" className="h-5 mx-1" />

        <ToolBtn onClick={() => editor.chain().focus().setHorizontalRule().run()} title="Divisor">
          <Minus className="h-3.5 w-3.5" />
        </ToolBtn>
        {allowReferences && <ToolBtn title="Enlazar a una escena (@)" onClick={() => setPicking(true)}>
          <AtSign className="h-4 w-4" />
        </ToolBtn>}
        <ToolBtn onClick={()=>showGallery(true)} title="Insertar imagen">
          <ImageIcon className="h-3.5 w-3.5" />
        </ToolBtn>

        <div className="flex-1" />

        <span className="text-[10px] text-muted-foreground ml-2">{wordCount} palabras</span>
      </div>

      {/* Editor */}
      <EditorContent editor={editor} />
    </div>
  );
}
