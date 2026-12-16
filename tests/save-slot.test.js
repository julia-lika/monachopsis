import test from 'node:test';
import assert from 'node:assert/strict';
import { advanceFloor, createGameState, markAgentFound } from '../src/js/game-state.js';
import {
  SAVE_SLOT_KEY,
  createSaveRecord,
  describeState,
  formatPlayTime,
  safePlaceLine,
  parseSaveRecord,
  readSaveSlot,
  wakeFromSave,
  writeSaveSlot,
} from '../src/js/save-slot.js';

function memoryStorage() {
  const data = new Map();
  return {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => data.set(key, String(value)),
    removeItem: (key) => data.delete(key),
  };
}

const floor3 = () => ({
  ...advanceFloor(advanceFloor(createGameState('010110101100', 1, 'poolrooms'))),
  runId: 'run-a',
  playSeconds: 754.4,
  sanity: 81.6,
});

test('formata o tempo de jogo da fita', () => {
  assert.equal(formatPlayTime(0), '0:00');
  assert.equal(formatPlayTime(75), '1:15');
  assert.equal(formatPlayTime(3725), '1:02:05');
  assert.equal(formatPlayTime(undefined), '0:00');
});

test('grava e lê a fita com o estado, os equipamentos e a partida', () => {
  const storage = memoryStorage();
  writeSaveSlot(createSaveRecord(floor3(), { gear: { qlink: true, visor: true, qps: true }, savedAt: 1 }), storage);
  assert.ok(storage.getItem(SAVE_SLOT_KEY));

  const record = readSaveSlot(storage);
  assert.equal(record.state.floor, 3);
  assert.equal(record.state.map, 'poolrooms');
  assert.equal(record.state.runId, 'run-a');
  assert.equal(record.state.playSeconds, 754.4);
  assert.deepEqual(record.gear, { qlink: true, visor: true, qps: true });
});

test('fita vazia, estragada ou do lobby não vale', () => {
  assert.equal(readSaveSlot(memoryStorage()), null);
  assert.equal(parseSaveRecord('{nao é json'), null);
  assert.equal(parseSaveRecord({ version: 99, state: floor3() }), null);
  assert.equal(parseSaveRecord(createSaveRecord(createGameState('010110101100', 0))), null);
});

test('descreve a fita para a caixa do interfone', () => {
  assert.deepEqual(describeState(floor3(), 'POOLROOMS'), {
    floor: 3,
    place: 'POOLROOMS · ANDAR 03',
    sanity: 82,
    time: '12:34',
  });
});

test('sanidade zerada acorda na fita só se ela for desta partida e não ficar antes do recomeço', () => {
  const record = createSaveRecord(floor3());
  assert.equal(wakeFromSave(record, { runId: 'run-a', restartFloor: 1 }), true);
  assert.equal(wakeFromSave(record, { runId: 'run-b', restartFloor: 1 }), false);
  assert.equal(wakeFromSave(record, { runId: undefined, restartFloor: 1 }), false);
  assert.equal(wakeFromSave(null, { runId: 'run-a', restartFloor: 1 }), false);
  // Achou a agente: o recomeço é o andar 6, e uma fita do andar 3 fica para trás.
  assert.equal(wakeFromSave(record, { runId: 'run-a', restartFloor: 6 }), false);
  const hard = createSaveRecord({ ...markAgentFound(createGameState('010110101100', 7)), runId: 'run-a' });
  assert.equal(wakeFromSave(hard, { runId: 'run-a', restartFloor: 6 }), true);
});

test('a frase do lugar seguro muda com o andar e com a entidade furiosa', () => {
  assert.notEqual(safePlaceLine(1), safePlaceLine(2));
  assert.equal(safePlaceLine(1), safePlaceLine(6));
  assert.match(safePlaceLine(7, { enraged: true }), /Nem aqui ela vai esperar/);
  assert.match(safePlaceLine(10, { enraged: true, final: true }), /Último andar/);
});
