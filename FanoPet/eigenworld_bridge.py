"""Browser adapter for the existing Y323 EigenWorld engine.
The environmental evolution calls the unmodified pure_world.step_world.
FanoPet inhabitants are an explicitly new experimental overlay.
"""
import json
import numpy as np
from pure_world import (seed_from_island, create_pure_world, step_world,
                        material_from_states, geography_positions, _make_material_poles,
                        _obs_single, _fold, law_double_step)

MAX_BASE = 192
MAX_CELLS = 384
MAX_PETS = 24

class Habitat:
    def __init__(self, seed=323, base=MAX_BASE):
        self.rng = np.random.default_rng(int(seed))
        original = seed_from_island()
        ids = original.indices
        n = min(max(16, int(base)), MAX_BASE, len(ids))
        # Deterministic sample of the original island; cap quadratic work on mobile.
        sample = np.sort(self.rng.choice(ids, n, replace=False))
        self.world = create_pure_world(MAX_CELLS)
        self.world.S[:n] = original.S[sample]
        self.world.P[:n] = original.P[sample]
        self.world.active[:n] = True
        self.world.witness, self.world.witness2 = _make_material_poles(self.world.S[:n])
        self.resources = np.full(MAX_CELLS, 8., dtype=float)
        self.pets = []
        self.next_id = 1
        self.births = 0
        self.deaths = 0
        self.seed = int(seed)
        for _ in range(8):
            self.add_pet()

    def add_pet(self, state=None, parent=None):
        ids = self.world.indices
        if not len(ids) or len(self.pets) >= MAX_PETS:
            return False
        slot = int(self.rng.choice(ids))
        if state is None:
            z = self.world.S[slot].copy()
        else:
            raw = np.asarray(state, dtype=float)
            if raw.shape != (14,) or not np.isfinite(raw).all() or np.max(np.abs(raw)) > 1.00001:
                raise ValueError("Expected 14 finite bounded components")
            z = (raw[::2] + 1j * raw[1::2]).astype(np.complex64)
            norm = np.linalg.norm(z)
            z = z / norm if norm > 1e-9 else self.world.S[slot].copy()
        self.pets.append(dict(id=self.next_id, parent=parent, slot=slot, state=z,
                              energy=48., age=0, action="arrived", visits={}))
        self.next_id += 1
        return True

    def tick(self, diffuse=.06, threshold=3.0, births=2):
        # Actual original EigenWorld rules, not a replacement automaton.
        self.world = step_world(self.world, t_diffuse=float(np.clip(diffuse, 0, .25)),
                                threshold=float(np.clip(threshold, .5, 20)),
                                max_births=int(np.clip(births, 0, 2)))
        ids = self.world.indices
        if not len(ids):
            return
        states = self.world.S[ids]
        positions = self.world.P[ids]
        mats = material_from_states(states)
        day = .25 + .75 * max(0., float(np.sin(self.world.step * 2*np.pi/120)))
        # New overlay: limited renewable resource units, not physical energy.
        self.resources[ids] = np.minimum(12., self.resources[ids] + day*np.where(mats == 1,.23,np.where(mats == 2,.13,.025)))
        newborns = []
        survivors = []
        for p in self.pets:
            p["age"] += 1
            if not self.world.active[p["slot"]]:
                p["slot"] = int(ids[0])
            here = p["slot"]
            p["energy"] -= .36
            p["action"] = "rest"
            if self.resources[here] >= 1 and p["energy"] < 82:
                quantity = min(2., self.resources[here])
                self.resources[here] -= quantity
                p["energy"] += quantity*2.3
                p["action"] = "feed"
            elif day > .36:
                distance = np.linalg.norm(positions - self.world.P[here], axis=1)
                near = np.argsort(distance)[:min(12, len(ids))]
                # Preference depends on actual 7-complex-component state overlap,
                # local geography and resource abundance.
                coherence = np.abs(states[near].conj() @ p["state"])**2
                score = self.resources[ids[near]]*.24 + coherence*.7 - distance[near]*.04
                score += self.rng.uniform(0,.12,len(near))
                target = int(ids[near[int(np.argmax(score))]])
                if target != here:
                    p["slot"] = target
                    p["energy"] -= .2
                    p["action"] = "forage"
            p["visits"][int(p["slot"])] = p["visits"].get(int(p["slot"]),0)+1
            # The same observation, folding and double-step laws as the environment.
            mixed = .8*p["state"] + .2*self.world.S[p["slot"]]
            p["state"] = law_double_step(_fold(np.array([_obs_single(mixed)])))[0]
            if p["energy"] <= 0 or p["age"] > 480:
                self.deaths += 1
                continue
            if p["energy"] > 76 and p["age"] > 12 and len(self.pets)+len(newborns)<MAX_PETS and self.rng.random()<.04:
                p["energy"] -= 28
                newborns.append(dict(id=self.next_id, parent=p["id"], slot=p["slot"], state=p["state"].copy(),
                                     energy=28.,age=0,action="born",visits={}))
                self.next_id += 1
                self.births += 1
                p["action"]="divide"
            survivors.append(p)
        self.pets = survivors + newborns

    def frame(self):
        ids = self.world.indices
        S = self.world.S[ids]
        P = geography_positions(S,self.world.P[ids])
        mats = material_from_states(S)
        cells = [dict(slot=int(slot), pos=P[i].tolist(), state=S[i].real.tolist(),
                      imag=S[i].imag.tolist(), material=int(mats[i]), food=float(self.resources[slot]))
                 for i,slot in enumerate(ids)]
        pets = [dict(id=p["id"],parent=p["parent"],slot=p["slot"],age=p["age"],energy=float(p["energy"]),
                     action=p["action"],state=p["state"].real.tolist(),imag=p["state"].imag.tolist(),
                     visits=len(p["visits"])) for p in self.pets]
        return dict(tick=int(self.world.step),seed=self.seed,cells=cells,pets=pets,
                    emergence=int(self.world.emergence_count),births=self.births,deaths=self.deaths,
                    materials=np.bincount(mats,minlength=4).tolist(),
                    resource=float(self.resources[ids].sum()))

    def frame_json(self):
        return json.dumps(self.frame(), allow_nan=False)
