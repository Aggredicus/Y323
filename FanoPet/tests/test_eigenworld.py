"""Native regression suite exercising unmodified EigenWorld via the habitat adapter."""
import sys
from pathlib import Path
import unittest
import numpy as np

root = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(root / "EIGENWORLD" / "EigenWorld-PreInvestigationCode(Unstable)"))
sys.path.insert(0, str(root / "FanoPet"))
from eigenworld_bridge import Habitat, MAX_PETS, MAX_CELLS

class HabitatTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.h = Habitat(323, base=40)

    def test_original_engine_advances_and_renders(self):
        h = self.h
        start = h.world.step
        for _ in range(4):
            h.tick()
        self.assertEqual(h.world.step, start + 4)
        f = h.frame()
        self.assertGreater(len(f["cells"]), 0)
        self.assertLessEqual(len(f["cells"]), MAX_CELLS)
        self.assertEqual(sum(f["materials"]), len(f["cells"]))
        self.assertTrue(all(len(c["state"]) == 7 and len(c["imag"]) == 7 and len(c["pos"]) == 3 for c in f["cells"]))
        self.assertTrue(np.isfinite(h.world.S[h.world.indices]).all())
        self.assertTrue(np.isfinite(h.resources).all())
        self.assertTrue((h.resources >= 0).all())
        self.assertLessEqual(len(h.pets), MAX_PETS)
        self.assertTrue(all(h.world.active[p["slot"]] for p in h.pets))
        self.assertTrue(all(p["age"] > 0 for p in h.pets))
        self.assertTrue(h.frame_json().startswith("{"))

    def test_pet_state_import(self):
        h = self.h
        with self.assertRaises(ValueError):
            h.add_pet([0.0]*13)
        with self.assertRaises(ValueError):
            h.add_pet([float("nan")]*14)
        self.assertTrue(h.add_pet([.3,.2]*7))
        p = h.pets[-1]
        self.assertEqual(p["state"].shape,(7,))
        self.assertAlmostEqual(float(np.linalg.norm(p["state"])),1.,places=5)

if __name__ == "__main__":
    unittest.main()
