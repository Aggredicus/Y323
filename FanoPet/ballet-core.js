"use strict";
const Ballet = (function BalletCore(){
 const D=7,clamp=(x,l,h)=>Math.max(l,Math.min(h,x)),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),norm=a=>Math.hypot(...a),unit=a=>{const n=norm(a);return a.map(x=>n>1e-9?x/n:0)},dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
 function rng(seed){let s=seed>>>0;return()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296}}
 const NEEDS=["Water","Energy","Air","Shelter","Social"];
 const PERIOD=2.7,HALF=PERIOD/2,TAU=2*Math.PI,mod=(x,n)=>((x%n)+n)%n;
 const wrap=x=>mod(x+HALF,PERIOD)-HALF;
 function delta(a,b,topology="bounded"){return b.map((x,i)=>topology==="torus"?wrap(x-a[i]):x-a[i])}
 function distance(a,b,topology="bounded"){return topology==="torus"?norm(delta(a,b,topology)):dist(a,b)}
 function imageNear(p,center,topology="bounded"){return topology==="torus"?delta(center,p,topology).map((v,i)=>center[i]+v):p}
 function setTopology(w,topology){if(!["bounded","torus"].includes(topology))throw Error("Invalid topology");if(w.topology===topology)return w;w.topology=topology;
 for(const p of w.agents){if(topology==="torus")p.p=p.p.map(wrap);p.goal=null;p.route=[];p.planAt=0;p.goalUntil=0;p.trail=[];p.navContext=null;p.gradient=Array(D).fill(0);p.navCost=0;p.windings=Array(D).fill(0)}
 if(topology==="torus")for(const s of w.resources)s.p=s.p.map(wrap);return w}
 // Arithmetic cycles seed integer Fourier wave vectors, not electromagnetic effects.
 function modularConfig(o={}){
 const modulus=clamp(Math.round(Number(o.modulus)||9),2,24),operation=o.operation==="multiply"?"multiply":"add",step=clamp(Math.round(Number(o.step)||2),1,24),winding=clamp(Math.round(Number(o.winding)||4),1,8),strength=clamp(Number(o.fieldStrength)||0,0,1);
 const next=x=>mod(operation==="multiply"?x*step:x+step,modulus);
 const sequence=[1%modulus];for(let i=1;i<7;i++)sequence.push(next(sequence[i-1]));
 const modes=Array.from({length:3},(_,r)=>({k:Array.from({length:D},(_,j)=>{const v=mod(sequence[(j+r)%7]+r*winding,modulus);return (v%3-1)*(j===r?winding:1)}),phase:TAU*sequence[r]/modulus}));
 for(let r=0;r<modes.length;r++)if(!norm(modes[r].k))modes[r].k[r]=1;
 return {modulus,operation,step,winding,strength,sequence,modes}
 }
 function modularCell(i,j,c){return mod(i+c.winding*j,c.modulus)}
 function modularField(p,c){const gradient=Array(D).fill(0);let value=0;if(!c||!c.strength)return {value,gradient};for(const mode of c.modes){const k=mode.k,phase=TAU/PERIOD*dot(k,p)+mode.phase,a=c.strength/c.modes.length;value+=a*Math.cos(phase);for(let j=0;j<D;j++)gradient[j]-=a*TAU/PERIOD*k[j]*Math.sin(phase)}return {value,gradient}}
 // The navigation genes are explicit derived phenotypes of existing inherited genes:
 // agility -> descent gain, thrift -> adaptation rate, sociability -> exploration.
 function navigationTraits(a){return {gain:.65+.7*a.genes[2],adapt:.2+.8*a.genes[5],explore:.12+.38*a.genes[6]}}
 function navigationContext(a,waypoint,agents,sites,topology,config){
 const sources=[],need=a.needs;for(let k=0;k<5;k++){let best=null,d=Infinity;for(const s of sites){if(s.kind!==k||s.stock<.025)continue;const q=distance(a.p,s.p,topology);if(q<d){d=q;best=s}}if(k===4)for(const s of agents){if(s.id===a.id)continue;const q=distance(a.p,s.p,topology);if(q<d){d=q;best=s}}if(best)sources.push({p:best.p.slice(),weight:-.22*(1-need[k])**2})}
 for(const s of agents)if(s.goal?.type==="hunt"&&s.goal.peer===a.id&&distance(a.p,s.p,topology)<1.5)sources.push({p:s.p.slice(),weight:.65});
 if(topology==="bounded")sources.push({p:Array(D).fill(0),weight:.26});
 return {topology,waypoint:waypoint?waypoint.slice():null,sources,config}
 }
 // Smooth squared chord distance on T^7 has no discontinuity at the cut
 // locus. Routing separately uses the true shortest flat-torus distance.
 function potentialDistance(a,b,topology){
 const d=delta(a,b,topology);if(topology!=="torus")return {r2:dot(d,d),halfGradient:d};
 const L=PERIOD/TAU,theta=d.map(v=>v/L);
 return {r2:theta.reduce((s,v)=>s+4*L*L*Math.sin(v/2)**2,0),halfGradient:theta.map(v=>L*Math.sin(v))}
 }
 function potential(p,ctx){
 const gradient=Array(D).fill(0);let value=0;
 if(ctx.waypoint){const d=potentialDistance(ctx.waypoint,p,ctx.topology);value+=.5*d.r2;for(let k=0;k<D;k++)gradient[k]+=d.halfGradient[k]}
 for(const s of ctx.sources){const d=potentialDistance(s.p,p,ctx.topology),u=s.weight*Math.exp(-d.r2/.5);value+=u;for(let k=0;k<D;k++)gradient[k]-=4*u*d.halfGradient[k]}
 const m=modularField(p,ctx.config);value+=m.value;for(let k=0;k<D;k++)gradient[k]+=m.gradient[k];return {value,gradient}
 }
 const RADIUS=.38,SAFE=.56;
 // Pairs of stations have identical D1-D3 coordinates, but distinct hidden layers.
 function resources(){return Array.from({length:20},(_,i)=>{const kind=i%5,cluster=Math.floor(i/5),a=kind*Math.PI*2/5+(cluster%2)*.27;const p=[.72*Math.cos(a),.62*Math.sin(a),.30*Math.sin(kind*1.7),0,0,0,0];p[3+cluster]=cluster%2===0?.68:-.68;p[3+(cluster+1)%4]=.18*Math.cos(kind*1.7);return {id:i,kind,p,stock:3,capacity:3,received:0}})}
 function clearance(a,b){const d=b.map((x,i)=>x-a[i]),t=clamp(-dot(a,d)/Math.max(1e-12,dot(d,d)),0,1);return norm(a.map((x,i)=>x+t*d[i]))}
 function planRoute(a,b,topology="bounded"){
   if(topology==="torus")return {waypoints:[b.map(wrap)],length:distance(a,b,topology),detour:false};
   const direct=dist(a,b);if(clearance(a,b)>=SAFE||norm(a)<SAFE||norm(b)<SAFE||direct<1e-8)return {waypoints:[b.slice()],length:direct,detour:false};
   const direction=unit(b.map((x,i)=>x-a[i])),t=clamp(-dot(a,direction),0,direct),mid=a.map((x,i)=>x+t*direction[i]);let best=null;
   for(const k of [3,4,5,6,0,1,2])for(const sign of [1,-1])for(const offset of [.78,1.03,1.22]){
    const e=Array.from({length:D},(_,j)=>j===k?sign:0),orth=unit(e.map((x,i)=>x-dot(e,direction)*direction[i]));if(norm(orth)<.5)continue;
    const q=mid.map((x,i)=>x+offset*orth[i]);if(q.some(x=>Math.abs(x)>1.24)||clearance(a,q)<SAFE||clearance(q,b)<SAFE)continue;
    const length=dist(a,q)+dist(q,b);if(!best||length<best.length-1e-9)best={waypoints:[q,b.slice()],length,detour:true};
   }return best||{waypoints:[b.slice()],length:direct,detour:false};
 }
 function chooseGoal(a,agents,sites,metric=dist){const dist=metric;
   let best=null;
   for(let k=0;k<5;k++){const deficit=(1-a.needs[k])*(k===4&&a.genes?(.8+.4*a.genes[6]):1);if(deficit<.22)continue;
    if(k===4){for(const peer of agents){if(peer.id===a.id)continue;const d=dist(a.p,peer.p);if(d>.85)continue;const score=deficit*deficit*(.8+.2*(1-peer.needs[4]))/(.65+d*.65);if(!best||score>best.score)best={kind:k,peer:peer.id,site:null,score}}}
    for(const site of sites){if(site.kind!==k||site.stock<.07)continue;const d=dist(a.p,site.p),score=deficit*deficit*(.65+.35*Math.min(1,site.stock))/(.65+d*.45);if(!best||score>best.score)best={kind:k,site:site.id,peer:null,score}}
   }return best;
 }
 const GENES=["Size","Rhythm","Agility","Hunting","Cultivation","Thrift","Sociability"],MAX_POP=72,MAX_SITES=64;
 function size(a){return .65+1.1*a.genes[0]}
 function inherit(a,b,random){return a.map((x,i)=>clamp((random()<.5?x:b[i])+(random()-.5)*.16,0,1))}
 function signal(a){return size(a)*(.25+.75*a.display)*(.4+.6*a.health)}
 function eligible(a){return a.age>=12&&a.cooldown<=0&&a.health>.65&&a.needs[0]>.42&&a.needs[1]>.56&&a.needs[2]>.35}
 function unrelated(a,b){return !a.parents.includes(b.id)&&!b.parents.includes(a.id)&&!a.parents.some(id=>b.parents.includes(id))}
 function mateScore(a,b,metric=dist){return signal(b)*(.7+.3*b.genes[1])/(.45+metric(a.p,b.p))}
 function preferredMate(a,agents,metric=dist){const dist=metric;if(!eligible(a))return null;let best=null,score=-1;for(const b of agents){if(b.id===a.id||!eligible(b)||!unrelated(a,b)||dist(a.p,b.p)>1.5)continue;const q=mateScore(a,b,metric);if(q>score){best=b;score=q}}return best}
 function event(w,type,text){w.events.push({time:Math.round(w.time*10)/10,type,text});if(w.events.length>50)w.events.shift()}
 function addSite(w,kind,p,stock,source){
 if(w.resources.length>=MAX_SITES){let i=w.resources.findIndex(s=>s.source==="corpse"&&s.stock<.12);if(i<0&&source==="corpse")i=w.resources.findIndex(s=>s.source==="corpse");if(i>=0)w.resources.splice(i,1);else return null}
 const site={id:w.nextSite++,kind,p:p.slice(),stock,capacity:Math.max(stock,source==="farm"?1.8:stock),received:0,source,age:0};w.resources.push(site);return site}
 function learnAction(p,k,reward){p.policy[k]=clamp(p.policy[k]+.22*(reward-p.policy[k]),0,1)}
 function specialGoal(a,agents,sites,opts,metric=dist){const dist=metric;
 if(!opts.evolution)return null;
 if(opts.hunting!==false&&a.needs[1]<.61&&a.genes[3]>.48&&a.health>.45){let target=null,best=0;
 for(const b of agents){if(b.id===a.id||b.health<=0||dist(a.p,b.p)>1.3||!unrelated(a,b))continue;const ratio=size(b)/size(a),near=agents.filter(c=>c.id!==b.id&&c.genes[3]>.48&&c.needs[1]<.65&&dist(c.p,b.p)<.9).length;
 const q=(1-a.needs[1])*a.genes[3]*(1+.27*near)*ratio*(.65+.7*a.policy[0])/(.4+dist(a.p,b.p));if((ratio<1.15||near>=2)&&q>best){target=b;best=q}}
 if(target&&best>.47)return {type:"hunt",kind:1,peer:target.id,site:null,score:best}}
 if(opts.farming!==false&&a.needs[1]>.57&&a.needs[0]>.5&&a.genes[4]>.55&&a.cooldown<=0){
 const farm=sites.find(s=>s.source==="farm"&&dist(a.p,s.p)<.7&&s.stock<s.capacity*.8);
 if(farm&&a.policy[1]>.25)return {type:"cultivate",kind:1,site:farm.id,peer:null,score:1};
 if(!farm&&a.genes[4]>.65&&a.needs[1]>.74&&a.needs[0]>.65&&sites.filter(s=>s.source==="farm").length<16)return {type:"plant",kind:1,site:null,peer:null,score:1}}
 const mate=opts.breeding!==false?preferredMate(a,agents,metric):null;
 return mate?{type:"court",kind:4,peer:mate.id,site:null,score:mateScore(a,mate,metric)}:null
 }
 function ecology(w,dt,opts){
 if(!opts.evolution)return;const dist=(a,b)=>distance(a,b,w.topology);w.ecoClock+=dt;if(w.ecoClock<.5)return;const elapsed=w.ecoClock;w.ecoClock=0;
 const agents=w.agents,byId=new Map(agents.map(p=>[p.id,p]));
 for(const p of agents){p.age+=elapsed;p.cooldown=Math.max(0,p.cooldown-elapsed);const lack=Math.max(0,.18-Math.min(p.needs[0],p.needs[1],p.needs[2]));p.health=clamp(p.health+elapsed*(lack>0?-lack*.18:.022),0,1);if(p.age>150+90*p.genes[5])p.health=Math.max(0,p.health-elapsed*.055)}
 const attacks=new Map();if(opts.hunting!==false)for(const p of agents){if(p.health<=0||p.goal?.type!=="hunt")continue;const prey=byId.get(p.goal.peer);if(!prey||prey.health<=0||dist(p.p,prey.p)>.43)continue;const pack=attacks.get(prey.id)||[];pack.push(p);attacks.set(prey.id,pack)}
 // Damage is accumulated by target, so cooperating small hunters can overcome a large one.
 const damage=new Map();for(const [id,pack] of attacks){const prey=byId.get(id),strength=pack.reduce((sum,p)=>sum+size(p)*(.4+.6*p.genes[3]),0)*(1+.14*Math.min(4,pack.length-1)),defense=size(prey)*(.65+.35*prey.genes[2]);if(strength<defense*.85)continue;damage.set(id,elapsed*.48*strength/(defense+.2));for(const p of pack)p.needs[1]=Math.max(0,p.needs[1]-.012*elapsed)}
 for(const [id,d] of damage){const prey=byId.get(id);prey.health=Math.max(0,prey.health-d);if(prey.health===0){w.hunts++;const pack=attacks.get(id);for(const p of pack){p.kills++;p.goal=null;learnAction(p,0,1)}event(w,"hunt","Pack of "+pack.length+" hunted #"+id)}}
 for(const p of agents){if(p.health<=0)continue;
 if(opts.farming!==false&&p.goal?.type==="plant"&&p.needs[0]>.65&&p.needs[1]>.7&&p.cooldown===0&&w.resources.filter(s=>s.source==="farm").length<16){const site=addSite(w,1,p.p,.22,"farm");if(site){p.needs[0]-=.13;p.needs[1]-=.22;p.cooldown=7;w.farms++;learnAction(p,1,.7);event(w,"farm","#"+p.id+" planted an energy garden")}p.goal=null;p.route=[]}
 if(opts.farming!==false&&p.goal?.type==="cultivate"){const site=w.resources.find(s=>s.id===p.goal.site);if(site&&dist(p.p,site.p)<.43&&p.needs[0]>.35&&p.needs[1]>.35){const input=Math.min(.035*elapsed,p.needs[0]-.35,p.needs[1]-.35);p.needs[0]-=input;p.needs[1]-=input;site.stock=Math.min(site.capacity,site.stock+input*(3+3*p.genes[4]));learnAction(p,1,.8)}}
 }
 const newborns=[],paired=new Set(),candidates=new Map();
 if(opts.breeding!==false)for(const p of agents){if(p.goal?.type!=="court")continue;const mate=byId.get(p.goal.peer);if(!mate||!eligible(p)||!eligible(mate)||!unrelated(p,mate)||dist(p.p,mate.p)>.55)continue;const list=candidates.get(mate.id)||[];list.push(p.id);candidates.set(mate.id,list)}
 for(const list of candidates.values())if(list.length>1)w.competition++;
 for(const p of agents){if(opts.breeding===false||paired.has(p.id)||p.goal?.type!=="court"||agents.length+newborns.length>=MAX_POP||!eligible(p))continue;const q=byId.get(p.goal.peer);if(!q||paired.has(q.id)||!eligible(q)||q.goal?.type!=="court"||q.goal.peer!==p.id||!unrelated(p,q)||dist(p.p,q.p)>.48)continue;
 if((candidates.get(p.id)||[]).some(id=>mateScore(p,byId.get(id),dist)>mateScore(p,q,dist)+1e-9)||(candidates.get(q.id)||[]).some(id=>mateScore(q,byId.get(id),dist)>mateScore(q,p,dist)+1e-9))continue;
 const child=makeAgent(w.random,w.nextId++);child.genes=inherit(p.genes,q.genes,w.random);child.parents=[p.id,q.id];child.generation=1+Math.max(p.generation,q.generation);child.p=p.p.map((x,k)=>{const v=x+delta(p.p,q.p,w.topology)[k]/2+(w.random()-.5)*.08;return w.topology==="torus"?wrap(v):clamp(v,-1.35,1.35)});child.needs=[.75,.65,.85,.7,.8];child.age=0;child.cooldown=12;newborns.push(child);paired.add(p.id);paired.add(q.id);
 for(const parent of [p,q]){parent.needs[1]=Math.max(0,parent.needs[1]-.26);parent.cooldown=18;parent.offspring++;parent.goal=null;learnAction(parent,2,1)}
 w.births++;w.lineage.push({id:child.id,parents:child.parents,generation:child.generation});if(w.lineage.length>512)w.lineage.shift();event(w,"birth","#"+child.id+" born to #"+p.id+" and #"+q.id)}
 const alive=[];for(const p of agents){if(p.health>0){alive.push(p);continue}w.deaths++;const corpse=addSite(w,1,p.p,size(p)*1.4,"corpse");event(w,"death","#"+p.id+(corpse?" returned energy to the ecosystem":" died; resource limit reached"))}
 w.agents=alive.concat(newborns);w.resources=w.resources.filter(s=>s.source!=="corpse"||s.stock>.01)
 }
 function makeAgent(random,id){const group=(id-1)%3,angle=random()*Math.PI*2;return {id,p:Array.from({length:D},(_,k)=>.72*(random()*2-1)+(k===group?.32:0)),v:unit(Array.from({length:D},()=>random()-.5)).map(x=>x*.42),phase:angle,wander:random()*6.283185307,rate:.85+random()*.3,group,affinity:[.22,.22,.22,.22,.22,.22,.22],visits:Array(7).fill(0),dance:0,trail:[],reward:0,efficiency:0,work:0,travel:0,needs:Array.from({length:5},()=>.32+.55*random()),goal:null,route:[],planAt:0,goalUntil:0,detour:false,detours:0,served:Array(5).fill(0),contacts:0,activity:"Explore",genes:Array.from({length:7},()=>.15+.7*random()),age:0,generation:0,parents:[],health:1,cooldown:0,display:.18,offspring:0,kills:0,harvest:0,policy:[.5,.5,.5],navLearn:.5,gradient:Array(D).fill(0),navCost:0,navContext:null,windings:Array(D).fill(0)}}
 function create(n=36,seed=323){const random=rng(seed),agents=Array.from({length:n},(_,i)=>makeAgent(random,i+1));agents.forEach(p=>p.age=12+random()*18);return {time:0,topology:"bounded",random,agents,anchors:[],resources:resources(),nextId:n+1,nextSite:20,births:0,deaths:0,hunts:0,farms:0,harvest:0,competition:0,lineage:[],events:[],ecoClock:0}}
 function qmul(a,b){return [a[0]*b[0]-a[1]*b[1]-a[2]*b[2]-a[3]*b[3],a[0]*b[1]+a[1]*b[0]+a[2]*b[3]-a[3]*b[2],a[0]*b[2]-a[1]*b[3]+a[2]*b[0]+a[3]*b[1],a[0]*b[3]+a[1]*b[2]-a[2]*b[1]+a[3]*b[0]]}
 const conj=a=>[a[0],-a[1],-a[2],-a[3]];
 function lift(p){return unit([...p,1])}
 function hopf(z){const a=z.slice(0,4),b=z.slice(4,8);return [...qmul(a,conj(b)).map(x=>2*x),dot(a,a)-dot(b,b)]}
 function fiber(z,t,axis=[1,0,0]){const q=[Math.cos(t),...unit(axis).map(x=>x*Math.sin(t))];return [...qmul(z.slice(0,4),q),...qmul(z.slice(4,8),q)]}
 function rotate(p,angle){const v=p.slice();for(const [a,b,k] of [[0,3,1],[1,4,.73],[2,5,.57],[0,6,.41]]){const c=Math.cos(angle*k),s=Math.sin(angle*k),x=v[a],y=v[b];v[a]=c*x-s*y;v[b]=s*x+c*y}return v}
 function section(p,axes,hidden,thickness,angle=0){const v=rotate(p,angle);let d=0;for(let k=0;k<D;k++)if(!axes.includes(k))d+=(v[k]-hidden[k])**2;return {xyz:axes.map(k=>v[k]),distance:Math.sqrt(d),inside:Math.sqrt(d)<=thickness}}
 // Seven traveling plane waves. A band drives a different normalized 7D direction.
 const directions=Array.from({length:7},(_,i)=>unit(Array.from({length:7},(_,j)=>i===j?1:.35*Math.cos((i+1)*(j+1)*1.7))));
 function field(p,audio,topology="bounded"){const flow=Array(7).fill(0);let height=0;for(let i=0;i<7;i++){const d=directions[i],k=2.3+i*.37,amplitude=audio.energy*audio.bands[i]/Math.sqrt(7),phase=(topology==="torus"?TAU/PERIOD*(p[i]+p[(i+1)%D]):k*dot(p,d))-audio.phase*(1+i*.5);const x=amplitude*Math.sin(phase);height+=x;for(let j=0;j<7;j++)flow[j]+=d[j]*x}return {flow,height}}
 function displace(p,audio,strength=1,topology="bounded"){const flow=field(p,audio,topology).flow;return p.map((x,i)=>{const v=x+.32*strength*flow[i];return topology==="torus"?wrap(v):v})}
 // Self-propelled agents: local steering turns a persistent heading rather than
 // damping all velocity to zero. Soft boundaries and personal space prevent collapse.
 function advance(w,dt,audio,opts){
 const topology=w.topology,periodic=topology==="torus",dist=(a,b)=>distance(a,b,topology),config=modularConfig(opts),gradientEnabled=opts.gradient===true;
 const agents=w.agents,band=audio.bands.indexOf(Math.max(...audio.bands)),rhythm=clamp(audio.regularity,0,1),energy=clamp(audio.energy,0,1),radius=opts.radius||1.2;
 const cruise=clamp(opts.cruise??.55,.12,1.25),explore=clamp(opts.explore??1,0,3),anchors=w.anchors.map(p=>displace(p,audio,opts.waves??1,topology));
 const sites=w.resources,motivated=opts.motivation===true,evolution=opts.evolution===true;for(const site of sites){site.age=(site.age||0)+dt;if(site.source==="corpse")site.stock=Math.max(0,site.stock-dt*.009);else site.stock=Math.min(site.capacity,site.stock+dt*(site.source==="farm"?.035:.32))}
 const next=agents.map(a=>{let count=0,socialNear=0,al=Array(D).fill(0),co=al.slice(),sep=al.slice(),escape=al.slice(),threat=0,phase=0,localOrder=0;const speed=Math.max(.0001,norm(a.v)),heading=unit(a.v);
 for(const b of agents){if(a===b)continue;const d=dist(a.p,b.p);if(d<.56)socialNear++;if(evolution&&opts.hunting!==false&&b.goal?.type==="hunt"&&b.goal.peer===a.id&&d<1.05){threat+=1-d/1.05;for(let k=0;k<D;k++)escape[k]+=(-delta(a.p,b.p,topology)[k])*(1-d/1.05)/Math.max(.05,d)}if(d>radius)continue;const bh=unit(b.v);count++;phase+=Math.sin(b.phase-a.phase);localOrder+=dot(heading,bh);
 const offset=delta(a.p,b.p,topology),away=d>1e-8?offset.map(x=>-x/d):Array.from({length:D},(_,k)=>k===(a.id+b.id)%D?(a.id<b.id?-1:1):0);
 for(let k=0;k<D;k++){al[k]+=bh[k];if(d>.66)co[k]+=offset[k]*(d-.66)/Math.max(d,.001);if(d<.72)sep[k]+=away[k]*(.72-d)/.72}}
 const ambient=field(a.p,audio,topology).flow.map(x=>x*(opts.waves??1)*1.8),affinity=a.affinity.slice(),visits=a.visits.slice(),dance=energy*rhythm*(opts.learn?(.12+.88*affinity[band]):.34)*(evolution?(.55+.65*a.genes[1]):1);
 const ph=a.phase+dt*(audio.tempo/60*Math.PI*2*a.rate+opts.align*.8*phase/Math.max(1,count)+dance*2.4*Math.sin(audio.phase-a.phase));
 // Smooth individual exploration, a rotating seven-dimensional heading field.
 // No central target or shared prescribed choreography.
 const wander=(a.wander??a.id)+dt*(.58+.08*a.group),personal=unit(Array.from({length:D},(_,k)=>Math.sin(wander*(.66+.13*k)+a.id*1.618+k*2.4)+.38*Math.cos(wander*.43+k*a.id*.31)));
 const turn=Array(D).fill(0);for(const [i,j,weight] of [[0,3,1],[1,4,.83],[2,5,.67],[6,0,.72],[5,1,.45]]){turn[i]-=heading[j]*weight;turn[j]+=heading[i]*weight}
 let target=null,best=Infinity;for(const p of anchors){const d=dist(a.p,p);if(d<best){best=d;target=p}}
 const body=evolution?size(a):1,needs=a.needs.map((x,i)=>motivated?clamp(x-dt*[.009,.013,.008,.006,.010][i]*(.85+.3*speed+.1*a.group)*(evolution?(.75+.35*body)* (1.15-.3*a.genes[5]):1),0,1):x),served=a.served.slice();
 let goal=motivated?a.goal:null,route=motivated?a.route.slice():[],planAt=a.planAt,goalUntil=a.goalUntil,detour=a.detour,detours=a.detours,contacts=a.contacts,activity="Explore",destination=null,service=false;
 const lookup=()=>goal&&(goal.type==="plant"?a:goal.peer!==null?agents.find(p=>p.id===goal.peer):sites.find(p=>p.id===goal.site));
 let obj=lookup();if(goal&&(!obj||(!goal.type&&needs[goal.kind]>.82)||(!goal.type&&goal.peer===null&&obj.stock<.025)||w.time>goalUntil||(!evolution&&goal.type)||(opts.breeding===false&&goal.type==="court")||(opts.hunting===false&&goal.type==="hunt")||(opts.farming===false&&["plant","cultivate"].includes(goal.type))||(goal.type==="court"&&(!eligible(a)||!eligible(obj)))||(goal.type==="hunt"&&(needs[1]>.72||obj.health<=0))||(goal.type==="cultivate"&&obj.stock>=obj.capacity*.85))){if(evolution&&goal.type&&w.time>goalUntil)learnAction(a,goal.type==="hunt"?0:goal.type==="court"?2:1,0);goal=null;route=[];planAt=0;detour=false}
 if(motivated&&socialNear){const gain=Math.min(1-needs[4],dt*.12*socialNear);needs[4]+=gain;served[4]+=gain;contacts+=dt}
 if(motivated&&!goal&&w.time>=planAt){goal=(evolution?specialGoal({...a,needs},agents,sites,opts,dist):null)||chooseGoal({...a,needs},agents,sites,dist);obj=lookup();if(goal){const plan=planRoute(a.p,obj.p,topology);route=plan.waypoints;detour=plan.detour;if(detour)detours++;planAt=w.time+.9;goalUntil=w.time+Math.max(4.5,plan.length/Math.max(.25,cruise)*2+2)}else planAt=w.time+.4}
 if(goal){obj=lookup();if(obj){destination=obj.p;
  if(goal.peer!==null&&w.time>=planAt){const plan=planRoute(a.p,destination,topology);route=plan.waypoints;detour=plan.detour;if(detour)detours++;planAt=w.time+.9}
  if(route.length>1&&dist(a.p,route[0])<.22)route.shift();
  if(route.length===1)route[0]=destination.slice();
  const d=dist(a.p,destination);service=d<(goal.peer!==null?.48:RADIUS);
  if(goal.type){activity=goal.type==="court"?(service?"Display / court":"Seek mate"):goal.type==="hunt"?"Hunt #"+goal.peer:goal.type==="plant"?"Plant garden":"Cultivate garden"}else if(service){const social=goal.kind===4,available=social?(socialNear>0?dt*.95:0):Math.min(obj.stock,dt*.95);const gain=Math.min(1-needs[goal.kind],available);
    if(!social){obj.stock=Math.max(0,obj.stock-gain);obj.received+=gain;if(obj.source==="farm")w.harvest+=gain}
    needs[goal.kind]=clamp(needs[goal.kind]+gain,0,1);served[goal.kind]+=gain;activity=social?(socialNear?"Connect":"Wait for company"):goal.kind===3?"Rest":"Recharge "+NEEDS[goal.kind].toLowerCase();
  }else activity="Seek "+NEEDS[goal.kind].toLowerCase();
 }}
 if(threat>.08)activity="Evade hunters";
 const waypoint=route[0],offset=waypoint?delta(a.p,waypoint,topology):null,routeDir=offset?unit(offset):Array(D).fill(0),traits=navigationTraits(a),navContext=gradientEnabled?navigationContext({...a,needs},waypoint,agents,sites,topology,config):null,nav=navContext?potential(a.p,navContext):null,gradient=nav?nav.gradient.map(x=>-x):Array(D).fill(0),descent=unit(gradient),mix=gradientEnabled?clamp((opts.gradientStrength??.65)*traits.gain*(.5+a.navLearn),0,.85):0,goalDir=nav&&goal?unit(routeDir.map((x,k)=>x*(1-mix)+descent[k]*mix)):routeDir;
 const alignment=unit(al),effort=[],desired=cruise*(.86+.22*dance+.09*a.group)*(evolution?(.8+.4*a.genes[2])/Math.sqrt(body):1),navSpeed=service?.06:Math.max(evolution?.35:.48,desired)*Math.min(1.65,Math.max(.35,offset?norm(offset)*2.3:1)),navWeight=goal?3.6:0;
 const v=a.v.map((x,k)=>{const tangent=Math.sin(ph*(1+Math.floor(k/2)*.12)+k*1.7),wall=periodic?0:Math.sign(a.p[k])*Math.max(0,Math.abs(a.p[k])-.83)**2*5;
 const attraction=target?opts.world*.09*delta(a.p,target,topology)[k]:0;
 const avoidance=!periodic&&motivated&&norm(a.p)<SAFE?a.p[k]/Math.max(.05,norm(a.p))*(SAFE-norm(a.p))*5:0,roam=goal?(service?.08:.30):1;
 const f=(count?opts.align*(alignment[k]-heading[k])*.35:0)*roam+opts.cohesion*co[k]/Math.max(1,count)*.34*roam+opts.separation*sep[k]*(service?.38:1.9)+explore*(personal[k]*.36+turn[k]*.28)*roam*(gradientEnabled?1+mix*(traits.explore-.3):1)-wall+attraction*roam+opts.drive*dance*(tangent*.28+ambient[k]*.55)*roam+heading[k]*(desired-speed)*2.6*(goal?.10:1)+navWeight*(goalDir[k]*navSpeed-x)*(threat>.08?.35:1)+avoidance+escape[k]*2.3+(nav&&!goal?descent[k]*mix*.45:0);
 effort[k]=f;return x+dt*(f+ambient[k])});
 // Propulsion is a modeled energy source; it remains active without music.
 let length=norm(v);if(length<.035){for(let k=0;k<D;k++)v[k]=personal[k]*.12;length=norm(v)}
 const cap=Math.max(.7,cruise*1.7)*(evolution?1/Math.sqrt(body):1);if(length>cap)for(let k=0;k<D;k++)v[k]*=cap/length;
 const raw=a.p.map((x,k)=>x+dt*v[k]),p=raw.map(x=>periodic?wrap(x):clamp(x,-1.35,1.35)),windings=a.windings.map((x,k)=>x+(periodic?Math.round((raw[k]-p[k])/PERIOD):0));if(!periodic)for(let k=0;k<D;k++)if(Math.abs(p[k])>=1.35&&Math.sign(v[k])===Math.sign(p[k]))v[k]*=-.65;
 const navCost=nav?potential(p,navContext).value:0,navLearn=nav&&opts.learn?clamp(a.navLearn+dt*traits.adapt*(clamp(.5+4*(nav.value-navCost),0,1)-a.navLearn),0,1):a.navLearn;
 const travel=dist(p,a.p),work=dt*dot(effort,effort),assist=dt*Math.max(0,dot(v,ambient)),efficiency=travel/(travel+.5*work+1e-9),reward=clamp((.65*efficiency+.35*assist/(assist+work+.001))*(.75+.25*clamp(localOrder/Math.max(1,count),0,1)),0,1);
 if(opts.learn&&energy>.035&&rhythm>.15){affinity[band]=clamp(affinity[band]+dt*.65*(reward-affinity[band]),0,1);visits[band]+=dt}
 const display=evolution?clamp(a.display+dt*.55*((.15+.85*a.genes[1])*(.22+.78*energy*rhythm*(.5+.5*Math.cos(audio.phase-ph)))*(.35+.65*efficiency)*(.7+.3*clamp(localOrder/Math.max(1,count),0,1))-a.display),0,1):a.display;
 return {...a,p,v,wander,needs,served,goal,route,navContext,navCost,navLearn,gradient,windings,planAt,goalUntil,detour,detours,contacts,activity,display,phase:ph%(Math.PI*2),affinity,visits,dance,reward,efficiency,work:a.work+work,travel:a.travel+travel,trail:a.trail}});
 w.agents=next;w.time+=dt;ecology(w,dt,opts);return w
 }
 function metrics(w){const dist=(a,b)=>distance(a,b,w.topology),a=w.agents,n=a.length||1,mean=Array(D).fill(0),motion=Array(D).fill(0);const needs=Array(5).fill(0),served=Array(5).fill(0),motivations=Array(5).fill(0);let detours=0;for(const p of a){for(let k=0;k<5;k++){needs[k]+=p.needs[k]/n;served[k]+=p.served[k]}if(p.goal)motivations[p.goal.kind]++;detours+=p.detours}const center=Array(D).fill(0);for(const p of a)for(let k=0;k<D;k++)center[k]+=p.p[k]/n;if(w.topology==="torus")for(let k=0;k<D;k++)center[k]=PERIOD/TAU*Math.atan2(a.reduce((s,p)=>s+Math.sin(TAU*p.p[k]/PERIOD),0),a.reduce((s,p)=>s+Math.cos(TAU*p.p[k]/PERIOD),0));const spread=Math.sqrt(a.reduce((sum,p)=>sum+dist(p.p,center)**2,0)/n);let speed=0,phaseX=0,phaseY=0,learn=0,efficiency=0,travel=0,work=0;for(const p of a){speed+=norm(p.v);phaseX+=Math.cos(p.phase);phaseY+=Math.sin(p.phase);learn+=Math.max(...p.affinity);efficiency+=p.efficiency;travel+=p.travel;work+=p.work;for(let k=0;k<D;k++){mean[k]+=p.v[k];motion[k]+=p.v[k]**2}}return {order:clamp(norm(mean)/Math.max(speed,1e-9),0,1),sync:Math.hypot(phaseX,phaseY)/n,learning:learn/n,motion:motion.map(x=>Math.sqrt(x/n)),speed:speed/n,spread,needs,served,motivations,detours,efficiency:efficiency/n,travel,work}}
 function parseWorld(raw){const d=JSON.parse(raw);if(!d||d.version!==1||!Array.isArray(d.S)||d.S.length>384||!Array.isArray(d.active)||d.active.length!==d.S.length||!Array.isArray(d.pets)||d.pets.length>24)throw Error("Not a supported EigenWorld checkpoint");const state=v=>{if(!Array.isArray(v)||v.length!==7||v.some(q=>!Array.isArray(q)||q.length!==2||q.some(x=>typeof x!=="number"||!Number.isFinite(x)||Math.abs(x)>1.01)))throw Error("Invalid state vector");return v.map(q=>q[0])};return {anchors:d.S.flatMap((v,i)=>d.active[i]===true?[state(v)]:[]),pets:d.pets.map(p=>({p:state(p.state),id:p.id,name:typeof p.name==="string"?p.name.slice(0,48):"Inhabitant"}))}}
 return {NEEDS,GENES,size,signal,inherit,preferredMate,specialGoal,ecology,resources,clearance,planRoute,chooseGoal,create,advance,metrics,rotate,section,lift,hopf,fiber,field,displace,parseWorld,dist,norm,dot,PERIOD,wrap,delta,distance,imageNear,setTopology,modularConfig,modularCell,modularField,navigationTraits,navigationContext,potential}
})();
if(typeof module!=="undefined")module.exports=Ballet;
