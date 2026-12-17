import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  QUBITS, SPIN_MS, REVEAL_MS, STRING_MS, BIT_STYLE, replayFocus, replayAt, isRevealed, pickFocus, hitTest, regionAtCell,
  MEASURED_LINE, replayCaption, regionsWithBits,
} from '../src/js/qps-quantum-view.js';
import { listRegions } from '../src/js/qubit-regions.js';
import { MAZE_SIZE } from '../src/js/maze-physics.js';
import { regionLabel } from '../src/js/coop/coop-world.js';

test('o sorteio é um replay que toca uma vez e para no resultado (não é medição contínua)', () => {
  assert.equal(replayAt(0).phase, 'spin');
  assert.equal(replayAt(SPIN_MS).phase, 'reveal');
  assert.equal(replayAt(SPIN_MS + REVEAL_MS).phase, 'string');
  assert.equal(replayAt(SPIN_MS + REVEAL_MS + STRING_MS).phase, 'done');
  // Muito tempo depois continua parado no resultado: não recomeça sozinho.
  assert.equal(replayAt((SPIN_MS + REVEAL_MS + STRING_MS) * 10).phase, 'done');
  assert.equal(replayAt(null).phase, 'done');
});

test('as áreas: todas cinza, depois se pintam uma por uma da esquerda para a direita, e ficam paradas', () => {
  for (let q = 0; q < QUBITS; q += 1) {
    assert.equal(isRevealed({ phase: 'spin', progress: 0.9 }, q), false);
    assert.equal(isRevealed({ phase: 'done', progress: 1 }, q), true);
  }
  assert.equal(isRevealed({ phase: 'reveal', progress: 0 }, 0), false);
  assert.equal(isRevealed({ phase: 'reveal', progress: 0.5 }, 0), true);
  assert.equal(isRevealed({ phase: 'reveal', progress: 0.5 }, 11), false);
  assert.equal(isRevealed({ phase: 'reveal', progress: 0.999 }, 11), true);
});

test('uma frase só, fixa: tudo foi medido antes, num computador quântico (o banco gravado é de QPU)', () => {
  assert.match(MEASURED_LINE, /MEDIDO ANTES/);
  assert.match(MEASURED_LINE, /COMPUTADOR QUÂNTICO/);
  const bank = JSON.parse(readFileSync(new URL('../src/data/quantum-bank.json', import.meta.url), 'utf8'));
  assert.ok(bank.entries.length > 0);
  bank.entries.forEach((entry) => assert.notEqual(entry.source, 'local-sim'));
});

test('no fim do replay os 12 resultados viram a string binária, e o destaque passa por cada dígito', () => {
  const caption = replayCaption('string', [...'000111100000']);
  assert.match(caption[0], /string binária 000111100000/);
  assert.equal(replayFocus({ phase: 'string', progress: 0 }, 5), 0);
  assert.equal(replayFocus({ phase: 'string', progress: 0.999 }, 5), 11);
  assert.equal(replayFocus({ phase: 'done', progress: 1 }, 5), 5);
  assert.equal(isRevealed({ phase: 'string', progress: 0 }, 11), true);
});

test('as frases do replay não usam jargão', () => {
  [...replayCaption('spin'), ...replayCaption('reveal'), ...replayCaption('string', [...'010101010101'])]
    .forEach((text) => assert.doesNotMatch(text, /\b(RY|CX|CZ|superposição|emaranh|circuito|q\d+)\b/i, text));
});

test('a frase, o replay e a legenda têm tradução em inglês', () => {
  const en = readFileSync(new URL('../src/js/i18n-en.js', import.meta.url), 'utf8');
  const keys = [...en.matchAll(/^\s*"((?:[^"\\]|\\.)*)":/gm)].map((m) => m[1]);
  const escape = (p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const covered = (text) => keys.some((key) => new RegExp(`^${key.split('{}').map(escape).join('[\\s\\S]*?')}$`).test(text));
  [...replayCaption('spin'), ...replayCaption('reveal'), ...replayCaption('string', [...'010101010101'])]
    .forEach((text) => assert.ok(covered(text), text));
  [MEASURED_LINE, '▶ COMO ESTE ANDAR FOI SORTEADO', 'Corredores', 'Sala aberta', '■ 0 CORREDORES', '■ 1 SALA ABERTA', '? MUDOU LONGE DE VOCÊ', '■ PORTA']
    .forEach((text) => assert.ok(en.includes(`"${text}":`), text));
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

test('cores: 0 = corredores (verde-água), 1 = sala aberta (âmbar)', () => {
  assert.equal(BIT_STYLE[0].label, 'CORREDORES');
  assert.equal(BIT_STYLE[1].label, 'SALA ABERTA');
  assert.notEqual(BIT_STYLE[0].main, BIT_STYLE[1].main);
});

test('telão do operador: cada região do duo recebe o bit do seu qubit', () => {
  const regions = listRegions(MAZE_SIZE).map((r) => ({ ...r, label: regionLabel(r) }));
  const data = regionsWithBits(regions, '000111011011');
  assert.equal(data.regions.length, 12);
  data.regions.forEach((r) => assert.equal(r.bit, Number('000111011011'[r.qubit])));
  assert.equal(regionsWithBits(regions, '0101'), null);
  assert.equal(regionsWithBits(regions, ''), null);
});
