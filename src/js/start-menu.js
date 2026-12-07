// Menu inicial em passos: primeiro UM JOGADOR ou COOPERATIVO; depois o mapa
// (um jogador: ENTRAR NO LOBBY e CONTINUAR) ou o papel no duo (operador ou
// explorador, com a conexão da sala). O painel do cooperativo (#coop-panel) é
// aberto pelo coop-explorer.js (botão #coop-open, ?sala=) e pelo
// operator-lobby.js (?operador): este script só acompanha qual passo aparece.
// O passo vai em #start-screen[data-step] (o CSS do fundo temático usa).
const $ = (id) => document.getElementById(id);
const screen = $('start-screen');
const mode = $('menu-mode');
const solo = $('menu-solo');
const coop = $('coop-panel');
const continueButton = $('continue-game');
const save = $('mode-solo-save');

function sync() {
  const step = coop && !coop.hidden ? 'coop' : (solo && !solo.hidden ? 'solo' : 'mode');
  if (mode) mode.hidden = step !== 'mode';
  if (screen) screen.dataset.step = step;
  // Jogo salvo: aparece no cartão UM JOGADOR (o CONTINUAR fica no passo do mapa).
  if (save && continueButton) {
    save.hidden = continueButton.hidden;
    save.textContent = continueButton.hidden ? '' : continueButton.textContent.replace(/^CONTINUAR\s*—\s*/, 'JOGO SALVO: ');
  }
}

$('mode-solo')?.addEventListener('click', () => {
  solo.hidden = false;
  coop.hidden = true;
  sync();
  $('start-game')?.focus();
});
document.querySelectorAll('[data-menu-back]').forEach((button) => button.addEventListener('click', () => {
  solo.hidden = true;
  coop.hidden = true;
  sync();
  $('mode-solo')?.focus();
}));
if (coop) new MutationObserver(sync).observe(coop, { attributes: true, attributeFilter: ['hidden'] });
if (continueButton) new MutationObserver(sync).observe(continueButton, { attributes: true, childList: true, characterData: true, subtree: true });
sync();
