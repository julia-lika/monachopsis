"""Circuitos do COLAPSO das paredes da IA (modo duo e vertical slice).

A IA escolhe onde pôr uma parede em superposição e com que chance ela vira
parede (p). Na hora do colapso o jogo não sorteia um número: ele lê o próximo
resultado medido destes circuitos num computador quântico (banco gravado em
src/data/collapse-bank.json, um resultado por shot, na ordem em que saíram).

Circuitos (bitstring do jogo: caractere i = qubit i):

  wall-80 .. wall-95   1 qubit, RY(theta) com sin^2(theta/2) = p.
                       Mede 1 -> parede, 0 -> passagem.
  split-85 .. split-95 2 qubits emaranhados: parede em A OU em B, nunca nas duas.
                       Estado: sqrt(1-p)|00> + sqrt(p/2)|10> + sqrt(p/2)|01>
                       ('10' = parede em A, '01' = parede em B, '00' = passagem;
                       '11' só aparece por ruído do hardware e é descartado).
                       Preparo: RY no qubit 0 (P(q0=1) = p/2) e, só quando
                       q0 = 0, um RY controlado no qubit 1 (X, CRY, X).
  coin                 1 qubit em H: escolhe A ou B quando a parede é certa (p = 1).
"""

from __future__ import annotations

import math
import random

WALL_LEVELS = (80, 85, 90, 95)
SPLIT_LEVELS = (85, 90, 95)


def circuit_ids() -> list[str]:
    return [f"wall-{p}" for p in WALL_LEVELS] + [f"split-{p}" for p in SPLIT_LEVELS] + ["coin"]


def _angle(prob: float) -> float:
    return 2 * math.asin(math.sqrt(max(0.0, min(1.0, prob))))


def qubits_of(cid: str) -> int:
    return 2 if cid.startswith("split-") else 1


def ideal_probabilities(cid: str) -> dict[str, float]:
    """Distribuição ideal de cada circuito (bitstring do jogo -> probabilidade)."""
    if cid == "coin":
        return {"0": 0.5, "1": 0.5}
    kind, level = cid.split("-")
    p = int(level) / 100
    if kind == "wall":
        return {"0": 1 - p, "1": p}
    return {"00": 1 - p, "10": p / 2, "01": p / 2, "11": 0.0}


def sample_outcomes(cid: str, shots: int, rng: random.Random | None = None) -> list[str]:
    """Simulador exato (sem credenciais): resultados na ordem dos shots."""
    rng = rng or random.Random()
    probs = ideal_probabilities(cid)
    keys = list(probs)
    return rng.choices(keys, weights=[probs[k] for k in keys], k=shots)


def build_qiskit_circuit(cid: str):
    from qiskit import QuantumCircuit

    if cid == "coin":
        circuit = QuantumCircuit(1)
        circuit.h(0)
    else:
        kind, level = cid.split("-")
        p = int(level) / 100
        if kind == "wall":
            circuit = QuantumCircuit(1)
            circuit.ry(_angle(p), 0)
        else:
            circuit = QuantumCircuit(2)
            # q0 = parede em A, com chance p/2.
            circuit.ry(_angle(p / 2), 0)
            # q1 = parede em B, só se não houver em A: P(q1=1 | q0=0) = (p/2) / (1 - p/2).
            circuit.x(0)
            circuit.cry(_angle((p / 2) / (1 - p / 2)), 0, 1)
            circuit.x(0)
    circuit.measure_all()
    return circuit


def qiskit_key_to_game_bits(key: str, qubits: int) -> str:
    """Chave do Qiskit (qubit 0 à direita) -> bitstring do jogo (qubit 0 primeiro)."""
    return key.replace(" ", "")[-qubits:][::-1]
