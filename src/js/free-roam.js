// Exploração livre (pós-jogo): depois de vencer, os mapas já jogados ficam
// abertos para andar à vontade, com as criaturas paralisadas e inofensivas.
//   - Vencer o modo solo nas Backrooms libera as BACKROOMS (andares 1 a 10).
//   - Vencer o modo solo nas Poolrooms libera as POOLROOMS (andares 1 a 10).
//   - Vencer o cooperativo (o repelente afasta os partygoers e a dupla se
//     encontra) libera o LABIRINTO DO DUO (as 5 fases).
// O desbloqueio fica salvo no navegador (localStorage) e aparece no menu
// inicial (passo EXPLORAÇÃO LIVRE, no desktop e no VR).
// Nada aqui toca no DOM: o mesmo código roda no jogo e nos testes.

export const FREE_ROAM_KEY = 'monachopsis-free-roam-v1';

// theme: visual do andar (map-themes.js); floors: quantos andares/fases;
// agent: mostra o corpo da agente no andar 5 (só no solo).
export const FREE_ROAM_MAPS = {
  backrooms: {
    label: 'BACKROOMS', theme: 'backrooms', floors: 10, agent: true, unit: 'ANDAR',
    sub: 'ANDARES 1 A 10', lock: 'VENÇA O SOLO NAS BACKROOMS',
  },
  poolrooms: {
    label: 'POOLROOMS', theme: 'poolrooms', floors: 10, agent: true, unit: 'ANDAR',
    sub: 'ANDARES 1 A 10', lock: 'VENÇA O SOLO NAS POOLROOMS',
  },
  coop: {
    label: 'LABIRINTO DO DUO', theme: 'backrooms', floors: 5, agent: false, unit: 'FASE',
    sub: 'FASES 1 A 5 E O CORREDOR DO OPERADOR', lock: 'VENÇA O COOPERATIVO',
    // Depois da fase 5 vem o corredor do operador (andar 0), com os partygoers
    // paralisados na porta; a porta da sala volta para a fase 1.
    finale: 'corridor',
  },
};

export const FREE_ROAM_IDS = Object.keys(FREE_ROAM_MAPS);

export function isFreeRoamId(id) {
  return Object.prototype.hasOwnProperty.call(FREE_ROAM_MAPS, id);
}

// Lê o que já foi liberado. Qualquer lixo no armazenamento vira "nada liberado".
export function parseUnlocks(raw) {
  let saved = {};
  try {
    saved = raw ? JSON.parse(raw) : {};
  } catch {
    saved = {};
  }
  const unlocks = {};
  FREE_ROAM_IDS.forEach((id) => { unlocks[id] = Boolean(saved && saved[id] === true); });
  return unlocks;
}

export function readUnlocks(storage = globalThis.localStorage) {
  try {
    return parseUnlocks(storage?.getItem(FREE_ROAM_KEY));
  } catch {
    return parseUnlocks(null);
  }
}

export function anyUnlocked(unlocks) {
  return FREE_ROAM_IDS.some((id) => unlocks[id]);
}

// Libera um mapa (vencer não tira nada que já estava liberado).
export function unlockFreeRoam(id, storage = globalThis.localStorage) {
  const unlocks = readUnlocks(storage);
  if (!isFreeRoamId(id)) return unlocks;
  const fresh = !unlocks[id];
  unlocks[id] = true;
  try {
    storage?.setItem(FREE_ROAM_KEY, JSON.stringify(unlocks));
  } catch {
    // Sem armazenamento (navegação privada): vale só para esta sessão.
  }
  if (fresh && typeof globalThis.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
    globalThis.dispatchEvent(new CustomEvent('free-roam-unlocked', { detail: { id, unlocks } }));
  }
  return unlocks;
}

// Depois do último andar (ou fase), a porta volta para o primeiro. No duo, a
// fase 5 leva antes ao corredor do operador (andar 0) e de lá volta à fase 1.
export const FREE_ROAM_FINALE_FLOOR = 0;
export function nextFreeRoamFloor(id, floor) {
  const map = FREE_ROAM_MAPS[id];
  const total = map?.floors ?? 1;
  const current = Number.isFinite(floor) ? Math.floor(floor) : 0;
  if (current >= total) return map?.finale ? FREE_ROAM_FINALE_FLOOR : 1;
  return current < 1 ? 1 : current + 1;
}
