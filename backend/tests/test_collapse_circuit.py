"""Circuitos do colapso das paredes. Rodar a partir de backend/:  python3 -m unittest discover -s tests -v"""

import os
import random
import sys
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

import collapse_circuit as cc  # noqa: E402


class CollapseCircuitTest(unittest.TestCase):
    def test_distribuicoes_ideais_normalizadas(self):
        for cid in cc.circuit_ids():
            self.assertAlmostEqual(sum(cc.ideal_probabilities(cid).values()), 1.0, places=9, msg=cid)

    def test_parede_dividida_nunca_fecha_os_dois_lados(self):
        for level in cc.SPLIT_LEVELS:
            probs = cc.ideal_probabilities(f"split-{level}")
            self.assertEqual(probs["11"], 0.0)
            self.assertAlmostEqual(probs["10"], probs["01"])
            self.assertAlmostEqual(probs["10"] + probs["01"], level / 100)

    def test_simulador_respeita_a_chance(self):
        rng = random.Random(3)
        seq = cc.sample_outcomes("wall-85", 20000, rng)
        self.assertAlmostEqual(seq.count("1") / len(seq), 0.85, delta=0.01)

    def test_qiskit_bate_com_o_ideal(self):
        try:
            from qiskit.quantum_info import Statevector
        except ImportError:
            self.skipTest("qiskit não instalado")
        for cid in cc.circuit_ids():
            circuit = cc.build_qiskit_circuit(cid)
            circuit.remove_final_measurements()
            probs = Statevector(circuit).probabilities_dict()
            game = {cc.qiskit_key_to_game_bits(k, cc.qubits_of(cid)): v for k, v in probs.items()}
            for bits, p in cc.ideal_probabilities(cid).items():
                self.assertAlmostEqual(game.get(bits, 0.0), p, places=6, msg=f"{cid} {bits}")


if __name__ == "__main__":
    unittest.main()
