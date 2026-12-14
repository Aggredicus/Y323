"use strict";
const Ballet = (function BalletCore(){
 const D=7,clamp=(x,l,h)=>Math.max(l,Math.min(h,x)),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),norm=a=>Math.hypot(...a),unit=a=>{const n=norm(a);return a.map(x=>n>1e-9?x/n:0)},dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
 function rng(seed){let s=seed>>>0;return()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296}}
 const NEEDS=["Water","Energy","Air","Shelter","Social"];
 const RADIUS=.38,SAFE=.56;
 // Pairs of stations have identical D1-D3 coordinates, but distinct hidden layers.
 function resources(){return Array.from({length:20},(_,i)=>{const kind=i%5,cluster=Math.floor(i/5),a=kind*Math.PI*2/5+(cluster%2)*.27;const p=[.72*Math.cos(a),.62*Math.sin(a),.30*Math.sin(kind*1.7),0,0,0,0];p[3+cluster]=cluster%2===0?.68:-.68;p[3+(cluster+1)%4]=.18*Math.cos(kind*1.7);return {id:i,kind,p,stock:3,capacity:3,received:0}})}
 function clearance(a,b){const d=b.map((x,i)=>x-a[i]),t=clamp(-dot(a,d)/Math.max(1e-12,dot(d,d)),0,1);return norm(a.map((x,i)=>x+t*d[i]))}
 function planRoute(a,b){
   const direct=dist(a,b);if(clearance(a,b)>=SAFE||norm(a)<SAFE||norm(b)<SAFE||direct<1e-8)return {waypoints:[b.slice()],length:direct,detour:false};
   const direction=unit(b.map((x,i)=>x-a[i])),t=clamp(-dot(a,direction),0,direct),mid=a.map((x,i)=>x+t*direction[i]);let best=null;
   for(const k of [3,4,5,6,0,1,2])for(const sign of [1,-1])for(const offset of [.78,1.03,1.22]){
    const e=Array.from({length:D},(_,j)=>j===k?sign:0),orth=unit(e.map((x,i)=>x-dot(e,direction)*direction[i]));if(norm(orth)<.5)continue;
    const q=mid.map((x,i)=>x+offset*orth[i]);if(q.some(x=>Math.abs(x)>1.24)||clearance(a,q)<SAFE||clearance(q,b)<SAFE)continue;
    const length=dist(a,q)+dist(q,b);if(!best||length<best.length-1e-9)best={waypoints:[q,b.slice()],length,detour:true};
   }return best||{waypoints:[b.slice()],length:direct,detour:false};
 }
 function chooseGoal(a,agents,sites){
   let best=null;
   for(let k=0;k<5;k++){const deficit=1-a.needs[k];if(deficit<.22)continue;
    if(k===4){for(const peer of agents){if(peer.id===a.id)continue;const d=dist(a.p,peer.p);if(d>.85)continue;const score=deficit*deficit*(.8+.2*(1-peer.needs[4]))/(.65+d*.65);if(!best||score>best.score)best={kind:k,peer:peer.id,site:null,score}}}
    for(const site of sites){if(site.kind!==k||site.stock<.07)continue;const d=dist(a.p,site.p),score=deficit*deficit*(.65+.35*Math.min(1,site.stock))/(.65+d*.45);if(!best||score>best.score)best={kind:k,site:site.id,peer:null,score}}
   }return best;
 }
 function create(n=36,seed=323){const random=rng(seed);return {time:0,random,agents:Array.from({length:n},(_,i)=>{const group=i%3,angle=random()*Math.PI*2;return {id:i+1,p:Array.from({length:D},(_,k)=>.72*(random()*2-1)+(k===group?.32:0)),v:unit(Array.from({length:D},()=>random()-.5)).map(x=>x*.42),phase:angle,wander:random()*6.283185307,rate:.85+random()*.3,group,affinity:[.22,.22,.22,.22,.22,.22,.22],visits:Array(7).fill(0),dance:0,trail:[],reward:0,efficiency:0,work:0,travel:0,needs:Array.from({length:5},()=>.32+.55*random()),goal:null,route:[],planAt:0,goalUntil:0,detour:false,detours:0,served:Array(5).fill(0),contacts:0,activity:"Explore"}}),anchors:[],resources:resources()}}
 function qmul(a,b){return [a[0]*b[0]-a[1]*b[1]-a[2]*b[2]-a[3]*b[3],a[0]*b[1]+a[1]*b[0]+a[2]*b[3]-a[3]*b[2],a[0]*b[2]-a[1]*b[3]+a[2]*b[0]+a[3]*b[1],a[0]*b[3]+a[1]*b[2]-a[2]*b[1]+a[3]*b[0]]}
 const conj=a=>[a[0],-a[1],-a[2],-a[3]];
 function lift(p){return unit([...p,1])}
 function hopf(z){const a=z.slice(0,4),b=z.slice(4,8);return [...qmul(a,conj(b)).map(x=>2*x),dot(a,a)-dot(b,b)]}
 function fiber(z,t,axis=[1,0,0]){const q=[Math.cos(t),...unit(axis).map(x=>x*Math.sin(t))];return [...qmul(z.slice(0,4),q),...qmul(z.slice(4,8),q)]}
 function rotate(p,angle){const v=p.slice();for(const [a,b,k] of [[0,3,1],[1,4,.73],[2,5,.57],[0,6,.41]]){const c=Math.cos(angle*k),s=Math.sin(angle*k),x=v[a],y=v[b];v[a]=c*x-s*y;v[b]=s*x+c*y}return v}
 function section(p,axes,hidden,thickness,angle=0){const v=rotate(p,angle);let d=0;for(let k=0;k<D;k++)if(!axes.includes(k))d+=(v[k]-hidden[k])**2;return {xyz:axes.map(k=>v[k]),distance:Math.sqrt(d),inside:Math.sqrt(d)<=thickness}}
 // Seven traveling plane waves. A band drives a different normalized 7D direction.
 const directions=Array.from({length:7},(_,i)=>unit(Array.from({length:7},(_,j)=>i===j?1:.35*Math.cos((i+1)*(j+1)*1.7))));
 function field(p,audio){const flow=Array(7).fill(0);let height=0;for(let i=0;i<7;i++){const d=directions[i],k=2.3+i*.37,amplitude=audio.energy*audio.bands[i]/Math.sqrt(7),phase=k*dot(p,d)-audio.phase*(1+i*.5);const x=amplitude*Math.sin(phase);height+=x;for(let j=0;j<7;j++)flow[j]+=d[j]*x}return {flow,height}}
 function displace(p,audio,strength=1){return p.map((x,i)=>x+.32*strength*field(p,audio).flow[i])}
 // Self-propelled agents: local steering turns a persistent heading rather than
 // damping all velocity to zero. Soft boundaries and personal space prevent collapse.
 function advance(w,dt,audio,opts){
 const agents=w.agents,band=audio.bands.indexOf(Math.max(...audio.bands)),rhythm=clamp(audio.regularity,0,1),energy=clamp(audio.energy,0,1),radius=opts.radius||1.2;
 const cruise=clamp(opts.cruise??.55,.12,1.25),explore=clamp(opts.explore??1,0,3),anchors=w.anchors.map(p=>displace(p,audio,opts.waves??1));
 const sites=w.resources,motivated=opts.motivation===true;for(const site of sites)site.stock=Math.min(site.capacity,site.stock+dt*.32);
 const next=agents.map(a=>{let count=0,socialNear=0,al=Array(D).fill(0),co=al.slice(),sep=al.slice(),phase=0,localOrder=0;const speed=Math.max(.0001,norm(a.v)),heading=unit(a.v);
 for(const b of agents){if(a===b)continue;const d=dist(a.p,b.p);if(d<.56)socialNear++;if(d>radius)continue;const bh=unit(b.v);count++;phase+=Math.sin(b.phase-a.phase);localOrder+=dot(heading,bh);
 const delta=a.p.map((x,k)=>b.p[k]-x),away=d>1e-8?delta.map(x=>-x/d):Array.from({length:D},(_,k)=>k===(a.id+b.id)%D?(a.id<b.id?-1:1):0);
 for(let k=0;k<D;k++){al[k]+=bh[k];if(d>.66)co[k]+=delta[k]*(d-.66)/Math.max(d,.001);if(d<.72)sep[k]+=away[k]*(.72-d)/.72}}
 const ambient=field(a.p,audio).flow.map(x=>x*(opts.waves??1)*1.8),affinity=a.affinity.slice(),visits=a.visits.slice(),dance=energy*rhythm*(opts.learn?(.12+.88*affinity[band]):.34);
 const ph=a.phase+dt*(audio.tempo/60*Math.PI*2*a.rate+opts.align*.8*phase/Math.max(1,count)+dance*2.4*Math.sin(audio.phase-a.phase));
 // Smooth individual exploration, a rotating seven-dimensional heading field.
 // No central target or shared prescribed choreography.
 const wander=(a.wander??a.id)+dt*(.58+.08*a.group),personal=unit(Array.from({length:D},(_,k)=>Math.sin(wander*(.66+.13*k)+a.id*1.618+k*2.4)+.38*Math.cos(wander*.43+k*a.id*.31)));
 const turn=Array(D).fill(0);for(const [i,j,weight] of [[0,3,1],[1,4,.83],[2,5,.67],[6,0,.72],[5,1,.45]]){turn[i]-=heading[j]*weight;turn[j]+=heading[i]*weight}
 let target=null,best=Infinity;for(const p of anchors){const d=dist(a.p,p);if(d<best){best=d;target=p}}
 const needs=a.needs.map((x,i)=>motivated?clamp(x-dt*[.009,.013,.008,.006,.010][i]*(.85+.3*speed+.1*a.group),0,1):x),served=a.served.slice();
 let goal=motivated?a.goal:null,route=motivated?a.route.slice():[],planAt=a.planAt,goalUntil=a.goalUntil,detour=a.detour,detours=a.detours,contacts=a.contacts,activity="Explore",destination=null,service=false;
 const lookup=()=>goal&&(goal.peer!==null?agents.find(p=>p.id===goal.peer):sites.find(p=>p.id===goal.site));
 let obj=lookup();if(goal&&(!obj||needs[goal.kind]>.82||(goal.peer===null&&obj.stock<.025)||w.time>goalUntil)){goal=null;route=[];planAt=0;detour=false}
 if(motivated&&socialNear){const gain=Math.min(1-needs[4],dt*.12*socialNear);needs[4]+=gain;served[4]+=gain;contacts+=dt}
 if(motivated&&!goal&&w.time>=planAt){goal=chooseGoal({...a,needs},agents,sites);obj=lookup();if(goal){const plan=planRoute(a.p,obj.p);route=plan.waypoints;detour=plan.detour;if(detour)detours++;planAt=w.time+.9;goalUntil=w.time+Math.max(4.5,plan.length/Math.max(.25,cruise)*2+2)}else planAt=w.time+.4}
 if(goal){obj=lookup();if(obj){destination=obj.p;
  if(goal.peer!==null&&w.time>=planAt){const plan=planRoute(a.p,destination);route=plan.waypoints;detour=plan.detour;if(detour)detours++;planAt=w.time+.9}
  if(route.length>1&&dist(a.p,route[0])<.22)route.shift();
  if(route.length===1)route[0]=destination.slice();
  const d=dist(a.p,destination);service=d<(goal.peer!==null?.48:RADIUS);
  if(service){const social=goal.kind===4,available=social?(socialNear>0?dt*.95:0):Math.min(obj.stock,dt*.95);const gain=Math.min(1-needs[goal.kind],available);
    if(!social){obj.stock=Math.max(0,obj.stock-gain);obj.received+=gain}
    needs[goal.kind]=clamp(needs[goal.kind]+gain,0,1);served[goal.kind]+=gain;activity=social?(socialNear?"Connect":"Wait for company"):goal.kind===3?"Rest":"Recharge "+NEEDS[goal.kind].toLowerCase();
  }else activity="Seek "+NEEDS[goal.kind].toLowerCase();
 }}
 const waypoint=route[0],delta=waypoint?waypoint.map((x,k)=>x-a.p[k]):null,goalDir=delta?unit(delta):Array(D).fill(0);
 const alignment=unit(al),effort=[],desired=cruise*(.86+.22*dance+.09*a.group),navSpeed=service?.06:Math.max(.48,desired)*Math.min(1.65,Math.max(.35,delta?norm(delta)*2.3:1)),navWeight=goal?3.6:0;
 const v=a.v.map((x,k)=>{const tangent=Math.sin(ph*(1+Math.floor(k/2)*.12)+k*1.7),wall=Math.sign(a.p[k])*Math.max(0,Math.abs(a.p[k])-.83)**2*5;
 const attraction=target?opts.world*.09*(target[k]-a.p[k]):0;
 const avoidance=motivated&&norm(a.p)<SAFE?a.p[k]/Math.max(.05,norm(a.p))*(SAFE-norm(a.p))*5:0,roam=goal?(service?.08:.30):1;
 const f=(count?opts.align*(alignment[k]-heading[k])*.35:0)*roam+opts.cohesion*co[k]/Math.max(1,count)*.34*roam+opts.separation*sep[k]*(service?.38:1.9)+explore*(personal[k]*.36+turn[k]*.28)*roam-wall+attraction*roam+opts.drive*dance*(tangent*.28+ambient[k]*.55)*roam+heading[k]*(desired-speed)*2.6*(goal?.10:1)+navWeight*(goalDir[k]*navSpeed-x)+avoidance;
 effort[k]=f;return x+dt*(f+ambient[k])});
 // Propulsion is a modeled energy source; it remains active without music.
 let length=norm(v);if(length<.035){for(let k=0;k<D;k++)v[k]=personal[k]*.12;length=norm(v)}
 const cap=Math.max(.85,cruise*1.7);if(length>cap)for(let k=0;k<D;k++)v[k]*=cap/length;
 const p=a.p.map((x,k)=>clamp(x+dt*v[k],-1.35,1.35));for(let k=0;k<D;k++)if(Math.abs(p[k])>=1.35&&Math.sign(v[k])===Math.sign(p[k]))v[k]*=-.65;
 const travel=dist(p,a.p),work=dt*dot(effort,effort),assist=dt*Math.max(0,dot(v,ambient)),efficiency=travel/(travel+.5*work+1e-9),reward=clamp((.65*efficiency+.35*assist/(assist+work+.001))*(.75+.25*clamp(localOrder/Math.max(1,count),0,1)),0,1);
 if(opts.learn&&energy>.035&&rhythm>.15){affinity[band]=clamp(affinity[band]+dt*.65*(reward-affinity[band]),0,1);visits[band]+=dt}
 return {...a,p,v,wander,needs,served,goal,route,planAt,goalUntil,detour,detours,contacts,activity,phase:ph%(Math.PI*2),affinity,visits,dance,reward,efficiency,work:a.work+work,travel:a.travel+travel,trail:a.trail}});
 w.agents=next;w.time+=dt;return w
 }
 function metrics(w){const a=w.agents,n=a.length||1,mean=Array(D).fill(0),motion=Array(D).fill(0);const needs=Array(5).fill(0),served=Array(5).fill(0),motivations=Array(5).fill(0);let detours=0;for(const p of a){for(let k=0;k<5;k++){needs[k]+=p.needs[k]/n;served[k]+=p.served[k]}if(p.goal)motivations[p.goal.kind]++;detours+=p.detours}const center=Array(D).fill(0);for(const p of a)for(let k=0;k<D;k++)center[k]+=p.p[k]/n;const spread=Math.sqrt(a.reduce((sum,p)=>sum+dist(p.p,center)**2,0)/n);let speed=0,phaseX=0,phaseY=0,learn=0,efficiency=0,travel=0,work=0;for(const p of a){speed+=norm(p.v);phaseX+=Math.cos(p.phase);phaseY+=Math.sin(p.phase);learn+=Math.max(...p.affinity);efficiency+=p.efficiency;travel+=p.travel;work+=p.work;for(let k=0;k<D;k++){mean[k]+=p.v[k];motion[k]+=p.v[k]**2}}return {order:clamp(norm(mean)/Math.max(speed,1e-9),0,1),sync:Math.hypot(phaseX,phaseY)/n,learning:learn/n,motion:motion.map(x=>Math.sqrt(x/n)),speed:speed/n,spread,needs,served,motivations,detours,efficiency:efficiency/n,travel,work}}
 function parseWorld(raw){const d=JSON.parse(raw);if(!d||d.version!==1||!Array.isArray(d.S)||d.S.length>384||!Array.isArray(d.active)||d.active.length!==d.S.length||!Array.isArray(d.pets)||d.pets.length>24)throw Error("Not a supported EigenWorld checkpoint");const state=v=>{if(!Array.isArray(v)||v.length!==7||v.some(q=>!Array.isArray(q)||q.length!==2||q.some(x=>typeof x!=="number"||!Number.isFinite(x)||Math.abs(x)>1.01)))throw Error("Invalid state vector");return v.map(q=>q[0])};return {anchors:d.S.flatMap((v,i)=>d.active[i]===true?[state(v)]:[]),pets:d.pets.map(p=>({p:state(p.state),id:p.id,name:typeof p.name==="string"?p.name.slice(0,48):"Inhabitant"}))}}
 return {NEEDS,resources,clearance,planRoute,chooseGoal,create,advance,metrics,rotate,section,lift,hopf,fiber,field,displace,parseWorld,dist,norm,dot}
})();
if(typeof module!=="undefined")module.exports=Ballet;
