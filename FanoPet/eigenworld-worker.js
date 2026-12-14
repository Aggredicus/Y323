"use strict";
// Explicit opt-in browser runtime; loads only the original allowlisted modules.
const base="https://cdn.jsdelivr.net/pyodide/v0.27.7/full/";
const files=["geometry.py","atlas.py","binding.py","archetypes.py","y323operator.py","resonance.py","cell.py","octree.py","genesis.py","pure_world.py"];
let py=null,ready=false,busy=false;
const send=(type,extra={})=>self.postMessage({type,...extra});
async function start(seed){
 send("status",{message:"Loading Python and NumPy (first visit requires a network connection)…"});
 importScripts(base+"pyodide.js");
 py=await loadPyodide({indexURL:base,stdout:()=>{},stderr:()=>{}});
 await py.loadPackage("numpy");
 send("status",{message:"Loading the original EigenWorld source…"});
 py.FS.mkdirTree("/eigenworld");
 const root=new URL("../EIGENWORLD/EigenWorld-PreInvestigationCode(Unstable)/",self.location.href);
 for(const name of files){const r=await fetch(new URL(name,root));if(!r.ok)throw Error("Cannot load "+name+": "+r.status);py.FS.writeFile("/eigenworld/"+name,await r.text())}
 const adapter=await fetch(new URL("eigenworld_bridge.py",self.location.href));if(!adapter.ok)throw Error("Cannot load adapter");
 py.FS.writeFile("/eigenworld/eigenworld_bridge.py",await adapter.text());
 py.runPython("import sys\nsys.path.insert(0, '/eigenworld')\nfrom eigenworld_bridge import Habitat");
 py.globals.set("habitat_seed",seed);
 py.runPython("habitat = Habitat(habitat_seed)");
 ready=true;
 send("frame",{frame:JSON.parse(py.runPython("habitat.frame_json()"))})
}
self.onmessage=async({data})=>{if(busy)return;busy=true;try{
 if(data.type==="start"&&!ready)await start(Number.isInteger(data.seed)?data.seed>>>0:323);
 else if(ready&&data.type==="step"){py.globals.set("diffuse",Math.max(0,Math.min(.25,Number(data.diffuse)||0)));py.globals.set("threshold",Math.max(.5,Math.min(20,Number(data.threshold)||3)));py.globals.set("births",data.births?2:0);py.runPython("habitat.tick(diffuse, threshold, births)");send("frame",{frame:JSON.parse(py.runPython("habitat.frame_json()"))})}
 else if(ready&&data.type==="pet"){const values=data.state;if(!Array.isArray(values)||values.length!==14||values.some(x=>typeof x!=="number"||!Number.isFinite(x)||Math.abs(x)>1.00001))throw Error("Invalid pet state");py.globals.set("state_json",JSON.stringify(values));const added=py.runPython("habitat.add_pet(json.loads(state_json))".replace("json.loads","__import__('json').loads"));send("frame",{frame:JSON.parse(py.runPython("habitat.frame_json()")),message:added?"Pet state introduced":"Habitat is full"})}
 }catch(e){send("error",{message:String(e.message||e).slice(0,400)})}finally{busy=false}};
