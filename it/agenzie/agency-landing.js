'use strict';

const menu = document.getElementById('navlinks');
const menuButton = document.getElementById('mobileToggle');
function setMenu(open) {
  menu.classList.toggle('show', open);
  menuButton.setAttribute('aria-expanded', String(open));
  menuButton.setAttribute('aria-label', open ? 'Chiudi il menu' : 'Apri il menu');
}
menuButton.addEventListener('click', () => setMenu(!menu.classList.contains('show')));
menu.querySelectorAll('a').forEach(link => link.addEventListener('click', () => setMenu(false)));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu.classList.contains('show')) {
    setMenu(false);
    menuButton.focus();
  }
});
document.getElementById('year').textContent = String(new Date().getFullYear());

// Keep the direct download fallback visible when native playback fails.
const video = document.querySelector('#video-frame video');
const showVideoError = () => { document.getElementById('video-error').hidden = false; };
video.addEventListener('error', showVideoError);
video.querySelector('source').addEventListener('error', showVideoError);
