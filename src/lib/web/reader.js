// Embedded verbatim in the standalone reader. No application dependencies.
(() => {
  const get = id => document.getElementById(id);
  const screens = [...document.querySelectorAll('main > section')];
  const scenes = new Map(screens.filter(s => s.dataset.scene).map(s => [s.dataset.scene, s]));
  const images = JSON.parse(get('images').textContent);
  const cover = get('cover');
  const first = scenes.values().next().value;
  const preview = document.body.dataset.preview;
  const key = 'literactiva:reader:' + document.body.dataset.book;
  const resume = get('resume');
  const begin = get('begin');
  const notice = get('notice');
  let saved;
  let active;
  let size = 0;
  let storage = !preview;

  function unavailable() {
    storage = false;
    notice.textContent = 'Solo se conserva la partida mientras esta página siga abierta.';
  }

  if (storage) {
    try {
      saved = scenes.get(localStorage.getItem(key));
      const preference = Number(localStorage.getItem(key + ':size'));
      if (Number.isInteger(preference) && preference >= -2 && preference <= 4) size = preference;
    } catch { unavailable(); }
  }

  function store(suffix, value) {
    if (!storage) return;
    try { localStorage.setItem(key + suffix, value); }
    catch { unavailable(); }
  }

  function resize(delta) {
    size = Math.max(-2, Math.min(4, size + delta));
    document.documentElement.style.setProperty('--scale', String(1 + size * 0.1));
    get('smaller').disabled = size === -2;
    get('larger').disabled = size === 4;
    if (delta) store(':size', String(size));
  }

  function show(next) {
    if (!next) return;
    if (active) {
      active.hidden = true;
      active.querySelectorAll('details.hint').forEach(el => { el.open = false; });
    }
    active = next;
    for (const img of active.querySelectorAll('img[data-asset]')) {
      if (!img.hasAttribute('src')) img.src = images[img.dataset.asset];
    }
    active.hidden = false;
    get('tools').hidden = active === cover;
    if (active.dataset.scene) {
      saved = active;
      store('', active.dataset.scene);
    }
    resume.hidden = !saved;
    begin.textContent = saved ? 'Empezar de nuevo' : 'Empezar';
    begin.classList.toggle('primary', !saved);
    window.scrollTo(0, 0);
    active.focus({ preventScroll: true });
  }

  function restart() {
    if (saved && saved !== first) {
      get('confirm').showModal();
    } else show(first);
  }

  get('accept').onclick = () => { get('confirm').close(); show(first); };
  get('cancel').onclick = () => get('confirm').close();
  get('smaller').onclick = () => resize(-1);
  get('larger').onclick = () => resize(1);
  resume.onclick = () => show(saved);
  begin.onclick = restart;
  document.addEventListener('click', event => {
    const button = event.target.closest('button[data-go],a[data-go]');
    if (button) { event.preventDefault(); show(get(button.dataset.go)); }
  });
  document.addEventListener('keydown', event => {
    if (event.ctrlKey || event.metaKey || event.altKey || get('confirm').open || event.repeat) return;
    if (/^[1-9]$/.test(event.key)) active.querySelectorAll('.choice')[Number(event.key) - 1]?.click();
  });

  resize(0);
  show(preview === 'scene' ? first : cover);
})();
