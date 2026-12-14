"""Native regression suite exercising unmodified EigenWorld via the habitat adapter."""
import sys
import json
from pathlib import Path
import unittest
import numpy as np

root = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(root / "EIGENWORLD" / "EigenWorld-PreInvestigationCode(Unstable)"))
sys.path.insert(0, str(root / "FanoPet"))
from eigenworld_bridge import Habitat, MAX_PETS, MAX_CELLS
from y323operator import _Y_MATRIX
from pure_world import law_double_step, _fold, _obs_single
from geometry import ManifoldPoint, RawState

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


class LivingAtlasTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.base = Habitat(912, base=32).checkpoint_json()

    def fresh(self):
        return Habitat.restore(self.base)

    def test_checkpoint_replay(self):
        h=self.fresh()
        for _ in range(5):h.tick(births=0)
        raw=h.checkpoint_json()
        copy=Habitat.restore(raw)
        self.assertEqual(h.checkpoint_json(),copy.checkpoint_json())
        for _ in range(4):
            h.tick(births=0);copy.tick(births=0)
        self.assertEqual(h.frame_json(),copy.frame_json())
        self.assertEqual(h.checkpoint_json(),copy.checkpoint_json())

    def test_restore_rejects_bad_values(self):
        d=json.loads(self.base)
        for key,value in (("version",99),("resources",[-1]*MAX_CELLS),("active",[True]),("next_id",0)):
            b=dict(d);b[key]=value
            with self.assertRaises((ValueError,KeyError,TypeError)):Habitat.restore(json.dumps(b))
        b=json.loads(self.base);b["pets"][0]["slot"]=MAX_CELLS
        with self.assertRaises(ValueError):Habitat.restore(json.dumps(b))

    def test_learning_ablation_and_atlas(self):
        active=self.fresh();inactive=self.fresh();inactive.learning=False
        for _ in range(10):
            active.tick(births=0);inactive.tick(births=0)
        self.assertGreater(sum(int(p["counts"].sum()) for p in active.pets),0)
        self.assertEqual(sum(int(p["counts"].sum()) for p in inactive.pets),0)
        self.assertTrue(all(len(p["food_memory"])<=64 for p in active.pets))
        f=active.frame()
        self.assertEqual(len(f["atlas_names"]),64)
        self.assertTrue(all(len(p["atlas"])==64 and len(p["geometric_atlas"])==64 for p in f["pets"]))
        self.assertTrue(all(0<=p["energy"]<=100 for p in f["pets"]))

    def test_trait_inheritance_and_life_cycle(self):
        h=self.fresh()
        p=h.pets[0]
        p["energy"]=90;p["age"]=13
        # Check inherited trait generation directly; stochastic reproduction is tested
        # over a longer run below without assuming a particular population outcome.
        child=h.make_pet(p["slot"],p["state"],28.,p["id"],p["traits"].copy())
        np.testing.assert_array_equal(child["traits"],p["traits"])
        self.assertEqual(child["parent"],p["id"])
        self.assertEqual(child["counts"].sum(),0)
        for _ in range(120):h.tick(births=0)
        self.assertLessEqual(len(h.pets),MAX_PETS)
        self.assertTrue(all(np.isfinite(p["state"]).all() for p in h.pets))
        self.assertTrue(np.isfinite(h.resources).all())
        self.assertTrue((h.resources>=0).all() and (h.resources<=12).all())
        self.assertEqual(len(h.history),120)
        self.assertEqual(h.births,len([x for x in h.lineage if x[1] is not None]))

class OriginalMathContractTests(unittest.TestCase):
    def test_runtime_spectrum_and_frobenius(self):
        expected=np.sort([0,2,2,(9-np.sqrt(33))/8,(9-np.sqrt(33))/8,(9+np.sqrt(33))/8,(9+np.sqrt(33))/8])
        np.testing.assert_allclose(np.linalg.eigvalsh(_Y_MATRIX.conj().T@_Y_MATRIX),expected,atol=1e-10)
        self.assertAlmostEqual(float(np.linalg.norm(_Y_MATRIX)**2),8.5,places=10)
        np.testing.assert_allclose(np.linalg.matrix_power(_Y_MATRIX[np.ix_([0,1,5],[0,1,5])],3),0,atol=1e-10)

    def test_documented_projection_limitation(self):
        x=np.array([0,1,0,1,0,0,0],dtype=float)
        p=ManifoldPoint.from_raw(RawState.from_array(x))
        self.assertAlmostEqual(float(np.linalg.norm(p.to_array())),1.)
        self.assertAlmostEqual(p.to_raw().constraint_value(),.25)

    def test_documented_strength_cancellation_and_fold(self):
        s=np.array([[.2,.3,.1,.1,.2,.5,.4]],dtype=np.complex64)
        np.testing.assert_allclose(law_double_step(s,np.array([.02])),law_double_step(s,np.array([-.02])),atol=1e-6)
        x=np.array([[-1,0,0,0,0,0,0]],dtype=np.complex64)
        np.testing.assert_array_equal(_fold(_fold(x)),_fold(x))
        self.assertFalse(np.array_equal(_fold(_fold(x)),x))

if __name__ == "__main__":
    unittest.main()
