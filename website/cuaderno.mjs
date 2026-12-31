// The same manuscript is used by the reader and the editable exercise.
export function cuaderno(createProject, createPage) {
  const book = createProject('El cuaderno del farero', 'Literactiva Studio',
    'Una luz entre la niebla. Un barco que se acerca a los arrecifes. ¿Qué señal le enviarás?', 'Aventura');
  book.id = 'literactiva-cuaderno-1';
  book.settings.prefix = 'Sección';
  const id = n => 'costa-' + n;
  function scene(n, title, x, y, zone, content, choices) {
    const ending = zone === 'Desenlaces';
    return {
      ...createPage(n, x, y), id:id(n), title, content, zone, unnumbered:n > 6,
      category: ending ? 'ending' : 'normal', isEnding: ending,
      choices: choices.map(([text, dest]) => ({
        id: id(n) + '-' + dest, text, targetPageId:id(dest),
      })),
    };
  }
  book.pages = [
    scene(7, 'El encargo', 350, 20, 'Antes de zarpar',
      '<p>La niebla se ha tragado la costa. Tu padre, el farero, te alarga su cuaderno y una lámpara con dos cristales, uno rojo y otro blanco.</p><p>—Lleva la lámpara a la boya. Desde allí podrás guiar al correo de la noche.</p>',
      [['Consultar el cuaderno', 8], ['Salir ya. Ve a la sección {n}.', 1]]),
    scene(8, 'El código de luces', 710, 240, 'Antes de zarpar',
      '<p>En la primera hoja, bajo un dibujo de la bahía, lees las dos señales de este puerto imaginario.</p><ul><li><p><strong>Blanca fija.</strong> El paso está libre.</p></li><li><p><strong>Roja a destellos.</strong> Hay peligro. Espera fuera de la bahía.</p></li></ul>',
      [['Cerrar el cuaderno y salir. Ve a la sección {n}.', 1]]),
    scene(1, 'La salida', 350, 470, 'La bahía',
      '<p>Las olas saltan sobre el espigón. Por el canal podrías ir en barca, pero apenas se ve la punta del remo.</p>',
      [['Cruzar el espigón a pie. Ve a la sección {n}.', 2], ['Remar por el canal. Ve a la sección {n}.', 3]]),
    scene(2, 'El espigón', 140, 740, 'La bahía',
      '<p>Un golpe de mar te empapa las botas. En la última roca descubres una cadena. Siguiéndola a tientas llegas a la boya.</p>',
      [['Abrir la lámpara. Ve a la sección {n}.', 4]]),
    scene(3, 'El canal', 560, 740, 'La bahía',
      '<p>Un tañido te sirve de guía. Es la campana de la boya. Cuando por fin la alcanzas, quedan apenas unos minutos para que llegue el correo.</p><p>Para abrir la lámpara, ve a la sección <span data-scene-ref="costa-4">4</span>.</p>', []),
    scene(4, 'La boya', 350, 990, 'La bahía',
      '<p>Colocas la lámpara en su soporte. La niebla se rasga y ves, en mitad del paso, el mástil de un barco hundido. A lo lejos se acerca el correo. ¿Qué luz le muestras?</p>',
      [['Encender la luz blanca fija. Ve a la sección {n}.', 5], ['Enviar destellos rojos. Ve a la sección {n}.', 6]]),
    scene(5, 'La sirena', 140, 1280, 'Desenlaces',
      '<p>El correo enfila el paso. La sirena rasga la noche y, con un crujido, el casco se encalla en los restos del naufragio. Desde la costa ya salen las lanchas de auxilio.</p>', []),
    scene(6, 'Al amanecer', 560, 1280, 'Desenlaces',
      '<p>El correo se detiene mar adentro. Al amanecer, un remolcador le abre paso. Al cruzar junto a la boya, la capitana se lleva la mano a la visera y te saluda.</p>', []),
  ];
  const buoy = book.pages[5];
  buoy.hint = {label:'Recordar el código', text:'La luz blanca da vía libre. Los destellos rojos piden al barco que espere.'};
  buoy.notes = 'A la boya se llega a pie o en barca. Evita empezar con «Saltas del bote». En ambas rutas llevas la lámpara.';
  buoy.reviewed = true;
  return book;
}
