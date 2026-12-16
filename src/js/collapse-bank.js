// Colapso das paredes da IA (duo e vertical slice) lido de medições quânticas.
//
// src/data/collapse-bank.json guarda, na ordem em que foram medidos, os
// resultados dos circuitos de backend/collapse_circuit.py:
//   wall-80..95   1 qubit em RY: '1' = parede, '0' = passagem (chance p);
//   split-85..95  2 qubits emaranhados: '10' = parede em A, '01' = em B,
//                 '00' = passagem ('11' só vem do ruído e é descartado);
//   coin          1 qubit em H: lado A ou B quando a parede é certa (p = 1).
// Cada colapso consome o PRÓXIMO resultado do circuito da chance pedida
// (arredondada para o nível gravado mais perto). Sem banco, o plano B clássico
// sorteia com `random`, com as mesmas chances.
//
// Nada aqui toca no DOM: roda no operador e nos testes.

export const WALL_LEVELS = [80, 85, 90, 95];
export const SPLIT_LEVELS = [85, 90, 95];

export class CollapseBankError extends Error {}

export function parseCollapseBank(data) {
  if (!data || data.version !== 1 || data.bit_order !== 'qubit0-first' || !Array.isArray(data.circuits)) {
    throw new CollapseBankError('formato de banco de colapso desconhecido');
  }
  const circuits = {};
  data.circuits.forEach((circuit) => {
    const width = circuit?.qubits;
    const text = circuit?.outcomes;
    if (!circuit?.id || ![1, 2].includes(width) || typeof text !== 'string' || !text.length || text.length % width || /[^01]/.test(text)) {
      throw new CollapseBankError(`circuito inválido: ${circuit?.id}`);
    }
    circuits[circuit.id] = { id: circuit.id, qubits: width, shots: text.length / width, outcomes: text };
  });
  [...WALL_LEVELS.map((p) => `wall-${p}`), ...SPLIT_LEVELS.map((p) => `split-${p}`), 'coin'].forEach((id) => {
    if (!circuits[id]) throw new CollapseBankError(`falta o circuito ${id}`);
  });
  return { source: data.source, backend: data.backend, jobId: data.job_id ?? null, executedAt: data.executed_at ?? null, circuits };
}

export async function loadCollapseBank(url = 'data/collapse-bank.json', fetchImpl = globalThis.fetch) {
  const response = await fetchImpl(url, { cache: 'no-cache' });
  if (!response.ok) throw new CollapseBankError(`banco de colapso indisponível (${response.status})`);
  return parseCollapseBank(await response.json());
}

function nearest(levels, p) {
  const percent = p * 100;
  return levels.reduce((best, level) => (Math.abs(level - percent) < Math.abs(best - percent) ? level : best));
}

// De onde vem o colapso, em texto curto (registro do operador e créditos).
export function collapseOrigin(bank) {
  if (!bank) return 'sorteio clássico';
  if (bank.source === 'local-sim') return 'simulador quântico';
  return String(bank.backend || 'QPU').toUpperCase();
}

export function createCollapseSource({ bank = null, random = Math.random } = {}) {
  // Cada circuito começa num ponto do banco tirado da semente da partida.
  const cursor = {};
  if (bank) Object.values(bank.circuits).forEach((circuit) => { cursor[circuit.id] = Math.floor(random() * circuit.shots); });
  const stats = { quantum: 0, classical: 0, certain: 0 };

  function next(id) {
    const circuit = bank.circuits[id];
    const shot = cursor[id] % circuit.shots;
    cursor[id] = shot + 1;
    const bits = circuit.outcomes.slice(shot * circuit.qubits, (shot + 1) * circuit.qubits);
    return { circuit: id, shot, bits };
  }

  return {
    get bank() {
      return bank;
    },
    get stats() {
      return { ...stats };
    },
    origin() {
      return collapseOrigin(bank);
    },

    // Uma parede num lugar só: vira parede com chance p.
    single(p) {
      if (p >= 0.999) {
        stats.certain += 1;
        return { wall: true, quantum: null };
      }
      if (!bank) {
        stats.classical += 1;
        const roll = random();
        return { wall: roll < p, roll, quantum: null };
      }
      stats.quantum += 1;
      const measured = next(`wall-${nearest(WALL_LEVELS, p)}`);
      return { wall: measured.bits === '1', quantum: measured };
    },

    // Parede em A ou em B (chance total p): devolve 0 (A), 1 (B) ou -1 (passagem).
    split(p) {
      if (!bank) {
        stats.classical += 1;
        const roll = random();
        if (p >= 0.999) return { place: roll < 0.5 ? 0 : 1, roll, quantum: null };
        return { place: roll < p / 2 ? 0 : (roll < p ? 1 : -1), roll, quantum: null };
      }
      stats.quantum += 1;
      if (p >= 0.999) {
        const measured = next('coin');
        return { place: measured.bits === '0' ? 0 : 1, quantum: measured };
      }
      const id = `split-${nearest(SPLIT_LEVELS, p)}`;
      // '11' é ruído do hardware (o circuito ideal nunca dá): pula para o próximo.
      for (let tries = 0; tries < 64; tries += 1) {
        const measured = next(id);
        if (measured.bits === '10') return { place: 0, quantum: measured };
        if (measured.bits === '01') return { place: 1, quantum: measured };
        if (measured.bits === '00') return { place: -1, quantum: measured };
      }
      return { place: -1, quantum: null };
    },
  };
}
