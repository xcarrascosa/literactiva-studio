import { useState } from 'react';
import { HelpCircle, BookOpen, MapPin, Link2, Image, Download, Upload, Package, Variable, Eye, ScrollText, ChevronRight, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

interface HelpTopic {
  id: string;
  icon: React.ReactNode;
  title: string;
  sections: { heading: string; body: string }[];
}

const topics: HelpTopic[] = [
  {
    id: 'intro',
    icon: <BookOpen className="h-4 w-4" />,
    title: '¿Qué es Literactiva?',
    sections: [
      {
        heading: '¿Para qué sirve este programa?',
        body: 'Literactiva Studio es un editor para crear <strong>librojuegos interactivos</strong>: historias donde el lector elige qué camino tomar. Piensa en esos libros de "Elige tu propia aventura". Aquí puedes escribir la historia, conectar las escenas entre sí y exportar el resultado como página web, PDF o libro electrónico (ePub).',
      },
      {
        heading: '¿Necesito saber programar?',
        body: 'No. Todo se hace de forma visual: escribes el texto, creas las opciones que verá el lector y las conectas a otras escenas arrastrando o seleccionando de una lista. No hace falta ningún conocimiento técnico.',
      },
      {
        heading: '¿Qué es una escena?',
        body: 'Cada <strong>escena</strong> es un fragmento de tu historia. Es lo que antes se llamaba "página" en otros editores, pero aquí le llamamos escena porque una escena podría ocupar <strong>varias páginas reales</strong> al exportar a PDF o ePub. El lector lee la escena y luego elige una opción que le lleva a otra escena.',
      },
      {
        heading: '¿Cómo empiezo?',
        body: 'Haz clic en <strong>"Nuevo Proyecto"</strong> en la pantalla de inicio (o carga la <strong>plantilla de ejemplo</strong> para ver cómo funciona). Se te pedirá un título, autor, descripción y género. Después se abrirá el editor con tu primera escena ya creada.',
      },
    ],
  },
  {
    id: 'pages',
    icon: <MapPin className="h-4 w-4" />,
    title: 'Crear y editar escenas',
    sections: [
      {
        heading: '¿Qué es una escena?',
        body: 'Cada escena es un fragmento de tu historia. El lector lee el texto y luego elige una opción (decisión) que le lleva a otra escena. Tu libro es un conjunto de escenas conectadas. Una escena puede ser corta o larga; al exportar, podría ocupar una o varias páginas reales.',
      },
      {
        heading: 'Crear una escena nueva',
        body: 'Hay dos formas:<br/>1. En la pestaña <strong>Mapa</strong>, pulsa el botón <strong>"+"</strong> en la esquina inferior derecha.<br/>2. En la pestaña <strong>Escenas</strong>, pulsa el botón <strong>"+"</strong> en la barra lateral izquierda.<br/>La nueva escena aparecerá con un número automático.',
      },
      {
        heading: 'Editar una escena',
        body: 'Haz clic sobre la escena (en el mapa o en la lista) para seleccionarla. Se abrirá el panel de edición donde puedes:<br/>• Cambiar el <strong>título</strong><br/>• Escribir el <strong>contenido</strong> con formato (negrita, cursiva, listas…)<br/>• Añadir una <strong>imagen</strong> (subir archivo o pegar URL)<br/>• Cambiar la <strong>categoría</strong> (normal, final, muerte, checkpoint)<br/>• Marcarla como <strong>escena final</strong> si es un desenlace',
      },
      {
        heading: 'Eliminar una escena',
        body: 'Selecciona la escena y pulsa el botón rojo <strong>"Eliminar"</strong> en la esquina superior del editor. Todas las conexiones que apuntaban a esa escena se desconectarán automáticamente.',
      },
    ],
  },
  {
    id: 'choices',
    icon: <Link2 className="h-4 w-4" />,
    title: 'Decisiones y enlaces',
    sections: [
      {
        heading: '¿Qué es una decisión?',
        body: 'Una decisión es una opción que el lector puede elegir al final de una escena. Por ejemplo: <em>"Abrir la puerta"</em> o <em>"Huir por la ventana"</em>. Cada decisión lleva a otra escena de tu libro.',
      },
      {
        heading: 'Añadir una decisión',
        body: 'En el editor de la escena, ve a la sección <strong>"Decisiones"</strong> y pulsa <strong>"+ Añadir"</strong>. Escribe el texto de la opción y elige a qué escena lleva usando el desplegable <strong>"Destino"</strong>.',
      },
      {
        heading: 'Crear escena y enlazar a la vez',
        body: 'Si la escena de destino no existe aún, pulsa el botón <strong>"+"</strong> que aparece junto al desplegable de destino. Se creará una nueva escena y se enlazará automáticamente.',
      },
      {
        heading: 'Condiciones y efectos',
        body: 'Cada decisión puede tener <strong>condiciones</strong> (solo se muestra si el lector tiene un objeto o una variable cumple un requisito) y <strong>efectos</strong> (al elegirla, se da/quita un objeto o se cambia una variable). Esto permite crear historias con inventario y puntuaciones.',
      },
    ],
  },
  {
    id: 'map',
    icon: <MapPin className="h-4 w-4" />,
    title: 'El mapa visual',
    sections: [
      {
        heading: '¿Qué es el mapa?',
        body: 'El mapa es una vista panorámica de todas las escenas de tu libro. Cada escena aparece como una tarjeta y las flechas muestran cómo están conectadas.',
      },
      {
        heading: 'Moverse por el mapa',
        body: 'Usa la <strong>rueda del ratón</strong> para hacer zoom. Haz <strong>clic y arrastra</strong> en un espacio vacío para desplazarte. Haz <strong>clic y arrastra</strong> una tarjeta para moverla.',
      },
      {
        heading: 'Crear escenas desde el mapa',
        body: 'Pulsa el botón <strong>"+"</strong> en la esquina inferior derecha del mapa para crear una nueva escena.',
      },
    ],
  },
  {
    id: 'cover',
    icon: <Image className="h-4 w-4" />,
    title: 'La portada',
    sections: [
      {
        heading: '¿Cómo funciona la portada?',
        body: 'Ve a la pestaña <strong>"Portada"</strong>. Sube una imagen de fondo (o pega su URL). La imagen será la portada de tu libro al exportar.',
      },
      {
        heading: 'Texto sobre la portada',
        body: 'Si tu imagen ya tiene título y autor escritos, desactiva el interruptor <strong>"Mostrar texto"</strong>. Si quieres que el programa los ponga, actívalo: aparecerá un recuadro negro con letras blancas que puedes <strong>arrastrar con el ratón</strong> a la posición que prefieras.',
      },
    ],
  },
  {
    id: 'credits',
    icon: <ScrollText className="h-4 w-4" />,
    title: 'Página de créditos',
    sections: [
      {
        heading: '¿Qué son los créditos?',
        body: 'Es una página opcional que aparece después de la portada. Puedes poner el copyright, agradecimientos, la editorial, el ISBN o lo que desees. Se exporta con el libro.',
      },
      {
        heading: '¿Cómo la edito?',
        body: 'Ve a la pestaña <strong>"Créditos"</strong> y escribe en el editor de texto. Puedes usar formato (negrita, cursiva, listas, etc.).',
      },
    ],
  },
  {
    id: 'items',
    icon: <Package className="h-4 w-4" />,
    title: 'Objetos (Items)',
    sections: [
      {
        heading: '¿Para qué sirven los objetos?',
        body: 'Los objetos son cosas que el lector puede <strong>recoger o perder</strong> durante la aventura: una llave, una espada, una poción… Después puedes hacer que ciertas decisiones solo aparezcan si el lector tiene (o no tiene) un objeto.',
      },
      {
        heading: 'Crear un objeto',
        body: 'Ve a la pestaña <strong>"Items"</strong> y pulsa <strong>"+ Añadir item"</strong>. Ponle nombre, descripción, un emoji como icono y elige su categoría.',
      },
      {
        heading: 'Usar un objeto en una decisión',
        body: 'Edita una decisión y añade una <strong>condición</strong> de tipo "Tiene objeto" o un <strong>efecto</strong> de tipo "Dar objeto" / "Quitar objeto".',
      },
    ],
  },
  {
    id: 'variables',
    icon: <Variable className="h-4 w-4" />,
    title: 'Variables',
    sections: [
      {
        heading: '¿Qué es una variable?',
        body: 'Una variable es un valor que cambia durante la aventura. Por ejemplo: <em>puntos de vida</em>, <em>monedas de oro</em> o <em>si el lector ha hablado con un personaje</em>. Puede ser un número, un texto o un sí/no.',
      },
      {
        heading: 'Crear una variable',
        body: 'Ve a la pestaña <strong>"Variables"</strong> y pulsa <strong>"+ Añadir variable"</strong>. Ponle un nombre descriptivo, una clave (identificador corto), el tipo y su valor inicial.',
      },
      {
        heading: 'Usar una variable en una decisión',
        body: 'En una decisión, añade una <strong>condición</strong> de tipo "Variable" (por ejemplo: vida > 0) o un <strong>efecto</strong> de tipo "Modificar variable" (por ejemplo: sumar 10 a monedas).',
      },
    ],
  },
  {
    id: 'preview',
    icon: <Eye className="h-4 w-4" />,
    title: 'Vista previa',
    sections: [
      {
        heading: '¿Cómo pruebo mi libro?',
        body: 'Ve a la pestaña <strong>"Vista previa"</strong>. Podrás leer tu historia tal como la verá el lector, eligiendo opciones y navegando entre escenas. Es ideal para comprobar que todo funciona antes de exportar.',
      },
    ],
  },
  {
    id: 'export',
    icon: <Download className="h-4 w-4" />,
    title: 'Exportar tu libro',
    sections: [
      {
        heading: '¿Qué formatos puedo exportar?',
        body: 'Pulsa el botón <strong>"Exportar"</strong> en la barra superior y elige:<br/>• <strong>HTML</strong>: una página web interactiva que puedes abrir en cualquier navegador o subir a internet.<br/>• <strong>PDF</strong>: un documento listo para imprimir en tamaño A5 con tipografía serif, portada, créditos, escenas con letra capitular e índice final. Los enlaces entre escenas son clicables.<br/>• <strong>ePub</strong>: un libro electrónico para leer en Kindle, Kobo u otros lectores.<br/>• <strong>JSON</strong>: una copia de seguridad del proyecto que puedes volver a importar.',
      },
      {
        heading: '¿Por qué "escena" y no "página"?',
        body: 'Cada unidad de tu historia se llama <strong>escena</strong> porque al exportar a PDF o ePub, una escena puede ocupar <strong>varias páginas reales</strong> del documento. Así se evita la confusión entre la escena del juego y la página física del libro.',
      },
    ],
  },
  {
    id: 'import',
    icon: <Upload className="h-4 w-4" />,
    title: 'Importar un proyecto',
    sections: [
      {
        heading: '¿Cómo importo un proyecto?',
        body: 'En la pantalla de inicio, pulsa el botón <strong>"Importar"</strong> y selecciona un archivo <strong>.json</strong> que hayas exportado previamente (o que alguien te haya compartido). El proyecto aparecerá en tu lista.',
      },
      {
        heading: 'Requisitos del archivo',
        body: 'El archivo debe ser un JSON válido de Literactiva (máximo 20 MB). Si el archivo no tiene la estructura correcta, el programa te avisará con un mensaje de error.',
      },
    ],
  },
];

export function HelpButton() {
  const [open, setOpen] = useState(false);
  const [activeTopic, setActiveTopic] = useState<string>('intro');

  const currentTopic = topics.find(t => t.id === activeTopic) || topics[0];

  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        className="h-8 w-8"
        onClick={() => setOpen(true)}
        title="Ayuda"
      >
        <HelpCircle className="h-4 w-4" />
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-3xl h-[80vh] p-0 gap-0 flex flex-col">
          <DialogHeader className="px-6 pt-6 pb-4 border-b border-border shrink-0">
            <DialogTitle className="flex items-center gap-2">
              <HelpCircle className="h-5 w-5 text-primary" />
              Centro de ayuda
            </DialogTitle>
            <DialogDescription>
              Aprende a usar Literactiva Studio paso a paso
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-1 min-h-0">
            {/* Sidebar */}
            <ScrollArea className="w-56 border-r border-border shrink-0">
              <nav className="p-2 space-y-0.5">
                {topics.map(topic => (
                  <button
                    key={topic.id}
                    onClick={() => setActiveTopic(topic.id)}
                    className={cn(
                      "w-full flex items-center gap-2 px-3 py-2 rounded-md text-xs font-medium transition-colors text-left",
                      activeTopic === topic.id
                        ? "bg-primary/10 text-primary"
                        : "text-muted-foreground hover:text-foreground hover:bg-muted"
                    )}
                  >
                    {topic.icon}
                    <span className="truncate">{topic.title}</span>
                  </button>
                ))}
              </nav>
            </ScrollArea>

            {/* Content */}
            <ScrollArea className="flex-1">
              <div className="p-6 space-y-6">
                <h2 className="text-lg font-bold flex items-center gap-2">
                  {currentTopic.icon}
                  {currentTopic.title}
                </h2>
                {currentTopic.sections.map((section, i) => (
                  <div key={i} className="space-y-2">
                    <h3 className="text-sm font-semibold text-foreground">{section.heading}</h3>
                    <p
                      className="text-sm text-muted-foreground leading-relaxed"
                      dangerouslySetInnerHTML={{ __html: section.body }}
                    />
                  </div>
                ))}
              </div>
            </ScrollArea>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
