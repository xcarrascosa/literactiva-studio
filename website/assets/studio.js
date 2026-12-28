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
