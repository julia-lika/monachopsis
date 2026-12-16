#!/usr/bin/env python3
"""Gera o banco do COLAPSO das paredes (src/data/collapse-bank.json).

Roda os circuitos de backend/collapse_circuit.py e guarda cada resultado na
ordem em que foi medido (um caractere por shot nos circuitos de 1 qubit, dois
nos de 2). No jogo, cada colapso consome o próximo resultado (collapse-bank.js).

  local-sim  simulador exato em Python (padrão, sem credenciais)
  ibm-qpu    hardware real da IBM (IBM_QUANTUM_API_KEY e qiskit-ibm-runtime)

No GitHub: Actions > "Medir o colapso das paredes (IBM)" > Run workflow.

Exemplos:
  python3 tools/pregen_collapse.py                    # simulador
  python3 tools/pregen_collapse.py --backend ibm      # todos os circuitos num job só
  python3 tools/pregen_collapse.py --job-id <ID>      # baixa um job já enviado
"""

from __future__ import annotations

import argparse
import json
import os
import random
import sys
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "backend"))

import collapse_circuit as cc  # noqa: E402


def _service():
    from qiskit_ibm_runtime import QiskitRuntimeService

    token = os.getenv("IBM_QUANTUM_API_KEY")
    if not token:
        raise SystemExit("Defina IBM_QUANTUM_API_KEY para usar --backend ibm.")
    return QiskitRuntimeService(
        channel="ibm_quantum_platform",
        token=token,
        instance=os.getenv("IBM_QUANTUM_INSTANCE") or None,
    )


def _entries_from_job(job, ids: list[str]) -> tuple[dict, dict]:
    result = job.result()
    created = getattr(job, "creation_date", None)
    meta = {
        "source": "ibm-qpu",
        "backend": job.backend().name,
        "job_id": job.job_id(),
        "executed_at": (created.astimezone(timezone.utc) if created else datetime.now(timezone.utc)).isoformat(timespec="seconds"),
    }
    outcomes = {}
    for index, cid in enumerate(ids):
        # get_bitstrings(): um resultado por shot, na ordem medida.
        raw = result[index].data.meas.get_bitstrings()
        outcomes[cid] = [cc.qiskit_key_to_game_bits(key, cc.qubits_of(cid)) for key in raw]
    return meta, outcomes


def ibm_outcomes(ids: list[str], shots: int) -> tuple[dict, dict]:
    from qiskit.transpiler import generate_preset_pass_manager
    from qiskit_ibm_runtime import SamplerV2

    service = _service()
    name = os.getenv("IBM_QUANTUM_BACKEND") or None
    backend = service.backend(name) if name else service.least_busy(operational=True, simulator=False, min_num_qubits=2)
    print(f"backend: {backend.name}", flush=True)
    pass_manager = generate_preset_pass_manager(backend=backend, optimization_level=1)
    pubs = [(pass_manager.run(cc.build_qiskit_circuit(cid)),) for cid in ids]
    job = SamplerV2(mode=backend).run(pubs, shots=shots)
    print(f"job enviado: {job.job_id()} (aguardando a fila da IBM...)", flush=True)
    return _entries_from_job(job, ids)


def build_bank(shots: int, backend: str, seed: int | None, job_id: str | None) -> dict:
    ids = cc.circuit_ids()
    if job_id:
        job = _service().job(job_id)
        print(f"job {job_id}: status {job.status()}", flush=True)
        meta, outcomes = _entries_from_job(job, ids)
    elif backend == "ibm":
        meta, outcomes = ibm_outcomes(ids, shots)
    else:
        rng = random.Random(seed)
        meta = {"source": "local-sim", "backend": "python-exato", "job_id": None,
                "executed_at": datetime.now(timezone.utc).isoformat(timespec="seconds")}
        outcomes = {cid: cc.sample_outcomes(cid, shots, rng) for cid in ids}

    circuits = []
    for cid in ids:
        seq = outcomes[cid]
        counts: dict[str, int] = {}
        for bits in seq:
            counts[bits] = counts.get(bits, 0) + 1
        ideal = cc.ideal_probabilities(cid)
        total = len(seq)
        # Distância de variação total entre o medido e o ideal (0 = idêntico): o ruído do hardware.
        tvd = 0.5 * sum(abs(counts.get(k, 0) / total - ideal.get(k, 0)) for k in set(ideal) | set(counts))
        circuits.append({
            "id": cid,
            "qubits": cc.qubits_of(cid),
            "shots": total,
            "ideal": {k: round(v, 4) for k, v in ideal.items()},
            "counts": dict(sorted(counts.items())),
            "tvd_vs_ideal": round(tvd, 4),
            "outcomes": "".join(seq),
        })

    return {
        "version": 1,
        "bit_order": "qubit0-first",
        "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        **meta,
        "circuits": circuits,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--shots", type=int, default=4096)
    parser.add_argument("--backend", choices=["local", "ibm"], default="local")
    parser.add_argument("--job-id", default=None)
    parser.add_argument("--seed", type=int, default=None)
    parser.add_argument("--out", type=Path, default=ROOT / "src" / "data" / "collapse-bank.json")
    args = parser.parse_args()
    bank = build_bank(args.shots, args.backend, args.seed, args.job_id)
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(bank, indent=1) + "\n", encoding="utf-8")
    print(f"gravado: {args.out} ({len(bank['circuits'])} circuitos, {bank['source']} {bank['backend']})")


if __name__ == "__main__":
    main()
