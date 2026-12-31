const menu = document.getElementById('menu');
const closeMenu = () => menu.setAttribute('aria-expanded','false');
menu.onclick = () => menu.setAttribute('aria-expanded', String(menu.getAttribute('aria-expanded') !== 'true'));
document.addEventListener('click', event => { if (!menu.contains(event.target)) closeMenu(); });
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
    closeMenu();
    menu.focus();
  }
});
const shot = document.getElementById('shot');
if (shot) {
  const views = document.querySelectorAll('[data-view]');
  views.forEach(button => button.onclick = () => {
    views.forEach(item => item.setAttribute('aria-pressed',String(item === button)));
    shot.src = './assets/' + button.dataset.view + '.webp';
    shot.alt = button.dataset.alt;
  });
  const modal = document.querySelector('dialog');
  document.querySelector('.screen').onclick = () => {
    const image = modal.querySelector('img');
    image.src = shot.src;
    image.alt = shot.alt;
    modal.showModal();
  };
  modal.onclick = event => {
    if (event.target === modal || event.target.closest('button')) modal.close();
  };
}

const tools = document.querySelector('.guide-tools');
if (tools) {
  const printIndex = document.createElement('div');
  printIndex.className = 'print-index';
  printIndex.append(document.querySelector('#indice ol').cloneNode(true));
  tools.before(printIndex);
  const input = tools.querySelector('input');
  const results = document.getElementById('resultados');
  const normalize = text => text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const topics = [...document.querySelectorAll('.guide section')].map(section => ({
    title: section.querySelector('h2').textContent,
    target: '#' + section.id,
    text: normalize(section.textContent),
  }));
  tools.hidden = false;
  tools.querySelector('button').onclick = () => window.print();
  input.oninput = () => {
    results.replaceChildren();
    const query = normalize(input.value.trim());
    if (!query) return;
    const words = query.split(/\s+/);
    const matches = topics.filter(topic => words.every(word => topic.text.includes(word)));
    if (!matches.length) results.textContent = 'Sin resultados. Prueba con «mapa», «pistas» o «PDF».';
    for (const match of matches) {
      const link = document.createElement('a');
      link.href = match.target;
      link.textContent = match.title;
      results.append(link);
    }
  };
  input.onkeydown = event => {
    if (event.key === 'Enter') results.querySelector('a')?.click();
  };
}
