import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  CIRCUIT, QUBITS, STAGES, STAGE_MS, stageAt, pickFocus, hitTest, groupBits, nextFlash, regionAtCell, ryStrength, BIT_STYLE,
} from '../src/js/qps-quantum-view.js';
import { listRegions } from '../src/js/qubit-regions.js';
import { MAZE_SIZE } from '../src/js/maze-physics.js';

test('o circuito desenhado tem exatamente as portas do circuito real (backend/quantum_circuit.py)', () => {
  const source = readFileSync(new URL('../backend/quantum_circuit.py', import.meta.url), 'utf8');
  const build = source.slice(source.indexOf('def build_qiskit_circuit'));
  // As chamadas, na ordem em que o Qiskit as recebe.
  const calls = [...build.matchAll(/circuit\.(ry|cx|cz|measure_all)\(/g)].map((m) => m[1]);
  const layers = calls.filter((call, i) => call !== calls[i - 1]);
  assert.deepEqual(layers, ['ry', 'cx', 'ry', 'cz', 'ry', 'measure_all']);

  const kinds = CIRCUIT.ops.map((op) => op.kind);
  const count = (kind) => kinds.filter((k) => k === kind).length;
  assert.equal(count('ry'), 3 * QUBITS);
  assert.equal(count('cx'), QUBITS - 1);
  assert.equal(count('cz'), QUBITS);
  assert.equal(count('measure'), QUBITS);
  assert.equal(CIRCUIT.ops.length, 3 * QUBITS + (QUBITS - 1) + QUBITS + QUBITS);
});

test('CX em cadeia (q, q+1), CZ em anel (q, q+1 mod 12) e as três camadas de RY na ordem certa', () => {
  const cx = CIRCUIT.ops.filter((op) => op.kind === 'cx').map((op) => op.qubits);
  assert.deepEqual(cx, Array.from({ length: QUBITS - 1 }, (_, q) => [q, q + 1]));
  const cz = CIRCUIT.ops.filter((op) => op.kind === 'cz').map((op) => op.qubits);
  assert.deepEqual(cz, Array.from({ length: QUBITS }, (_, q) => [q, (q + 1) % QUBITS]));
  assert.deepEqual([...new Set(CIRCUIT.ops.filter((op) => op.kind === 'ry').map((op) => op.angle))], ['theta', 'phi', 'psi']);
  // Colunas só crescem: a medição é a última etapa.
  const cols = CIRCUIT.ops.map((op) => op.col);
  assert.deepEqual(cols, [...cols].sort((a, b) => a - b));
  assert.equal(CIRCUIT.ops.at(-1).kind, 'measure');
});

test('o ciclo CIRCUITO -> MEDIÇÃO -> MAPA tem 3 etapas iguais e recomeça', () => {
  assert.deepEqual(STAGES, ['CIRCUITO', 'MEDIÇÃO', 'MAPA']);
  assert.deepEqual(stageAt(0), { stage: 0, progress: 0 });
  assert.equal(stageAt(STAGE_MS).stage, 1);
  assert.equal(stageAt(STAGE_MS * 2 + STAGE_MS / 2).stage, 2);
  assert.equal(stageAt(STAGE_MS * 3).stage, 0);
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

test('os bits saem em linhas de 3, como a grade do mapa', () => {
  assert.deepEqual(groupBits([...'000111011011']), ['000', '111', '011', '011']);
});

test('só pisca o qubit cujo bit mudou, e nada na primeira leitura', () => {
  const none = Array(12).fill(0);
  assert.deepEqual(nextFlash(null, [...'000111011011'], none, 1000), none);
  const next = nextFlash([...'000111011011'], [...'010111011011'], none, 1000);
  assert.equal(next[1], 1900);
  assert.equal(next.filter((value) => value > 0).length, 1);
});

test('cores: 0 = corredores (verde-água), 1 = sala aberta (âmbar), como no quadro de qubits', () => {
  assert.equal(BIT_STYLE[0].label, 'CORREDORES');
  assert.equal(BIT_STYLE[1].label, 'SALA ABERTA');
  assert.notEqual(BIT_STYLE[0].main, BIT_STYLE[1].main);
});

test('o brilho da porta RY segue sin²(ângulo/2): ângulo 0 fraco, π forte', () => {
  assert.ok(ryStrength(0) < ryStrength(Math.PI / 2));
  assert.ok(ryStrength(Math.PI / 2) < ryStrength(Math.PI));
  assert.ok(ryStrength(Math.PI) <= 1);
});

test('telão do operador: cada região do duo recebe o bit do seu qubit, e a frase diz onde ele está', async () => {
  const { regionsWithBits, operatorReadout, STAGE_TEXT } = await import('../src/js/qps-quantum-view.js');
  const { regionLabel } = await import('../src/js/coop/coop-world.js');
  const regions = listRegions(MAZE_SIZE).map((r) => ({ ...r, label: regionLabel(r) }));
  const data = regionsWithBits(regions, '000111011011');
  assert.equal(data.regions.length, 12);
  data.regions.forEach((r) => assert.equal(r.bit, Number('000111011011'[r.qubit])));
  assert.equal(regionsWithBits(regions, '0101'), null);
  assert.equal(regionsWithBits(regions, ''), null);
  const q4 = data.regions.find((r) => r.qubit === 4);
  const parts = operatorReadout(q4).map((p) => p.text);
  assert.deepEqual(parts, [`ELE EM ${q4.label}`, '· q4 = 1', '· SALA ABERTA']);
  assert.equal(operatorReadout(null), null);
  assert.equal(STAGE_TEXT.length, STAGES.length);
});

test('as frases novas do telão têm tradução em inglês', () => {
  const en = readFileSync(new URL('../src/js/i18n-en.js', import.meta.url), 'utf8');
  ['ELE EM {}', '· SALA ABERTA', '· CORREDORES', '0 Corredores', '1 Sala aberta', 'COMO O MAPA NASCE',
    'CIRCUITO: os 12 qubits giram (RY) e se emaranham (CX, CZ).'].forEach((pt) => assert.ok(en.includes(`"${pt}"`), pt));
});

test('superposição antes, resultado depois: CIRCUITO esconde tudo, MEDIÇÃO revela um por um, MAPA mostra tudo', async () => {
  const { isRevealed } = await import('../src/js/qps-quantum-view.js');
  for (let q = 0; q < QUBITS; q += 1) {
    assert.equal(isRevealed(0, 0.99, q), false);
    assert.equal(isRevealed(2, 0, q), true);
  }
  assert.equal(isRevealed(1, 0, 0), false);
  assert.equal(isRevealed(1, 0.5, 0), true);
  assert.equal(isRevealed(1, 0.5, 11), false);
  assert.equal(isRevealed(1, 0.999, 11), true);
});

test('vizinhos da grade 3x4: 8 pares lado a lado e 9 em cima/embaixo, sem atravessar a borda', async () => {
  const { neighborPairs } = await import('../src/js/qps-quantum-view.js');
  const pairs = neighborPairs();
  assert.equal(pairs.length, 17);
  assert.ok(!pairs.some(([a, b]) => b === a + 1 && a % 3 === 2));
  assert.ok(pairs.some(([a, b]) => a === 0 && b === 3));
});

test('a frase de cada etapa conta a história do qubit em foco, e toda frase tem tradução', async () => {
  const { stageCaption } = await import('../src/js/qps-quantum-view.js');
  assert.match(stageCaption({ stage: 0, qubit: 7, bit: '1', p1: 0.62 })[1], /62%/);
  assert.match(stageCaption({ stage: 1, qubit: 7, bit: '1' })[1], /Saiu 1/);
  assert.match(stageCaption({ stage: 2, qubit: 7, bit: '1' })[0], /sala aberta/);
  assert.match(stageCaption({ stage: 2, qubit: 3, bit: '0' })[0], /corredores/);
  const en = readFileSync(new URL('../src/js/i18n-en.js', import.meta.url), 'utf8');
  const keys = [...en.matchAll(/^\s*"([^"]+)":/gm)].map((m) => m[1]);
  const covered = (text) => keys.some((key) => new RegExp(`^${key.split('{}').map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[\\s\\S]*?')}$`).test(text));
  [0, 1, 2].forEach((stage) => {
    [stageCaption({ stage }), stageCaption({ stage, qubit: 4, bit: '1', p1: 0.3 }), stageCaption({ stage, qubit: 4, bit: '0' })]
      .flat().forEach((text) => assert.ok(covered(text), text));
  });
});
