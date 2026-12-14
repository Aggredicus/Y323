"""Browser adapter for the existing Y323 EigenWorld engine.
The environmental evolution calls the unmodified pure_world.step_world.
FanoPet inhabitants are an explicitly new experimental overlay.
"""
import json
import numpy as np
from atlas import AtlasVector, CHANNELS
from binding import observe as atlas_observe
from pure_world import (seed_from_island, create_pure_world, step_world,
                        material_from_states, geography_positions, _make_material_poles,
                        _obs_single, _fold, law_double_step)

MAX_BASE = 192
MAX_CELLS = 384
MAX_PETS = 24
MAX_TICK = 2_000_000_000
MAX_CHECKPOINT = 2_000_000
MATERIALS = ('stone', 'sand', 'water', 'air')
TRAITS = ('curiosity', 'mobility', 'metabolism', 'social')

def finite_array(value, shape, limit):
    a = np.asarray(value, dtype=float)
    if a.shape != shape or not np.isfinite(a).all() or np.any(np.abs(a)>limit):
        raise ValueError('Invalid numeric array')
    return a

def integer(x, lo=0, hi=MAX_TICK):
    if type(x) is not int or not lo <= x <= hi:
        raise ValueError('Invalid integer')
    return x

def pack(z):
    return np.stack((z.real,z.imag),axis=-1).tolist()

def unpack(v, shape, limit=1.001):
    a=finite_array(v,shape+(2,),limit)
    z=np.empty(shape,dtype=np.complex64)
    z.real=a[...,0];z.imag=a[...,1]
    return z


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
        self.learning = True
        self.history = []
        self.lineage = []
        self.messages = 0
        for _ in range(8):
            self.add_pet()

    def add_pet(self, state=None, parent=None, name=None):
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
        self.pets.append(self.make_pet(slot,z,48.,parent,name=name))
        self.lineage.append([self.next_id,parent,int(self.world.step)])
        self.next_id += 1
        return True

    def make_pet(self,slot,state,energy,parent=None,traits=None,name=None):
        traits = self.rng.uniform(.25,.75,4) if traits is None else traits
        return dict(id=self.next_id,parent=parent,slot=slot,state=state.copy(),energy=energy,
                    age=0,action="arrived",visits={},traits=np.asarray(traits,dtype=float),
                    q=np.zeros((4,3)),counts=np.zeros((4,3),dtype=np.int64),
                    food_memory={},reward=0.,shared=0,name=(str(name)[:48] if name else "Pet "+str(self.next_id)))

    def profile(self,p):
        # Original Atlas channel definitions, independent of the geometric projection.
        a=AtlasVector()
        for name,value in {"Energy":p["energy"]/100,"Metabolism":p["traits"][2],
             "Locomotion":p["traits"][1],"Sensation":p["traits"][0],
             "Cooperation":p["traits"][3],"MemoryCapacity":min(1,len(p["food_memory"])/64),
             "LanguageBandwidth":min(1,p["shared"]/50),"Autonomy":1.,
             "Lifespan":min(1,p["age"]/480),"Homeostasis":max(0,1-abs(p["energy"]-60)/60),
             "ResourceAbundance":self.resources[p["slot"]]/12}.items():
            a.set_by_name(name,float(value))
        return a.to_array().tolist()

    def learn(self,p,material,action,reward):
        if not self.learning:return
        p["counts"][material,action]+=1
        p["q"][material,action]+=.18*(reward-p["q"][material,action])
        p["reward"]+=reward

    def checkpoint_json(self):
        w=self.world
        pets=[]
        for p in self.pets:
            q={k:v for k,v in p.items() if k not in ("state","traits","q","counts","visits","food_memory")}
            q.update(state=pack(p["state"]),traits=p["traits"].tolist(),q=p["q"].tolist(),
                     counts=p["counts"].tolist(),visits=[[int(k),int(v)] for k,v in p["visits"].items()],
                     food_memory=[[int(k),float(v)] for k,v in p["food_memory"].items()])
            pets.append(q)
        return json.dumps(dict(version=1,engine="eigenworld-d759733",seed=self.seed,learning=self.learning,
            rng=self.rng.bit_generator.state,step=w.step,emergence=w.emergence_count,S=pack(w.S),P=w.P.tolist(),
            active=w.active.tolist(),birth_step=w.birth_step.tolist(),witness=pack(w.witness),witness2=pack(w.witness2),
            resources=self.resources.tolist(),pets=pets,next_id=self.next_id,births=self.births,deaths=self.deaths,
            messages=self.messages,history=self.history,lineage=self.lineage),allow_nan=False,separators=(",",":"))

    @classmethod
    def restore(cls,raw):
        if not isinstance(raw,str) or len(raw)>MAX_CHECKPOINT:raise ValueError("Checkpoint too large")
        d=json.loads(raw)
        if not isinstance(d,dict) or d.get("version")!=1 or d.get("engine")!="eigenworld-d759733":raise ValueError("Unsupported checkpoint")
        h=cls.__new__(cls)
        h.seed=integer(d["seed"],0,2**32-1)
        if type(d["learning"]) is not bool:raise ValueError("Invalid learning mode")
        h.learning=d["learning"]
        h.rng=np.random.default_rng(h.seed)
        rng=d["rng"]
        if rng.get("bit_generator")!="PCG64":raise ValueError("Invalid generator")
        integer(rng["state"]["state"],0,2**128-1);integer(rng["state"]["inc"],0,2**128-1)
        integer(rng["has_uint32"],0,1);integer(rng["uinteger"],0,2**32-1)
        h.rng.bit_generator.state=rng
        w=create_pure_world(MAX_CELLS)
        w.S=unpack(d["S"],(MAX_CELLS,7));w.P=finite_array(d["P"],(MAX_CELLS,3),24).astype(np.float32)
        if len(d["active"])!=MAX_CELLS or any(type(x) is not bool for x in d["active"]):raise ValueError("Invalid active mask")
        w.active=np.array(d["active"],dtype=bool)
        w.step=integer(d["step"]);w.emergence_count=integer(d["emergence"])
        if len(d["birth_step"])!=MAX_CELLS:raise ValueError("Invalid birth steps")
        w.birth_step=np.array([integer(x,0,w.step) for x in d["birth_step"]],dtype=np.int32)
        w.witness=unpack(d["witness"],(7,));w.witness2=unpack(d["witness2"],(7,))
        h.world=w
        h.resources=finite_array(d["resources"],(MAX_CELLS,),12)
        if np.any(h.resources<0):raise ValueError("Negative resource")
        h.next_id=integer(d["next_id"],1);h.births=integer(d["births"]);h.deaths=integer(d["deaths"]);h.messages=integer(d["messages"])
        h.pets=[];seen=set()
        if not isinstance(d["pets"],list) or len(d["pets"])>MAX_PETS:raise ValueError("Invalid population")
        for v in d["pets"]:
            pid=integer(v["id"],1,h.next_id-1);slot=integer(v["slot"],0,MAX_CELLS-1)
            if pid in seen or not w.active[slot]:raise ValueError("Invalid inhabitant location or ID")
            seen.add(pid);parent=v["parent"]
            if parent is not None:integer(parent,1,pid-1)
            if not isinstance(v["name"],str) or len(v["name"])>48 or v["action"] not in ("arrived","rest","feed","forage","divide","born","share"):raise ValueError("Invalid inhabitant label")
            z=unpack(v["state"],(7,));traits=finite_array(v["traits"],(4,),1)
            if np.any(traits<0):raise ValueError("Invalid traits")
            q=finite_array(v["q"],(4,3),100)
            counts=finite_array(v["counts"],(4,3),MAX_TICK)
            if np.any(counts<0) or np.any(counts!=np.floor(counts)):raise ValueError("Invalid experience counts")
            energy=float(v["energy"]);reward=float(v["reward"])
            if not np.isfinite([energy,reward]).all() or not 0<energy<=100 or abs(reward)>1e12:raise ValueError("Invalid energy/reward")
            visits={};memory={}
            for key,out,lim in (("visits",visits,MAX_CELLS),("food_memory",memory,64)):
                if len(v[key])>lim:raise ValueError("Memory too large")
                for k,x in v[key]:
                    k=integer(k,0,MAX_CELLS-1)
                    if k in out:raise ValueError("Duplicate memory")
                    out[k]=integer(x,1) if key=="visits" else float(x)
                    if key!="visits" and (not np.isfinite(out[k]) or not 0<=out[k]<=12):raise ValueError("Invalid resource memory")
            h.pets.append(dict(id=pid,parent=parent,slot=slot,state=z,energy=energy,age=integer(v["age"],0,480),
                action=v["action"],visits=visits,traits=traits,q=q,counts=counts.astype(np.int64),
                food_memory=memory,reward=reward,shared=integer(v["shared"]),name=v["name"]))
        h.history=[]
        if len(d["history"])>240:raise ValueError("History too long")
        for row in d["history"]:
            if len(row)!=4:raise ValueError("Invalid history")
            h.history.append([integer(row[0],0,w.step),integer(row[1],0,MAX_PETS),integer(row[2],0,MAX_CELLS),integer(row[3])])
        h.lineage=[]
        if len(d["lineage"])>512:raise ValueError("Lineage too long")
        for row in d["lineage"]:
            if len(row)!=3:raise ValueError("Invalid lineage")
            ident=integer(row[0],1,h.next_id-1)
            h.lineage.append([ident,None if row[1] is None else integer(row[1],1,ident-1),integer(row[2],0,w.step)])
        return h

    def tick(self, diffuse=.06, threshold=3.0, births=2):
        # Actual original EigenWorld rules, not a replacement automaton.
        if self.world.step>=MAX_TICK:raise ValueError('Maximum world age reached')
        before=self.world.active.copy()
        self.world = step_world(self.world, t_diffuse=float(np.clip(diffuse, 0, .25)),
                                threshold=float(np.clip(threshold, .5, 20)),
                                max_births=int(np.clip(births, 0, 2)))
        ids = self.world.indices
        if not len(ids):
            self.deaths+=len(self.pets);self.pets=[]
            return
        self.resources[self.world.active & ~before]=4.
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
            old_energy=p["energy"]
            material=int(material_from_states(self.world.S[here:here+1])[0])
            p["energy"] -= .23+.26*p["traits"][2]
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
                # Local observations plus remembered resource estimates and learned material payoffs.
                # No global oracle: only the 12 nearest sites are candidates.
                remembered=np.array([p["food_memory"].get(int(k),4.) for k in ids[near]])
                learned=p["q"][mats[near],0] if self.learning else np.zeros(len(near))
                score=self.resources[ids[near]]*.24+coherence*.7-distance[near]*.04
                if self.learning:score+=.12*remembered+.35*learned
                score+=self.rng.uniform(0,.08+.35*p["traits"][0],len(near))
                target = int(ids[near[int(np.argmax(score))]])
                if target != here:
                    p["slot"] = target
                    p["energy"] -= .08+.2*(1-p["traits"][1])
                    p["action"] = "forage"
            site=int(p["slot"])
            p["visits"][site]=p["visits"].get(site,0)+1
            if self.learning:
                if site not in p["food_memory"] and len(p["food_memory"])>=64:p["food_memory"].pop(next(iter(p["food_memory"])))
                p["food_memory"][site]=.65*p["food_memory"].get(site,float(self.resources[site]))+.35*float(self.resources[site])
            action={"feed":0,"forage":1,"rest":2}[p["action"]]
            # Learn the material/action reward from realized energy change.
            # Credit feeding at the current material, and movement at its destination.
            dest_material=int(material_from_states(self.world.S[site:site+1])[0])
            self.learn(p,dest_material if action==1 else material,action,float(p["energy"]-old_energy))
            p["energy"]=min(100.,p["energy"])
            # The same observation, folding and double-step laws as the environment.
            mixed = .8*p["state"] + .2*self.world.S[p["slot"]]
            p["state"] = law_double_step(_fold(np.array([_obs_single(mixed)])))[0]
            if p["energy"] <= 0 or p["age"] > 480:
                self.deaths += 1
                continue
            if p["energy"] > 76 and p["age"] > 12 and len(self.pets)+len(newborns)<MAX_PETS and self.rng.random()<.04:
                p["energy"] -= 28
                child=self.make_pet(p["slot"],p["state"],28.,p["id"],np.clip(p["traits"]+self.rng.normal(0,.045,4),0,1))
                child["action"]="born";newborns.append(child)
                self.lineage.append([self.next_id,p["id"],int(self.world.step)])
                self.lineage=self.lineage[-512:]
                self.next_id += 1
                self.births += 1
                p["action"]="divide"
            survivors.append(p)
        self.pets = survivors + newborns
        # Local, explicit information exchange: only co-located organisms share a remembered site.
        if self.learning:
            for i,p in enumerate(self.pets):
                for q in self.pets[i+1:]:
                    if p['slot']!=q['slot'] or not p['food_memory'] or self.rng.random()>p['traits'][3]*.08:continue
                    k=max(p['food_memory'],key=p['food_memory'].get)
                    if k not in q['food_memory'] and len(q['food_memory'])>=64:q['food_memory'].pop(next(iter(q['food_memory'])))
                    q['food_memory'][k]=.5*q['food_memory'].get(k,4.)+.5*p['food_memory'][k]
                    p['shared']+=1;q['shared']+=1;self.messages+=1
        self.history.append([int(self.world.step),len(self.pets),int(self.world.N),self.births]);self.history=self.history[-240:]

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
                     visits=len(p["visits"]),name=p["name"],traits=p["traits"].tolist(),atlas=self.profile(p),
                     geometric_atlas=atlas_observe(p["state"].real).tolist(),q=p["q"].tolist(),counts=p["counts"].tolist(),
                     reward=p["reward"],memory=len(p["food_memory"]),shared=p["shared"]) for p in self.pets]
        return dict(tick=int(self.world.step),seed=self.seed,cells=cells,pets=pets,
                    emergence=int(self.world.emergence_count),births=self.births,deaths=self.deaths,
                    materials=np.bincount(mats,minlength=4).tolist(),
                    resource=float(self.resources[ids].sum()),learning=self.learning,messages=self.messages,
                    history=self.history,lineage=self.lineage,atlas_names=[c.name for c in CHANNELS])

    def frame_json(self):
        return json.dumps(self.frame(), allow_nan=False)
