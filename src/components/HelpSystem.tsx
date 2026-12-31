import { version } from '../../package.json';
import { useState } from 'react';
import { HelpCircle, BookOpen, MapPin, Link2, Image, Download, Upload, Eye, ScrollText } from 'lucide-react';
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
        heading: '¿Cómo preparo el prólogo y las pistas?',
        body: 'En <strong>Pistas y presentación</strong>, marca las páginas que deban conservar su lugar al barajar, como el prólogo o las reglas. Se publicarán con su título y sin número. Puedes añadir una pista desplegable en la web o enlazada en EPUB y PDF, con vuelta a la decisión. También puedes elegir un icono para las opciones de la escena.',
      },
      {
        heading: '¿Cómo escribo el destino en una decisión?',
        body: 'Escribe <strong>Pasa a la sección {n}</strong> y elige el destino. En la vista previa y al exportar, {n} se sustituye por el número actual o el título de la página sin número.',
      },
      {
        heading: '¿Qué es una escena?',
        body: 'Cada <strong>escena</strong> es un fragmento de tu historia. El lector lee la escena y luego elige una opción que le lleva a otra escena. Una escena podría ocupar <strong>varias páginas reales</strong> al exportar a PDF o ePub.',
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
        heading: '¿Cómo preparo el prólogo y las pistas?',
        body: 'En <strong>Pistas y presentación</strong>, marca las páginas que deban conservar su lugar al barajar, como el prólogo o las reglas. Se publicarán con su título y sin número. Puedes añadir una pista desplegable en la web o enlazada en EPUB y PDF, con vuelta a la decisión. También puedes elegir un icono para las opciones de la escena.',
      },
      {
        heading: '¿Cómo escribo el destino en una decisión?',
        body: 'Escribe <strong>Pasa a la sección {n}</strong> y elige el destino. En la vista previa y al exportar, {n} se sustituye por el número actual o el título de la página sin número.',
      },
      {
        heading: '¿Qué es una escena?',
        body: 'Cada escena es un fragmento de tu historia. El lector lee el texto y luego elige una opción (decisión) que le lleva a otra escena.',
      },
      {
        heading: 'Crear una escena nueva',
        body: 'Hay dos formas:<br/>1. En la pestaña <strong>Mapa</strong>, pulsa el botón <strong>"+"</strong> en la esquina inferior derecha.<br/>2. En la pestaña <strong>Escenas</strong>, pulsa el botón <strong>"+"</strong> en la barra lateral izquierda.',
      },
      {
        heading: 'Editar una escena',
        body: 'Haz clic sobre la escena (en el mapa o en la lista) para seleccionarla. Se abrirá el panel de edición donde puedes:<br/>• Cambiar el <strong>título</strong><br/>• Escribir el <strong>contenido</strong> con formato (negrita, cursiva, listas…)<br/>• Añadir una <strong>imagen</strong> (subir archivo o pegar URL)<br/>• Cambiar la <strong>categoría</strong> (normal, final, muerte, checkpoint)<br/>• Marcarla como <strong>escena final</strong> si es un desenlace',
      },
      {
        heading: 'Enlazar desde el texto',
        body: 'Escribe <strong>@</strong> tras un espacio o pulsa el botón @ de la barra de formato. Busca el destino y pulsa Intro. El número se actualiza al barajar. En Vista previa puedes seguirlo y volver con Atrás. Si se elimina el destino, Validación te llevará a la referencia pendiente.',
      },
      {
        heading: 'Numerar y barajar',
        body: 'En <strong>Numeración</strong>, elige la escena inicial, que ocupará el 1. Usa <strong>Fijar o cambiar números</strong> para reservar números. Barajar mezcla las demás escenas. Renumerar en orden elimina huecos siempre que los números fijados lo permitan. Revisa las posibles referencias escritas a mano y marca las que quieras enlazar. Pulsa Hecho para aplicar. Deshacer recupera el orden anterior.',
      },
      {
        heading: 'Organizar la revisión',
        body: 'En cada escena puedes indicar si es borrador o está revisada. En <strong>Zona y notas del autor</strong> asigna un capítulo y apunta ideas. Las notas se incluyen en el proyecto y JSON, también al compartirlos. Se omiten en Word y en todas las ediciones para lectores. En el mapa pulsa <strong>Filtrar mapa</strong> para ver una zona o la rama que parte de la selección.',
      },
      {
        heading: 'Buscar y duplicar',
        body: 'En Mapa o Escenas busca por número, título, texto o decisión. En el mapa, Intro centra el primer resultado. Duplicar crea una escena independiente con las mismas decisiones de salida.',
      },
      {
        heading: 'Deshacer y rehacer',
        body: 'Usa las flechas de la barra superior o Ctrl+Z y Ctrl+Mayús+Z (⌘ en Mac). Puedes recuperar una escena eliminada con sus enlaces. Se conservan hasta 80 cambios mientras el libro está abierto. Al cerrarlo o recargar se vacía esta lista. Para conservar una versión usa Historial o descarga una copia.',
      },
      {
        heading: 'Guardado e historial',
        body: 'Cada libro se guarda automáticamente en la biblioteca local de la aplicación o del navegador. En <strong>Historial</strong> puedes crear y recuperar versiones. Mientras editas se guarda una cada diez minutos si hay cambios. Se conservan las veinte últimas por proyecto. Al restaurar se guarda primero una copia del estado actual. Si dos pestañas modifican el mismo libro, puedes guardar la segunda como proyecto independiente. Descarga periódicamente una copia <strong>.literactiva</strong> desde Exportar. Incluye la versión actual y sus imágenes. El historial permanece en la biblioteca local.',
      },
      {
        heading: 'Eliminar una escena',
        body: 'Selecciona la escena y pulsa el botón rojo <strong>"Eliminar"</strong>. Antes de confirmar verás cuántas decisiones quedarán sin destino. Usa Validación para localizarlas.',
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
        body: 'En el editor de la escena, ve a la sección <strong>"Decisiones"</strong> y pulsa <strong>"+ Añadir"</strong>. Escribe el texto de la opción y elige a qué escena lleva usando el desplegable <strong>"Destino"</strong>. Las flechas permiten cambiar el orden de las decisiones. Las categorías Final, Muerte y Continuará desactivan las decisiones. Para recuperarlas, elige Normal o Checkpoint.',
      },
      {
        heading: 'Crear escena y enlazar a la vez',
        body: 'Si la escena de destino no existe aún, pulsa el botón <strong>"+"</strong> que aparece junto al desplegable de destino. Se creará una nueva escena y se enlazará automáticamente.',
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
        body: 'Usa la <strong>rueda del ratón</strong> para hacer zoom. Haz <strong>clic y arrastra</strong> en un espacio vacío para desplazarte. Haz <strong>clic y arrastra</strong> una tarjeta para moverla. Haz doble clic para escribir. <strong>Ordenar mapa</strong> coloca las escenas por distancia al inicio y los borradores inaccesibles debajo. Puedes deshacerlo sin cambiar la numeración ni las decisiones.',
      },
      {
        heading: 'Enlazar escenas',
        body: 'Arrastra el punto inferior de una escena hasta el superior de otra. Se añade una decisión con el título del destino. Puedes cambiar el texto en el editor. La flecha junto al destino abre esa escena.',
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
        body: 'Ve a la pestaña <strong>"Portada"</strong>. Sube una imagen de fondo (o pega su URL). La portada general se usa en todas las ediciones hasta que personalices un formato. Ajusta el encuadre antes de exportar. En Exportar → Numeración de escenas puedes cambiar o dejar vacío el prefijo.',
      },
      {
        heading: 'Texto sobre la portada',
        body: 'Si tu imagen ya tiene título y autor escritos, desactiva el interruptor <strong>"Mostrar texto"</strong>. Si quieres que el programa los ponga, actívalo y arrastra el recuadro de texto a la posición que prefieras.',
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
        body: 'Es una página opcional que aparece después de la portada. Puedes poner el copyright, agradecimientos, la editorial, el ISBN o lo que desees.',
      },
      {
        heading: '¿Cómo la edito?',
        body: 'Ve a la pestaña <strong>"Créditos"</strong> y escribe en el editor de texto. Puedes usar formato (negrita, cursiva, listas, etc.).',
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
        body: 'Pulsa el botón <strong>"Exportar"</strong> en la barra superior y elige:<br/>• <strong>HTML autónomo</strong> incluye el lector y todas las imágenes en un solo archivo. Puedes abrirlo sin conexión o alojarlo en tu web.<br/>• <strong>itch.io</strong> crea un ZIP con index.html y las imágenes por separado.<br/>• <strong>PDF</strong> genera un interior para tapa blanda de KDP o imprenta y su cubierta por separado. La opción digital añade enlaces para jugar en pantalla.<br/>• <strong>EPUB</strong> para Kobo y otros lectores, con opción EPUB 2 para modelos antiguos.<br/>• <strong>Amazon KDP</strong> crea un EPUB 3 ajustable para Kindle.<br/>• <strong>Word (.docx)</strong> crea un manuscrito editable con las imágenes y las decisiones enlazadas.<br/>• <strong>Proyecto (.literactiva)</strong> guarda una copia editable con portada e ilustraciones. Descárgala periódicamente. El guardado automático es local.<br/>• <strong>JSON</strong> conserva el formato anterior y puede incluir referencias a imágenes locales.',
      },
      {
        heading: '¿Cómo cambio el diseño del lector?',
        body: 'En cualquiera de las dos opciones web, elige una plantilla y abre <strong>Personalizar</strong>. Prueba la portada y la primera escena a distintos anchos. Pulsa <strong>Aplicar diseño</strong> para guardar el diseño con el libro. También se recuerda al descargarlo. Usa <strong>JSON</strong> para compartir solo el diseño e <strong>Importar plantilla</strong> para usarlo en otro libro. La vista previa no modifica la partida del lector.',
      },
      {
        heading: '¿Cómo preparo mi eBook?',
        body: 'En EPUB o Amazon KDP selecciona una plantilla y abre <strong>Personalizar</strong>. Prueba las decisiones en la vista previa. El índice puede ocultar los títulos para evitar revelar la trama. El diseño se guarda al exportar o aplicar. Puedes guardar e importar plantillas de eBook en JSON, independientes de las plantillas web.',
      },
      {
        heading: '¿Cómo preparo el libro en papel?',
        body: 'En <strong>Exportar → PDF</strong> elige Amazon KDP para tapa blanda o Imprenta para otras medidas. Escoge un diseño y abre <strong>Personalizar</strong> para ajustar la letra y el índice. Las decisiones indican la página de destino y se recalculan si cambias la maquetación. Revisa los avisos y pulsa <strong>Guardar ajustes y cerrar</strong> para recordar la configuración.',
      },
      {
        heading: '¿Qué envío a imprimir?',
        body: 'Descarga por separado el interior y la cubierta de la misma edición. Para KDP selecciona el mismo papel y tamaño, interior sin sangrado, y revisa ambos archivos en el previsualizador de impresión. Si trabajas con una imprenta, pídele el ancho del lomo, la sangre y el perfil de color. Si requiere PDF/X, encarga la conversión y validación. Pide una prueba física antes de imprimir la tirada.',
      },
      {
        heading: '¿Qué archivos necesita KDP para Kindle?',
        body: 'Amazon acepta EPUB y ha retirado MOBI. Descarga el EPUB para KDP y la cubierta JPG. Comprueba en Kindle Previewer los enlaces y la maquetación. Usa una cubierta con título y autor que coincidan con los datos del libro. Amazon recomienda 1600 × 2560 píxeles.',
      },
      {
        heading: '¿Cómo publico en itch.io?',
        body: 'Escoge HTML como tipo de proyecto en itch.io. Sube el ZIP completo y marca que se puede jugar en el navegador. Activa la compatibilidad con móviles y prueba el borrador antes de publicarlo. El lector se adapta al espacio del marco.',
      },
      {
        heading: '¿Cómo se guarda la partida?',
        body: 'El lector recuerda la última escena y el tamaño de letra en el navegador, si este lo permite. Vuelve a la portada para continuar o reiniciar. Puedes elegir las primeras nueve decisiones con las teclas 1 a 9. Si el almacenamiento está bloqueado, la partida dura hasta cerrar o recargar la página.',
      },
      {
        heading: '¿Por qué "escena" y no "página"?',
        body: 'Cada unidad de tu historia se llama <strong>escena</strong> porque al exportar a PDF o ePub, una escena puede ocupar <strong>varias páginas reales</strong> del documento.',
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
        body: 'En la pantalla de inicio, pulsa el botón <strong>"Importar"</strong> y selecciona un archivo <strong>.literactiva</strong> o <strong>.json</strong> que hayas exportado previamente.',
      },
      {
        heading: '¿Puedo escribir en Word y volver?',
        body: 'Sí. Usa <strong>Exportar → Word editable</strong> y abre el .docx en Word o LibreOffice. Cada título de escena tiene un marcador. Mantén los títulos, los estilos y los enlaces de decisión. Si el número de destino y el enlace no coinciden, se conserva el enlace y se muestra un aviso. Para volver, pulsa <strong>Importar</strong> en la biblioteca. Comprueba el resumen y abre Validación. El archivo .literactiva conserva el diseño, la posición de las escenas y las preferencias de exportación.',
      },
      {
        heading: '¿Cómo importo un manuscrito de Word?',
        body: 'Usa el estilo <strong>Título 1</strong> en el encabezado de cada escena. El texto anterior a la primera se incluye en créditos. Sin encabezados se crea una sola escena. Escribe una decisión en un párrafo propio con el formato «Abrir la puerta → Escena 2». El destino debe existir. Las tablas pasan a texto y no se incluyen notas, comentarios ni imágenes externas. Guarda los .doc antiguos como .docx.',
      },
      {
        heading: '¿Dónde están los libros de la aplicación?',
        body: 'El instalador usa una biblioteca local separada de la web. Para pasar un proyecto de una a otra usa <strong>Proyecto con imágenes (.literactiva)</strong> e <strong>Importar</strong>. En el escritorio, Guardar crea la carpeta del proyecto y mantiene actualizado el archivo .literactiva mientras tengas permiso. Guardar como… cambia la carpeta activa y conserva la anterior. El icono de carpeta permite consultar los archivos en el selector de Windows. El archivo .literactiva incorpora sus imágenes. Los cambios externos en las ilustraciones sueltas no se importan automáticamente.',
      },
      {
        heading: 'Requisitos del archivo .literactiva',
        body: 'El archivo debe contener un proyecto de Literactiva. Se abrirá como una copia independiente. Si el archivo no tiene la estructura correcta, el programa te avisará.',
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
            <DialogTitle className="flex items-center gap-2 text-lg">
              <HelpCircle className="h-5 w-5 text-primary" />
              Centro de ayuda
            </DialogTitle>
            <DialogDescription className="text-sm">
              Literactiva Studio · {import.meta.env.MODE === 'trial' ? 'Prueba del editor' : 'Beta ' + version}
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
                      "w-full flex items-center gap-2 px-3 py-2 rounded-md text-sm font-medium transition-colors text-left",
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
