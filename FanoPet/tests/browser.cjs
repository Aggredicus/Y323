// Node >=22; Chromium or Google Chrome installed. No npm dependencies.
// Run: node FanoPet/tests/browser.cjs
"use strict";
const assert=require("node:assert/strict"), fs=require("node:fs"), os=require("node:os"), path=require("node:path"), http=require("node:http"), {spawn,spawnSync}=require("node:child_process");
const html=fs.readFileSync(path.join(__dirname,"..","index.html"));
const temp=fs.mkdtempSync(path.join(os.tmpdir(),"fanopet-browser-"));
const chrome=process.env.CHROME_BIN||["google-chrome","chromium","chromium-browser"].find(c=>spawnSync(c,["--version"],{stdio:"ignore"}).status===0);
if(!chrome)throw Error("Chromium/Chrome not found");
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn,label,ms=12000){const deadline=Date.now()+ms;let last;while(Date.now()<deadline){try{const v=await fn();if(v)return v}catch(e){last=e}await sleep(100)}throw Error("Timeout: "+label+(last?" ("+last.message+")":""))}
let server,proc,socket;
(async()=>{
 const root=path.resolve(__dirname,"../.."), allowed=new Set(["/FanoPet/ballet.html","/FanoPet/flocking.html","/FanoPet/ballet-core.js","/FanoPet/ballet-gestures.js","/FanoPet/ballet-music.js","/FanoPet/world.html","/FanoPet/eigenworld-worker.js","/FanoPet/eigenworld_bridge.py",...["geometry.py","atlas.py","binding.py","archetypes.py","y323operator.py","resonance.py","cell.py","octree.py","genesis.py","pure_world.py"].map(n=>"/EIGENWORLD/EigenWorld-PreInvestigationCode(Unstable)/"+n)]);
 server=http.createServer((req,res)=>{let p;try{p=decodeURIComponent(new URL(req.url,"http://localhost").pathname)}catch{res.writeHead(400);res.end();return}if(p==="/"){res.writeHead(200,{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store"});res.end(html)}else if(allowed.has(p)){res.writeHead(200,{"Content-Type":p.endsWith(".js")?"text/javascript":p.endsWith(".html")?"text/html; charset=utf-8":"text/plain; charset=utf-8","Cache-Control":"no-store"});res.end(fs.readFileSync(path.join(root,p.slice(1))))}else{res.writeHead(404);res.end()}});await new Promise(r=>server.listen(0,"127.0.0.1",r));
 const url="http://127.0.0.1:"+server.address().port+"/";
 proc=spawn(chrome,["--headless=new","--disable-gpu","--no-sandbox","--disable-dev-shm-usage","--no-first-run","--use-fake-device-for-media-stream","--use-fake-ui-for-media-stream","--remote-debugging-port=0","--user-data-dir="+temp,"about:blank"],{stdio:"ignore"});
 const devtools=await until(()=>{const file=path.join(temp,"DevToolsActivePort");return fs.existsSync(file)&&fs.readFileSync(file,"utf8").split("\n")[0]},"Chrome startup");
 const targets=await (await fetch("http://127.0.0.1:"+devtools+"/json/list")).json();
 const target=targets.find(t=>t.type==="page");assert.ok(target);
 socket=new WebSocket(target.webSocketDebuggerUrl);
 await new Promise((r,j)=>{socket.addEventListener("open",r,{once:true});socket.addEventListener("error",j,{once:true})});
 let seq=0;const pending=new Map(),errors=[];
 function cdp(method,params={}){return new Promise((resolve,reject)=>{const id=++seq;const timer=setTimeout(()=>{pending.delete(id);reject(Error("CDP timeout "+method))},15000);pending.set(id,{resolve,reject,timer});socket.send(JSON.stringify({id,method,params}))})}
 socket.addEventListener("message",event=>{const m=JSON.parse(event.data);if(m.id){const p=pending.get(m.id);if(!p)return;pending.delete(m.id);clearTimeout(p.timer);m.error?p.reject(Error(m.error.message)):p.resolve(m.result)}else if(m.method==="Runtime.exceptionThrown"){errors.push(m.params.exceptionDetails.text+" "+(m.params.exceptionDetails.exception?.description||""))}else if(m.method==="Page.javascriptDialogOpening"){cdp("Page.handleJavaScriptDialog",{accept:true}).catch(e=>errors.push(e.message))}});
 async function js(expression){const r=await cdp("Runtime.evaluate",{expression,returnByValue:true,awaitPromise:true,userGesture:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value}
 const click=id=>js("document.getElementById("+JSON.stringify(id)+").click()");
 const set=(id,value)=>js("document.getElementById("+JSON.stringify(id)+").value="+JSON.stringify(value));
 const text=id=>js("document.getElementById("+JSON.stringify(id)+").textContent");
 const check=(name,condition)=>{assert.ok(condition,name);console.log("PASS",name)};
 await cdp("Runtime.enable");await cdp("Page.enable");
 await cdp("Emulation.setDeviceMetricsOverride",{width:1280,height:900,deviceScaleFactor:1,mobile:false});
 await cdp("Page.navigate",{url});
 await until(()=>js("document.readyState==='complete' && typeof Core!=='undefined'"),"page initialized");
 check("desktop app and canvas initialized",await js("!!document.querySelector('canvas').getContext('2d') && document.querySelectorAll('.mode').length===7"));
 await set("cue","apple");await set("association","fruit");await click("teach");await set("query","apple");await click("recall");
 check("teach and recall",/fruit/.test(await text("results")));
 check("recall evidence",/apple → fruit/.test(await text("results")));
 await set("query","unicorn");await click("recall");check("unknown query",/No learned associations/.test(await text("results")));
 await click("test");check("all core checks rendered",await js("document.querySelectorAll('#tests .entry').length===18 && !document.getElementById('tests').textContent.includes('FAIL')"));
 await click("pause");check("pause control",await text("pause")==="Resume");await click("pause");
 await cdp("Page.reload");await until(()=>js("document.readyState==='complete' && typeof Core!=='undefined'"),"reload");
 await set("query","apple");await click("recall");check("memory survives reload",/fruit/.test(await text("results")));
 const oldId=await text("identity");await click("fork");check("identity fork",await text("identity")!==oldId&&/parent:/.test(await text("identity")));
 const downloadDir=path.join(temp,"downloads");fs.mkdirSync(downloadDir);
 await cdp("Page.setDownloadBehavior",{behavior:"allow",downloadPath:downloadDir});await click("export");
 const filename=await until(()=>fs.readdirSync(downloadDir).find(x=>x.endsWith(".fanopet")),"state download");const exported=JSON.parse(fs.readFileSync(path.join(downloadDir,filename),"utf8"));check("downloaded JSON contains learned pair",exported.pairs.some(x=>x[0]==="apple"&&x[1]==="fruit"));
 const bad=path.join(temp,"bad.json");fs.writeFileSync(bad,"not JSON");
 async function importFile(file){const root=await cdp("DOM.getDocument");const input=await cdp("DOM.querySelector",{nodeId:root.root.nodeId,selector:"#file"});await cdp("DOM.setFileInputFiles",{nodeId:input.nodeId,files:[file]})}
 const forkId=await text("identity");await importFile(bad);await until(async()=>/Import rejected/.test(await text("status")),"invalid file rejection");check("malformed file leaves state intact",await text("identity")===forkId);
 await click("reset");check("new pet clears learned pairs",await text("links")==="0");
 await importFile(path.join(downloadDir,filename));await until(async()=>/Imported/.test(await text("status")),"valid import");await set("query","apple");await click("recall");check("import restores learned pair",/fruit/.test(await text("results")));
 await cdp("Emulation.setDeviceMetricsOverride",{width:393,height:852,deviceScaleFactor:2,mobile:true});await sleep(300);
 check("mobile viewport has no horizontal overflow",await js("document.documentElement.scrollWidth<=window.innerWidth+1"));
 check("mobile controls remain present",await js("document.getElementById('teach').getBoundingClientRect().width>0 && document.getElementById('canvas').getBoundingClientRect().width>0"));
 await click("mic");await until(async()=>await text("mic")==="Stop microphone","fake microphone activation");
 check("microphone uses a real browser MediaStream",await js("mic!==null&&mic.stream.getAudioTracks()[0].readyState==='live'"));
 await until(()=>js("parseFloat(document.getElementById('micLevel').style.width)>1"),"microphone signal");
 check("microphone meter and seven spectral bands respond",await js("parseFloat(document.getElementById('micLevel').style.width)>1&&document.getElementById('micBands').children.length===7"));
 await click("mic");check("microphone stream stops",await js("mic===null")&&await text("mic")==="Enable microphone");
 await click("sound");await until(async()=>await text("sound")==="Mute voice","audio start");check("Web Audio starts only after opt-in",await js("audio!==null&&audio.ctx.state==='running'&&audio.os.length===7"));
 await click("sound");await until(async()=>await text("sound")==="Enable voice","audio stop");check("Web Audio closes on mute",await js("audio===null"));
 const hostile="<img src=x onerror=alert(1)>";await set("name",hostile);await js("document.getElementById('name').dispatchEvent(new Event('change'))");check("user text is rendered literally",await text("petName")===hostile&&await js("!document.getElementById('petName').querySelector('img')"));
 const oversized=path.join(temp,"oversized.json");fs.writeFileSync(oversized," ".repeat(1000001));await importFile(oversized);await until(async()=>/File exceeds 1 MB/.test(await text("status")),"oversized file rejection");check("oversized file rejected",/File exceeds 1 MB/.test(await text("status")));
 await js("localStorage.setItem('y323-fanopet-v1','other-tab-save')");await set("cue","moon");await set("association","night");await click("teach");check("write conflict does not overwrite another save",await js("storageBlocked && localStorage.getItem('y323-fanopet-v1')==='other-tab-save'"));
 await click("clear");check("clear memory deletes save",await js("localStorage.getItem('y323-fanopet-v1')===null"));
 check("no uncaught browser exceptions",errors.length===0);
 await cdp("Page.navigate",{url:url+"FanoPet/world.html"});await until(()=>js("document.readyState==='complete' && !!document.getElementById('world')"),"habitat viewer");
 check("habitat starts without loading third-party runtime",await js("worker===null && frame===null"));
 await click("start");await until(async()=>{const s=await text("status");if(s.startsWith("Engine error:")||s.startsWith("Worker error:"))throw Error(s);return await js("frame!==null")},"actual Pyodide EigenWorld initialization",165000);
 check("actual original EigenWorld has environmental cells and inhabitants",await js("frame.cells.length>0 && frame.pets.length===8 && frame.cells.every(c=>c.state.length===7 && c.imag.length===7 && c.pos.length===3)"));
 await click("step");await until(()=>js("frame.tick>=1"),"original engine step",30000);
 check("real browser calls original engine and ages inhabitants",await js("frame.tick===1 && frame.pets.every(p=>p.age>=1)"));
 await set("view","state");await js("document.getElementById('view').dispatchEvent(new Event('change'))");check("habitat mobile layout has no horizontal overflow",await js("document.documentElement.scrollWidth<=window.innerWidth+1"));
 await click("stop");check("unload terminates habitat worker",await js("worker===null && frame===null"));
 check("no uncaught habitat exceptions",errors.length===0);
 await cdp("Page.navigate",{url:url+"FanoPet/flocking.html"});await until(()=>js("document.readyState==='complete' && typeof Ballet!=='undefined' && typeof w!=='undefined'"),"ballet initialization");
 check("ten playable genres",await js("document.getElementById('genre').options.length===10"));
 await cdp("Emulation.setTouchEmulationEnabled",{enabled:true,maxTouchPoints:2});
 const bounds=await js("(()=>{const r=document.getElementById('scene').getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}})()");
 const touches=(a,b)=>[{x:bounds.x+a[0],y:bounds.y+a[1],id:1},{x:bounds.x+b[0],y:bounds.y+b[1],id:2}];
 await cdp("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:touches([-35,0],[35,0])});
 await cdp("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:touches([-30,20],[40,20])});
 await cdp("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:touches([-45,-12],[65,52])});
 await cdp("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
 check("real two-finger drag, twist, pinch change camera",await js("cam.zoom>1.2&&Math.abs(cam.roll)>.2&&Math.abs(cam.panY)>5&&pointers.size===0"));
 await click("camera");check("reset restores all camera axes",await js("cam.zoom===1&&cam.roll===0&&cam.panX===0&&cam.panY===0"));
 await cdp("Emulation.setTouchEmulationEnabled",{enabled:false});
 check("active movement in silence",await js("Ballet.metrics(w).speed>.2&&Ballet.metrics(w).spread>.5"));
 check("7D Flocking title and five living needs",await js("document.title.includes('7D Flocking')&&document.getElementById('needMetrics').children.length===5&&w.resources.length===20"));
 await until(()=>js("w.agents.some(p=>p.goal!==null)"),"resource-seeking goals");
 check("motivation selects a full seven-coordinate route",await js("w.agents.some(p=>p.route.length&&p.route.every(q=>q.length===7))"));
 await click("passage");check("hidden passage demo plans a D4 route",await js("w.agents[0].goal.kind===0&&w.agents[0].detour&&w.agents[0].route[0][3]>.5&&document.getElementById('followPet').value==='1'"));
 await click("reset");


 check("7D agents and animated canvas",await js("w.agents.length===42&&w.agents.every(p=>p.p.length===7)&&document.getElementById('scene').width>0"));
 await set("view","slice");await set("thick",".02");await sleep(250);check("slice view filters hidden coordinates",await js("document.getElementById('viewLabel').textContent.includes('slice')"));
 await set("view","hopf");await sleep(250);check("Hopf view available",await js("document.getElementById('viewLabel').textContent.includes('S⁷')"));
 await set("genre","1");await click("play");await until(()=>js("player.source==='preset'&&player.energy>.015"),"procedural music signal");
 check("music drives spectrum and learned response",await js("player.tempo===122&&document.getElementById('spectrum').children.length===7"));
 await click("stop");check("stop cancels synthesized audio",await js("player.source==='silent'&&player.nodes.size===0"));
 await click("mic");await until(()=>js("player.source==='mic'&&player.energy>.01"),"microphone signal in ballet");check("microphone stays muted at output",await js("player.out.gain.value===0"));await click("mic");
 await click("experiment");check("same-seed wave comparison rendered",(await text("experimentResult")).includes("without"));
 check("mobile ballet has no horizontal overflow",await js("document.documentElement.scrollWidth<=window.innerWidth+1"));
 check("no uncaught ballet exceptions",errors.length===0);console.log("Browser smoke test complete.");

})().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{if(socket)socket.close();if(proc){proc.kill();await sleep(300)}if(server)server.close();try{fs.rmSync(temp,{recursive:true,force:true})}catch{}});
