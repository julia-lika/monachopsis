import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  QUBITS, SPIN_MS, REVEAL_MS, BIT_STYLE, replayAt, isRevealed, pickFocus, hitTest, nextFlash, regionAtCell,
  plainCaption, regionsWithBits, operatorReadout,
} from '../src/js/qps-quantum-view.js';
import { listRegions } from '../src/js/qubit-regions.js';
import { MAZE_SIZE } from '../src/js/maze-physics.js';
import { regionLabel } from '../src/js/coop/coop-world.js';

test('o sorteio é um replay que toca uma vez e para no resultado (não é medição contínua)', () => {
  assert.equal(replayAt(0).phase, 'spin');
  assert.equal(replayAt(SPIN_MS).phase, 'reveal');
  assert.equal(replayAt(SPIN_MS + REVEAL_MS).phase, 'done');
  // Muito tempo depois continua parado no resultado: não recomeça sozinho.
  assert.equal(replayAt((SPIN_MS + REVEAL_MS) * 10).phase, 'done');
  assert.equal(replayAt(null).phase, 'done');
});

test('as moedas: todas girando, depois param uma por uma da esquerda para a direita, e ficam paradas', () => {
  for (let q = 0; q < QUBITS; q += 1) {
    assert.equal(isRevealed({ phase: 'spin', progress: 0.9 }, q), false);
    assert.equal(isRevealed({ phase: 'done', progress: 1 }, q), true);
  }
  assert.equal(isRevealed({ phase: 'reveal', progress: 0 }, 0), false);
  assert.equal(isRevealed({ phase: 'reveal', progress: 0.5 }, 0), true);
  assert.equal(isRevealed({ phase: 'reveal', progress: 0.5 }, 11), false);
  assert.equal(isRevealed({ phase: 'reveal', progress: 0.999 }, 11), true);
});

test('as frases não usam jargão e dizem que o andar foi sorteado uma vez só', () => {
  const all = ['spin', 'reveal', 'done'].flatMap((phase) => [
    ...plainCaption({ phase }), ...plainCaption({ phase, bit: '0' }), ...plainCaption({ phase, bit: '1' }),
  ]);
  all.forEach((text) => assert.doesNotMatch(text, /\b(RY|CX|CZ|superposição|emaranh|circuito|q\d+)\b/i, text));
  assert.match(plainCaption({ phase: 'done', bit: '1' })[0], /sala aberta/);
  assert.match(plainCaption({ phase: 'done', bit: '0' })[0], /corredores/);
  assert.match(plainCaption({ phase: 'done' })[1], /uma vez/);
});

test('toda frase do QPS e do telão tem tradução em inglês', () => {
  const en = readFileSync(new URL('../src/js/i18n-en.js', import.meta.url), 'utf8');
  const keys = [...en.matchAll(/^\s*"((?:[^"\\]|\\.)*)":/gm)].map((m) => m[1]);
  const escape = (p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const covered = (text) => keys.some((key) => new RegExp(`^${key.split('{}').map(escape).join('[\\s\\S]*?')}$`).test(text));
  ['spin', 'reveal', 'done'].forEach((phase) => {
    [plainCaption({ phase }), plainCaption({ phase, bit: '1' }), plainCaption({ phase, bit: '0' })]
      .flat().forEach((text) => assert.ok(covered(text), text));
  });
  ['✓ ANDAR SORTEADO AO NASCER', '▶ COMO ESTE ANDAR FOI SORTEADO', 'CLIQUE: REVER', 'ELE EM B2', '· SALA ABERTA',
    '· CORREDORES', '0 Corredores', '1 Sala aberta', '■ 0 CORREDORES', '■ 1 SALA ABERTA', '? MUDOU LONGE DE VOCÊ']
    .forEach((text) => assert.ok(covered(text), text));
});

test('foco: cursor vence qubit fixado, que vence a região onde o jogador está', () => {
  assert.deepEqual(pickFocus({ hover: 4, pinned: 2, here: 0 }), { qubit: 4, source: 'hover' });
  assert.deepEqual(pickFocus({ pinned: 2, here: 0 }), { qubit: 2, source: 'pinned' });
  assert.deepEqual(pickFocus({ here: 0 }), { qubit: 0, source: 'here' });
  // q0 é um qubit válido (não pode ser confundido com "sem foco").
  assert.deepEqual(pickFocus({ hover: 0 }), { qubit: 0, source: 'hover' });
  assert.deepEqual(pickFocus({}), { qubit: null, source: null });
});

test('o clique cai no retângulo certo e o último desenhado vence', () => {
  const hits = [
    { type: 'qubit', qubit: 3, x: 0, y: 0, w: 10, h: 10 },
    { type: 'region', qubit: 5, x: 20, y: 20, w: 30, h: 30 },
    { type: 'region', qubit: 6, x: 40, y: 40, w: 30, h: 30 },
  ];
  assert.equal(hitTest(hits, 5, 5).qubit, 3);
  assert.equal(hitTest(hits, 45, 45).qubit, 6);
  assert.equal(hitTest(hits, 25, 25).qubit, 5);
  assert.equal(hitTest(hits, 100, 100), null);
});

test('a região sob o jogador é a do qubit certo na grade 3x4 real do mapa', () => {
  const regions = listRegions(MAZE_SIZE);
  assert.equal(regionAtCell(regions, 1, 1).qubit, 0);
  assert.equal(regionAtCell(regions, MAZE_SIZE - 2, MAZE_SIZE - 2).qubit, 11);
  assert.equal(regionAtCell(regions, 0, 0), null);
});

test('só pisca o qubit cujo bit mudou, e nada na primeira leitura', () => {
  const none = Array(12).fill(0);
  assert.deepEqual(nextFlash(null, [...'000111011011'], none, 1000), none);
  const next = nextFlash([...'000111011011'], [...'010111011011'], none, 1000);
  assert.equal(next[1], 1900);
  assert.equal(next.filter((value) => value > 0).length, 1);
});

test('cores: 0 = corredores (verde-água), 1 = sala aberta (âmbar)', () => {
  assert.equal(BIT_STYLE[0].label, 'CORREDORES');
  assert.equal(BIT_STYLE[1].label, 'SALA ABERTA');
  assert.notEqual(BIT_STYLE[0].main, BIT_STYLE[1].main);
});

test('telão do operador: cada região do duo recebe o bit do seu qubit, e a frase diz onde ele está', () => {
  const regions = listRegions(MAZE_SIZE).map((r) => ({ ...r, label: regionLabel(r) }));
  const data = regionsWithBits(regions, '000111011011');
  assert.equal(data.regions.length, 12);
  data.regions.forEach((r) => assert.equal(r.bit, Number('000111011011'[r.qubit])));
  assert.equal(regionsWithBits(regions, '0101'), null);
  assert.equal(regionsWithBits(regions, ''), null);
  const q4 = data.regions.find((r) => r.qubit === 4);
  assert.deepEqual(operatorReadout(q4).map((p) => p.text), [`ELE EM ${q4.label}`, '· SALA ABERTA']);
  assert.equal(operatorReadout(null), null);
});
