import { Project, BookPage } from '@/types/project';
import demoEscena1 from '@/assets/demo-escena1.png';
import demoCover from '/images/portada-demo.jpg';

function uid() {
  return crypto.randomUUID?.() || String(Date.now() + Math.random());
}

export function createDemoProject(): Project {
  const ids = Array.from({ length: 10 }, () => uid());

  const pages: BookPage[] = [
    {
      id: ids[0], number: 1, title: 'El despertar',
      content: '<h1>El despertar</h1><p>Abres los ojos en una <strong>cueva oscura</strong>. El aire huele a humedad y a musgo. No recuerdas cómo has llegado aquí. A tu izquierda hay un <em>pasadizo estrecho</em> y a tu derecha una <em>escalera de piedra</em> que sube.</p><p>Una antorcha crepita en la pared, a punto de apagarse.</p>',
      image: { url: demoEscena1, alt: 'Una antorcha ilumina un pasadizo y una escalera de piedra dentro de la cueva.', position: 'after-title' },
      position: { x: 400, y: 50 },
      choices: [
        { id: uid(), text: 'Ir por el pasadizo estrecho', targetPageId: ids[1] },
        { id: uid(), text: 'Subir por la escalera de piedra', targetPageId: ids[2] },
      ],
      isEnding: false, category: 'normal',
    },
    {
      id: ids[1], number: 2, title: 'El pasadizo',
      content: '<h2>El pasadizo</h2><p>Avanzas agachado por el pasadizo. Las paredes están cubiertas de <strong>símbolos grabados</strong> que no puedes descifrar. Tras un recodo, encuentras un esqueleto sentado contra la pared. Entre sus huesos descansa una <em>llave oxidada</em>.</p><p>Sin pensarlo dos veces, la recoges y sigues adelante.</p>',
      image: null,
      position: { x: 150, y: 250 },
      choices: [
        { id: uid(), text: 'Continuar por el pasadizo', targetPageId: ids[3] },
        { id: uid(), text: 'Volver atrás e intentar la escalera', targetPageId: ids[2] },
      ],
      isEnding: false, category: 'normal',
    },
    {
      id: ids[2], number: 3, title: 'La sala del trono',
      content: '<h2>La sala del trono</h2><p>La escalera te lleva a una amplia <strong>sala del trono</strong> abandonada. Telarañas cubren un trono de madera podrida. En una mesa hay una <em>espada corta</em> y unas <em>monedas de oro</em> esparcidas.</p><p>Un viejo mago aparece entre las sombras: "Bienvenido, viajero. Necesito tu ayuda."</p>',
      image: null,
      position: { x: 650, y: 250 },
      choices: [
        { id: uid(), text: 'Coger la espada y explorar el corredor norte', targetPageId: ids[4] },
        { id: uid(), text: 'Hablar con el mago', targetPageId: ids[5] },
      ],
      isEnding: false, category: 'normal',
    },
    {
      id: ids[3], number: 4, title: 'La puerta cerrada',
      content: '<h2>La puerta cerrada</h2><p>El pasadizo desemboca en una <strong>puerta de hierro</strong> con una cerradura vieja. Si encontraste la llave, podrás abrirla. Si no, tendrás que buscar otro camino.</p>',
      image: null,
      position: { x: 150, y: 500 },
      choices: [
        { id: uid(), text: 'Intentar abrir la puerta', targetPageId: ids[6] },
        { id: uid(), text: 'Descender hacia el río subterráneo', targetPageId: ids[7] },
      ],
      isEnding: false, category: 'normal',
    },
    {
      id: ids[4], number: 5, title: 'El corredor norte',
      content: '<h2>El corredor norte</h2><p>Con la espada al cinto y las monedas tintineando, avanzas por un corredor decorado con <strong>tapices raídos</strong>. Una puerta se abre a una <em>biblioteca</em> y otra a un <em>jardín interior</em> lleno de enredaderas.</p>',
      image: null,
      position: { x: 400, y: 500 },
      choices: [
        { id: uid(), text: 'Entrar en la biblioteca', targetPageId: ids[5] },
        { id: uid(), text: 'Explorar el jardín interior', targetPageId: ids[7] },
      ],
      isEnding: false, category: 'normal',
    },
    {
      id: ids[5], number: 6, title: 'La biblioteca del mago',
      content: '<h2>La biblioteca del mago</h2><p>Estanterías hasta el techo llenas de <strong>libros polvorientos</strong>. El mago te saluda con una sonrisa. "Toma, necesitarás esto", dice ofreciéndote un <em>amuleto antiguo</em> y una <em>poción</em>.</p><p>Con los nuevos objetos en tu poder, decides continuar la aventura.</p>',
      image: null,
      position: { x: 650, y: 500 },
      choices: [
        { id: uid(), text: 'Seguir hacia la salida', targetPageId: ids[8] },
        { id: uid(), text: 'Bajar al río subterráneo', targetPageId: ids[7] },
      ],
      isEnding: false, category: 'normal',
    },
    {
      id: ids[6], number: 7, title: 'El tesoro oculto',
      content: '<h2>El tesoro oculto</h2><p>La puerta se abre con un chirrido. Dentro encuentras un <strong>cofre repleto de oro</strong> y gemas. ¡Has encontrado el tesoro legendario!</p><p>Con tus riquezas, sales de la cueva hacia la luz del sol. La aventura ha terminado… por ahora.</p>',
      image: null,
      position: { x: 50, y: 750 },
      choices: [],
      isEnding: true, category: 'ending',
    },
    {
      id: ids[7], number: 8, title: 'El río subterráneo',
      content: '<h2>El río subterráneo</h2><p>Desciendes hasta un <strong>río de aguas oscuras</strong>. La corriente es fuerte. Hay una balsa precaria atada a la orilla. Cruzar será peligroso, pero al otro lado ves una salida iluminada.</p>',
      image: null,
      position: { x: 350, y: 750 },
      choices: [
        { id: uid(), text: 'Cruzar en la balsa', targetPageId: ids[8] },
        { id: uid(), text: 'Nadar a contracorriente', targetPageId: ids[9] },
      ],
      isEnding: false, category: 'checkpoint',
    },
    {
      id: ids[8], number: 9, title: 'La salida',
      content: '<h2>La salida</h2><p>La luz del amanecer te ciega por un momento. Estás fuera. El <strong>bosque</strong> se extiende ante ti, lleno de promesas y nuevos peligros.</p><p>Has sobrevivido a la cueva. Tu aventura en el mundo exterior está a punto de comenzar.</p>',
      image: null,
      position: { x: 650, y: 750 },
      choices: [],
      isEnding: true, category: 'ending',
    },
    {
      id: ids[9], number: 10, title: 'Las aguas te atrapan',
      content: '<h2>Las aguas te atrapan</h2><p>La corriente es demasiado fuerte. Tus fuerzas se agotan y las <strong>aguas oscuras</strong> te arrastran hacia las profundidades. Tu aventura termina aquí.</p>',
      image: null,
      position: { x: 350, y: 950 },
      choices: [],
      isEnding: true, category: 'death',
    },
  ];

  return {
    id: uid(),
    title: 'La Cueva del Destino (Demo)',
    author: 'Literactiva Studio',
    description: 'Un proyecto de ejemplo para aprender a usar Literactiva. Explora una cueva misteriosa con múltiples caminos y finales.',
    genre: 'Aventura',
    cover: {
      backgroundImage: demoCover,
      showTextOverlay: false,
      titleText: '',
      subtitleText: '',
      authorText: '',
      textPosition: { x: 50, y: 50 },
    },
    credits: '<p style="text-align: center"><strong>La Cueva del Destino</strong></p><p style="text-align: center">Proyecto de demostración</p><p style="text-align: center">Creado con Literactiva Studio</p><p style="text-align: center">© 2026 — Ejemplo educativo</p>',
    pages,
    settings: { defaultFont: 'Lora', pageSize: 'A5' },
    metadata: {
      created: new Date().toISOString(),
      modified: new Date().toISOString(),
      version: '1.0',
    },
  };
}
