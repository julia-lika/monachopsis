// Menu inicial em passos: primeiro UM JOGADOR, COOPERATIVO ou EXPLORAÇÃO LIVRE;
// depois o mapa (um jogador: ENTRAR NO LOBBY e CONTINUAR), o papel no duo
// (operador ou explorador, com a conexão da sala) ou o mapa liberado para
// explorar. O painel do cooperativo (#coop-panel) é aberto pelo
// coop-explorer.js (botão #coop-open, ?sala=) e pelo operator-lobby.js
// (?operador): este script só acompanha qual passo aparece. Os botões da
// exploração livre ([data-explore]) começam o jogo em phase-zero.js.
// O passo vai em #start-screen[data-step] (o CSS do fundo temático usa).
import { FREE_ROAM_MAPS, anyUnlocked, readUnlocks } from './free-roam.js?v=20261207-livre2';

const $ = (id) => document.getElementById(id);
const screen = $('start-screen');
const mode = $('menu-mode');
const solo = $('menu-solo');
const explore = $('menu-explore');
const coop = $('coop-panel');
const continueButton = $('continue-game');
const save = $('mode-solo-save');
const exploreCard = $('mode-explore');
const exploreDesc = $('mode-explore-desc');
const sliceCard = $('mode-slice');

// Beep curto em cada botão do menu (o menu do VR chama o mesmo window.menuBeep).
const MENU_BEEP = new Audio('assets/audio/menu-beep.mp3');
MENU_BEEP.volume = 0.7;
let menuBeepAt = -Infinity;
window.menuBeep = () => {
  const now = performance.now();
  if (now - menuBeepAt < 90) return;
  menuBeepAt = now;
  MENU_BEEP.currentTime = 0;
  MENU_BEEP.play().catch(() => {});
};
screen?.addEventListener('click', (event) => {
  if (event.target.closest?.('button, .mode-card, [data-menu-back]')) window.menuBeep();
}, true);

// Vertical slice do duo: o mesmo painel de papéis, mas o operador abre a sala
// no modo de ~2 min 30 s (window.quantumSlice, lido em operator-lobby.js). O
// explorador só digita o código: quem decide o modo é a sala do operador.
// ?slice na URL já abre o painel nesse modo.
const COOP_LABEL = 'Cooperativo. Escolha seu papel';
const SLICE_LABEL = 'Vertical slice. Escolha seu papel';
const EXPLORER_DESC = $('coop-explorer-desc')?.textContent || '';
const SLICE_EXPLORER_DESC = 'Digite o código da sala e atravesse 2 fases curtas até o operador.';
function setSlice(on) {
  if (window.quantumCoop?.active) return;
  window.quantumSlice = on;
  if ($('coop-label')) $('coop-label').textContent = on ? SLICE_LABEL : COOP_LABEL;
  if ($('coop-explorer-desc')) $('coop-explorer-desc').textContent = on ? SLICE_EXPLORER_DESC : EXPLORER_DESC;
}

// Exploração livre: o cartão fica bloqueado até a primeira vitória, e cada
// mapa só abre depois de vencido.
function syncExplore() {
  const unlocks = readUnlocks();
  const open = anyUnlocked(unlocks);
  if (exploreCard) exploreCard.setAttribute('aria-disabled', String(!open));
  if (exploreDesc) {
    const names = Object.keys(FREE_ROAM_MAPS).filter((id) => unlocks[id]).map((id) => FREE_ROAM_MAPS[id].label);
    exploreDesc.textContent = open
      ? `Ande pelos mapas que você já venceu, com as criaturas paralisadas. Liberado: ${names.join(', ')}.`
      : 'Bloqueada. Vença o modo solo ou o cooperativo para andar pelos mapas já jogados, com as criaturas paralisadas.';
  }
  document.querySelectorAll('#menu-explore [data-explore]').forEach((button) => {
    const map = FREE_ROAM_MAPS[button.dataset.explore];
    if (!map) return;
    const unlocked = Boolean(unlocks[button.dataset.explore]);
    button.disabled = !unlocked;
    const small = button.querySelector('small');
    if (small) small.textContent = unlocked ? map.sub : `BLOQUEADO — ${map.lock}`;
  });
  return open;
}

function sync() {
  let step = 'mode';
  if (coop && !coop.hidden) step = 'coop';
  else if (solo && !solo.hidden) step = 'solo';
  else if (explore && !explore.hidden) step = 'explore';
  if (mode) mode.hidden = step !== 'mode';
  if (screen) screen.dataset.step = step;
  // Jogo salvo: aparece no cartão UM JOGADOR (o CONTINUAR fica no passo do mapa).
  if (save && continueButton) {
    save.hidden = continueButton.hidden;
    save.textContent = continueButton.hidden ? '' : (window.i18n?.source(continueButton) ?? continueButton.textContent).replace(/^CONTINUAR\s*—\s*/, 'JOGO SALVO: ');
  }
  syncExplore();
}

$('coop-open')?.addEventListener('click', () => setSlice(false));
sliceCard?.addEventListener('click', () => {
  setSlice(true);
  coop.hidden = false;
  solo.hidden = true;
  if (explore) explore.hidden = true;
  sync();
  $('coop-host')?.focus();
});
$('mode-solo')?.addEventListener('click', () => {
  solo.hidden = false;
  coop.hidden = true;
  if (explore) explore.hidden = true;
  sync();
  $('start-game')?.focus();
});
exploreCard?.addEventListener('click', () => {
  if (!syncExplore() || !explore) return;
  explore.hidden = false;
  solo.hidden = true;
  coop.hidden = true;
  sync();
  explore.querySelector('[data-explore]:not(:disabled)')?.focus();
});
document.querySelectorAll('[data-menu-back]').forEach((button) => button.addEventListener('click', () => {
  setSlice(false);
  solo.hidden = true;
  coop.hidden = true;
  if (explore) explore.hidden = true;
  sync();
  $('mode-solo')?.focus();
}));
if (coop) new MutationObserver(sync).observe(coop, { attributes: true, attributeFilter: ['hidden'] });
if (continueButton) new MutationObserver(sync).observe(continueButton, { attributes: true, childList: true, characterData: true, subtree: true });
// Venceu (solo ou duo) nesta mesma sessão: o menu já mostra o mapa liberado.
window.addEventListener('free-roam-unlocked', sync);
// Voltou ao menu (Esc): confere de novo o que está liberado.
if (screen) new MutationObserver(() => { if (!screen.hidden) sync(); }).observe(screen, { attributes: true, attributeFilter: ['hidden'] });
if (new URLSearchParams(location.search).has('slice')) {
  setSlice(true);
  if (coop) coop.hidden = false;
}
sync();
