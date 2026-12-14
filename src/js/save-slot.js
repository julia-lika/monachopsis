// Fita de gravação do modo solo: o único jogo salvo que o CONTINUAR retoma.
// Só se grava falando no interfone do homem das cavernas de papelão (o ponto
// de save, components/save-point.js), um por andar, do andar 1 ao 10.
// O duo e a exploração livre não usam a fita.
import { restoreGameState, serializeGameState } from './game-state.js?v=20261207-alto1';

export const SAVE_SLOT_KEY = 'quantum-backrooms-fita-v1';
const SLOT_VERSION = 1;

// 75 s -> "1:15"; 3725 s -> "1:02:05".
export function formatPlayTime(seconds) {
  const total = Math.max(0, Math.floor(Number(seconds) || 0));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}

export function createSaveRecord(state, { gear = {}, savedAt = Date.now() } = {}) {
  return {
    version: SLOT_VERSION,
    savedAt,
    gear: { qlink: Boolean(gear.qlink), visor: Boolean(gear.visor), qps: Boolean(gear.qps) },
    state: JSON.parse(serializeGameState(state)),
  };
}

export function parseSaveRecord(raw) {
  try {
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!parsed || parsed.version !== SLOT_VERSION || !parsed.state) return null;
    const state = restoreGameState(parsed.state);
    if (!(state.floor >= 1)) return null;
    return { ...parsed, state };
  } catch {
    return null;
  }
}

export function writeSaveSlot(record, storage = globalThis.localStorage) {
  storage?.setItem(SAVE_SLOT_KEY, JSON.stringify(record));
}

export function readSaveSlot(storage = globalThis.localStorage) {
  try {
    const raw = storage?.getItem(SAVE_SLOT_KEY);
    return raw ? parseSaveRecord(raw) : null;
  } catch {
    return null;
  }
}

// O que a caixa do interfone mostra: andar, mapa, sanidade e tempo de jogo.
export function describeState(state, mapLabel = 'BACKROOMS') {
  return {
    floor: state.floor,
    place: `${mapLabel} · ANDAR ${String(state.floor).padStart(2, '0')}`,
    sanity: Math.round(Math.max(0, Math.min(100, state.sanity ?? 100))),
    time: formatPlayTime(state.playSeconds),
  };
}

// Sanidade zerada: acorda no andar da fita quando ela é desta mesma partida e
// não fica antes do recomeço normal (andar 1, ou 6 depois de achar a agente).
export function wakeFromSave(record, { runId, restartFloor }) {
  if (!record || !runId || record.state.runId !== runId) return false;
  return record.state.floor >= restartFloor;
}

// Frase do interfone (texto próprio do jogo), escolhida pelo andar.
const LINES = [
  'O interfone no peito do homem das cavernas chia. Do outro lado, alguém anota o seu nome.',
  'O papelão está úmido, mas o sorriso continua no lugar. O interfone espera você falar.',
  'Ele segura o cajado como quem conhece a saída. Não conhece. Mas o interfone grava.',
  'Uma luz vermelha pisca no interfone. Tudo o que você fez até aqui cabe numa fita.',
  'Alguém respira do outro lado do interfone. Ninguém responde, mas a fita está rodando.',
];
const ENRAGED_LINE = 'Até o papelão parece tremer. Ela está perto. Grave rápido.';
const FINAL_LINE = 'Último andar. O homem das cavernas aponta o cajado para a luz branca.';

export function intercomLine(floor, { enraged = false, final = false } = {}) {
  if (final) return FINAL_LINE;
  if (enraged) return ENRAGED_LINE;
  const index = ((Math.floor(Number(floor) || 1) - 1) % LINES.length + LINES.length) % LINES.length;
  return LINES[index];
}
