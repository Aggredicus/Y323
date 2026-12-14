"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),B=require("../ballet-core.js");
const signal={bands:[.8,.4,.22,.14,.08,.07,.03],energy:.8,regularity:.9,tempo:110,phase:.6},opts={align:1,cohesion:1,separation:1,drive:1,world:1,waves:1.5,learn:true};
test("Quaternionic Hopf lift has unit base and same base for right unit quaternion action",()=>{const z=B.lift([.2,.1,.5,-.6,.3,.4,.2]);assert.ok(Math.abs(B.norm(B.hopf(z))-1)<1e-12);for(let i=0;i<3;i++){const ax=[0,0,0];ax[i]=1;assert.ok(B.dist(B.hopf(z),B.hopf(B.fiber(z,1.23,ax)))<1e-12)}});
test("7D rotation preserves distances and hidden coordinates determine membership",()=>{const a=[0,0,0,1,0,0,0],b=[0,0,0,0,0,0,0];assert.ok(Math.abs(B.dist(B.rotate(a,.7),B.rotate(b,.7))-1)<1e-12);assert.equal(B.section(a,[0,1,2],b,.1).inside,false);assert.equal(B.section(a,[3,1,2],b,.1).inside,true)});
test("silent field vanishes; music field varies in time and across seven dimensions",()=>{const p=[.3,.1,.5,.4,.3,-.2,.4],silent=B.field(p,{...signal,energy:0});assert.ok(silent.flow.every(x=>x===0));assert.ok(B.dist(B.field(p,signal).flow,B.field(p,{...signal,phase:1.6}).flow)>.001);assert.ok(B.field(p,signal).flow.every(x=>Math.abs(x)>1e-9));assert.ok(B.dist(p,B.displace(p,signal,1))>.001);assert.deepEqual(B.displace(p,signal,0),p)});
test("same seed gives deterministic 7D trajectory; wave ablation changes actual coordinates",()=>{const a=B.create(16),b=B.create(16),c=B.create(16);for(let i=0;i<240;i++){const s={...signal,phase:i*.12};B.advance(a,1/60,s,opts);B.advance(b,1/60,s,opts);B.advance(c,1/60,s,{...opts,waves:0})}assert.deepEqual(a.agents,b.agents);assert.ok(a.agents.some((p,i)=>B.dist(p.p,c.agents[i].p)>.01));assert.ok(a.agents.every(p=>p.p.length===7&&p.p.every(x=>Number.isFinite(x)&&Math.abs(x)<=1.35)&&p.affinity.every(x=>x>=0&&x<=1)));assert.ok(B.metrics(a).motion.every(x=>x>0))});
test("rhythmic response learns only when enabled; effort and travel are actual accumulations",()=>{const a=B.create(12),b=B.create(12);for(let i=0;i<120;i++){B.advance(a,1/60,signal,opts);B.advance(b,1/60,signal,{...opts,learn:false})}assert.ok(a.agents.every(p=>p.visits[0]>0));assert.ok(b.agents.every(p=>p.visits.every(x=>x===0)));const m=B.metrics(a);assert.ok(m.work>0&&m.travel>0&&m.efficiency>=0&&m.efficiency<=1)});
test("checkpoint imports exact 7 real coordinates and rejects malformed state",()=>{const s=Array.from({length:7},(_,i)=>[i/10,0]);const d={version:1,S:[s],active:[true],pets:[{id:1,name:"Test",state:s}]};assert.deepEqual(B.parseWorld(JSON.stringify(d)).pets[0].p,s.map(x=>x[0]));d.pets[0].state=[[1,0]];assert.throws(()=>B.parseWorld(JSON.stringify(d)))});

const G=require("../ballet-gestures.js");
test("two finger translation, twist and pinch preserve the gesture pivot",()=>{
 const c={yaw:0,pitch:0,roll:0,panX:0,panY:0,zoom:1},origin={x:100,y:100};
 const a=[{x:80,y:100},{x:120,y:100}];
 const p=G.two(c,a,[{x:100,y:110},{x:140,y:110}],origin);
 assert.equal(p.panX,20);assert.equal(p.panY,10);assert.equal(p.zoom,1);
 const q=G.two(c,a,[{x:110,y:70},{x:110,y:150}],origin);
 assert.ok(Math.abs(q.zoom-2)<1e-12);assert.ok(Math.abs(q.roll-Math.PI/2)<1e-12);assert.equal(q.panX,10);assert.equal(q.panY,10);
 const pivot=G.two(c,[{x:140,y:100},{x:180,y:100}],[{x:120,y:100},{x:200,y:100}],origin);
 assert.equal(pivot.panX,-60);assert.equal(pivot.zoom,2);
 const clamped=G.two({...c,zoom:3.9},a,[{x:0,y:100},{x:200,y:100}],origin);
 assert.equal(clamped.zoom,4);
});
test("silent flock keeps moving and does not collapse over 60 simulated seconds",()=>{
 const silent={bands:Array(7).fill(0),energy:0,regularity:0,tempo:90,phase:0};
 for(const seed of [323,42,912]){
  const w=B.create(36,seed);
  for(let i=0;i<3600;i++){B.advance(w,1/60,silent,{...opts,align:1.1,cohesion:.85,separation:1.1,drive:1.3,world:.8,waves:1.8,radius:1.2,cruise:.55,explore:1});if(i>1200&&i%60===0){const m=B.metrics(w);assert.ok(m.speed>.2);assert.ok(m.spread>.5)}}
  assert.ok(B.metrics(w).motion.every(x=>x>.03));
 }
});
test("music alters sustained trajectories without requiring movement from silence",()=>{
 const a=B.create(24,323),b=B.create(24,323);const silence={...signal,energy:0,regularity:0,bands:Array(7).fill(0)};
 for(let i=0;i<1200;i++){B.advance(a,1/60,{...signal,phase:i*.16},opts);B.advance(b,1/60,silence,opts)}
 assert.ok(B.metrics(a).speed>.2&&B.metrics(b).speed>.2);assert.ok(a.agents.some((p,i)=>B.dist(p.p,b.agents[i].p)>.2));
});

test("7D routes use hidden coordinates to bypass the central avoidance zone",()=>{
 const start=[-.95,0,0,0,0,0,0],end=[.95,0,0,0,0,0,0],route=B.planRoute(start,end);
 assert.ok(B.clearance(start,end)<.01);assert.ok(route.detour);assert.ok(route.waypoints.length===2);
 assert.ok(Math.abs(route.waypoints[0][3])>.5);assert.ok(B.clearance(start,route.waypoints[0])>=.56-1e-9);assert.ok(B.clearance(route.waypoints[0],end)>=.56-1e-9);
 assert.deepEqual(route.waypoints[1],end);
 const stations=B.resources();assert.equal(stations.length,20);assert.deepEqual(stations[0].p.slice(0,3),stations[10].p.slice(0,3));assert.ok(B.dist(stations[0].p,stations[10].p)>.5);
});
test("competing needs select full-dimensional resources, not just visible proximity",()=>{
 const w=B.create(1),p=w.agents[0];p.needs=[.05,.95,.95,.95,.95];p.p=[.5,0,0,-.8,0,0,0];
 const a={id:11,kind:0,p:[.5,0,0,.8,0,0,0],stock:1},b={id:12,kind:0,p:[.7,0,0,-.8,0,0,0],stock:1};
 assert.equal(B.chooseGoal(p,[p],[a,b]).site,12);
 p.needs=[.95,.05,.95,.95,.95];assert.equal(B.chooseGoal(p,[p],[{...b,kind:1}]).kind,1);
});
test("hidden passage traversal reaches the water destination through actual integration",()=>{
 const w=B.create(1),p=w.agents[0];p.p=[-.95,0,0,0,0,0,0];p.v=[0,0,0,.42,0,0,0];p.needs=[.05,.95,.95,.95,.95];w.resources[0].p=[.95,0,0,0,0,0,0];
 const plan=B.planRoute(p.p,w.resources[0].p);p.goal={kind:0,site:0,peer:null,score:1};p.route=plan.waypoints;p.detour=true;p.detours=1;p.goalUntil=15;p.planAt=10;
 const silence={bands:Array(7).fill(0),energy:0,regularity:0,tempo:90,phase:0};let maxD4=0;
 for(let i=0;i<600;i++){B.advance(w,1/60,silence,{...opts,cruise:.55,explore:1,motivation:true});maxD4=Math.max(maxD4,Math.abs(w.agents[0].p[3]))}
 assert.ok(maxD4>.45);assert.ok(w.agents[0].served[0]>.3);assert.ok(w.resources[0].received>.3);
});
test("resource ecology supports all five needs over sustained runs, with bounded renewable stock",()=>{
 const silence={bands:Array(7).fill(0),energy:0,regularity:0,tempo:90,phase:0};
 for(const seed of [323,42,912]){const w=B.create(36,seed);for(let i=0;i<3600;i++){B.advance(w,1/60,silence,{...opts,align:1.1,cohesion:.85,separation:1.1,cruise:.55,explore:1,motivation:true});if(i>1200&&i%60===0){const m=B.metrics(w);assert.ok(m.speed>.18&&m.spread>.5)}}
 const m=B.metrics(w);assert.ok(m.served.every(v=>v>0));assert.ok(m.needs.every(v=>v>.15&&v<=1));assert.ok(w.resources.every(s=>s.stock>=0&&s.stock<=s.capacity));assert.ok(m.motion.every(v=>v>.03));}
});
test("social satisfaction requires actual nearby inhabitants",()=>{
 const w=B.create(1);w.agents[0].needs=[.99,.99,.99,.99,.05];const silence={bands:Array(7).fill(0),energy:0,regularity:0,tempo:90,phase:0};for(let i=0;i<180;i++)B.advance(w,1/60,silence,{...opts,motivation:true});assert.equal(w.agents[0].served[4],0);
 const pair=B.create(2);pair.agents[1].p=pair.agents[0].p.map((v,i)=>v+(i===6?.1:0));pair.agents.forEach(p=>p.needs[4]=.1);B.advance(pair,1/60,silence,{...opts,motivation:true});assert.ok(pair.agents.every(p=>p.served[4]>0));
});

test("competitive mate choice, mutual breeding and bounded parental inheritance",()=>{
 const w=B.create(3),[a,b,c]=w.agents;for(const p of w.agents){p.needs=Array(5).fill(.95);p.age=30;p.cooldown=0;p.p=Array(7).fill(.1);p.health=1;p.genes=Array(7).fill(.5)}
 b.display=.95;c.display=.05;assert.equal(B.preferredMate(a,w.agents).id,b.id);a.display=.85;
 a.goal={type:"court",kind:4,peer:b.id,site:null};b.goal={type:"court",kind:4,peer:a.id,site:null};c.goal={type:"court",kind:4,peer:b.id,site:null};
 a.genes[4]=.2;b.genes[4]=.8;B.ecology(w,.5,{evolution:true,hunting:false,farming:false});
 assert.equal(w.births,1);assert.equal(w.competition,1);const child=w.agents[3];assert.deepEqual(child.parents,[a.id,b.id]);assert.equal(child.generation,1);
 assert.ok(child.genes.every((x,i)=>x>=0&&x<=1&&Math.min(Math.abs(x-a.genes[i]),Math.abs(x-b.genes[i]))<=.081));assert.ok(a.cooldown>0&&b.cooldown>0&&a.needs[1]<.95);
});
test("small coordinated hunters defeat larger prey and return finite local energy",()=>{
 const w=B.create(3),[a,b,c]=w.agents;for(const p of w.agents){p.p=Array(7).fill(.1);p.needs=Array(5).fill(.8);p.genes=Array(7).fill(.5)}
 a.genes[0]=b.genes[0]=.05;a.genes[3]=b.genes[3]=.95;c.genes[0]=1;c.genes[2]=1;c.health=.30;
 const hunt={type:"hunt",kind:1,peer:c.id,site:null};a.goal=hunt;b.goal=null;const o={evolution:true,breeding:false,farming:false};
 B.ecology(w,.5,o);assert.ok(c.health>0);b.goal=hunt;for(let i=0;i<8&&w.agents.includes(c);i++)B.ecology(w,.5,o);
 assert.equal(w.hunts,1);assert.equal(w.deaths,1);assert.equal(w.agents.length,2);const remains=w.resources.find(s=>s.source==="corpse");assert.ok(remains&&remains.stock>2);assert.deepEqual(remains.p,c.p);
 const old=remains.stock;B.advance(w,.1,{...signal,energy:0,bands:Array(7).fill(0)},{...opts,evolution:false});assert.ok(remains.stock<old);
});
test("cultivation invests water and energy to grow a harvestable garden",()=>{
 const w=B.create(1),p=w.agents[0];p.needs=Array(5).fill(.95);p.genes[4]=.9;p.goal={type:"plant",kind:1,site:null,peer:null};p.cooldown=0;
 B.ecology(w,.5,{evolution:true,breeding:false,hunting:false});const garden=w.resources.find(s=>s.source==="farm");assert.ok(garden);assert.equal(w.farms,1);assert.ok(p.needs[0]<.95&&p.needs[1]<.95);
 p.goal={type:"cultivate",kind:1,site:garden.id,peer:null};const stock=garden.stock;B.ecology(w,.5,{evolution:true,breeding:false,hunting:false});assert.ok(garden.stock>stock&&p.policy[1]>.5);
});
test("evolutionary run keeps population, genomes, needs and stocks bounded",()=>{
 const w=B.create(24,323);for(let i=0;i<3600;i++)B.advance(w,1/60,{...signal,phase:i*.12},{...opts,motivation:true,evolution:true,cruise:.55,explore:1});
 assert.ok(w.agents.length<=72&&w.resources.length<=64);assert.equal(w.agents.length,24+w.births-w.deaths);
 assert.ok(w.agents.every(p=>p.genes.every(x=>x>=0&&x<=1)&&p.needs.every(x=>x>=0&&x<=1)&&p.p.every(Number.isFinite)));assert.ok(w.resources.every(s=>s.stock>=0&&s.stock<=s.capacity));assert.ok(w.births>0&&w.farms>0);
});

const Follow=require("../flock-follow.js");
test("moving frame centers a pet in every dimension and round-trips arbitrary positions",()=>{
 const center=[.2,-.4,.1,.8,-.9,.5,.3],p=[-.8,.7,.2,.3,.1,-.7,.2],b=Follow.initial([4,1,6],B.rotate,.7);
 assert.deepEqual(Follow.project(center,center,b,.001).xyz,[0,0,0]);assert.equal(Follow.project(center,center,b,.001).inside,true);
 const q=Follow.coordinates(p,center,b);assert.ok(Math.abs(B.norm(q)-B.dist(p,center))<1e-12);assert.ok(B.dist(Follow.unproject(q,center,b),p)<1e-12);
});
test("adaptive frame rotates hidden motion into view while retaining seven orthonormal axes",()=>{
 let b=Follow.initial([0,1,2],B.rotate,0),v=[0,0,0,0,0,0,1],r=[0,0,0,0,1,0,0];assert.equal(Follow.coverage(v,b),0);
 for(let i=0;i<150;i++)b=Follow.advance(b,v,r,1/60);
 assert.ok(Follow.coverage(v,b)>.99&&Follow.coverage(r,b)>.95);
 for(let i=0;i<7;i++)for(let j=0;j<7;j++)assert.ok(Math.abs(B.dot(b[i],b[j])-(i===j?1:0))<1e-10);
 const frozen=Follow.advance(b,[1,0,0,0,0,0,0],r,1,false);assert.deepEqual(frozen,b);
 const antiparallel=b[0].map(x=>-x);for(let i=0;i<180;i++)b=Follow.advance(b,antiparallel,Array(7).fill(0),1/60);assert.ok(B.dot(b[0],antiparallel)>.99);
});
test("moving slice keeps a traveling pet visible and reports genuine hidden offsets",()=>{
 const w=B.create(1),p=w.agents[0],b=Follow.initial([0,1,2],B.rotate,0);p.p=[0,0,0,0,0,0,0];const path=[[0,0,0,0,0,0,0],[0,0,0,.5,0,0,0],[0,0,0,.9,1.2,0,0]];
 for(const center of path){assert.equal(Follow.project(center,center,b,.01).inside,true);assert.deepEqual(Follow.project(center,center,b,.01).xyz,[0,0,0])}
 const v=Follow.project(path[2],path[0],b,.1);assert.equal(v.inside,false);assert.ok(Math.abs(v.distance-1.5)<1e-12);
});
test("screen-space picking selects visible pet cores and resolves equal overlap by depth",()=>{
 const hits=[{id:1,x:20,y:20,radius:15,depth:0},{id:2,x:20,y:20,radius:15,depth:1},{id:3,x:55,y:20,radius:15,depth:0}];
 assert.equal(Follow.pick(hits,20,20),2);assert.equal(Follow.pick(hits,55,20),3);assert.equal(Follow.pick(hits,100,100),null);
});

const Lattice=require("../hopf-lattice.js");
test("Hopf lattice uses genuine quaternionic fibers and invertible stereographic coordinates",()=>{
 const curves=Lattice.build(B,1);assert.ok(curves.length>=30&&curves.length<60);
 for(const curve of curves){const z=curve.points.map(p=>Lattice.inverse(p));assert.ok(z.every(v=>Math.abs(B.norm(v)-1)<1e-12));assert.ok(curve.points.every(p=>p.length===7&&p.every(Number.isFinite)&&B.norm(p)<=2.65));
 if(curve.kind==="fiber"){const base=B.hopf(z[0]);assert.ok(z.every(v=>B.dist(B.hopf(v),base)<1e-10))}
 for(const v of z)assert.ok(B.dist(Lattice.inverse(Lattice.stereo(v)),v)<1e-10);}
});
test("fixed world lattice changes projection with moving frame without changing geometry",()=>{
 const lattice=Lattice.build(B,1),p=lattice[0].points[0],q=lattice[0].points[1],origin=Array(7).fill(0);
 const frame=Follow.initial([0,1,2],B.rotate,0),rotated=Follow.initial([0,1,2],B.rotate,1.2),center=[.1,.2,.3,.4,.5,.6,.7];
 const old=Follow.project(p,origin,frame,.65),now=Follow.project(p,center,rotated,.65);
 assert.ok(B.dist(old.xyz,now.xyz)>.01);
 assert.ok(Math.abs(B.dist(Follow.coordinates(p,center,rotated),Follow.coordinates(q,center,rotated))-B.dist(p,q))<1e-12);
 assert.deepEqual(lattice,Lattice.build(B,1));assert.ok(Lattice.build(B,2).length>lattice.length);
});

test("7D Möbius lens fixes the observer, has an inverse, and preserves local angles",()=>{
 const b=[.035,-.02,.015,.01,0,.025,-.01],q=[.4,-.7,.2,.8,.1,-.4,.3],z=Array(7).fill(0);
 assert.deepEqual(Follow.conformal(z,b).point,z);
 assert.deepEqual(Follow.conformal(q,z).point,q);
 const m=Follow.conformal(q,b),inverse=Follow.conformal(m.point,b.map(v=>-v));
 assert.ok(B.dist(inverse.point,q)<1e-11);
 const h=1e-5,cols=Array.from({length:7},(_,i)=>{
  const a=q.map((v,j)=>v+(i===j?h:0)),c=q.map((v,j)=>v-(i===j?h:0));
  return Follow.conformal(a,b).point.map((v,j)=>(v-Follow.conformal(c,b).point[j])/(2*h));
 });
 for(let i=0;i<7;i++)for(let j=0;j<7;j++)assert.ok(Math.abs(B.dot(cols[i],cols[j])-(i===j?m.scale*m.scale:0))<1e-8);
 assert.equal(Follow.conformal([-10,0,0,0,0,0,0],[.1,0,0,0,0,0,0]),null);
});
test("hidden velocity drives a bounded reversible observer lens without changing real slice distance",()=>{
 const z=Array(7).fill(0),axes=[0,1,2],hidden=[0,0,0,1,0,0,0];
 assert.deepEqual(Follow.warpVector(z,[1,0,0,0,0,0,0],axes,.1),z);
 let b=z;for(let i=0;i<120;i++)b=Follow.warpVector(b,hidden,axes,1/60);
 assert.ok(B.norm(b)>.07&&B.norm(b)<.1);
 const basis=Follow.initial(axes,B.rotate,0),p=[.8,.3,.1,.6,0,0,0],before=p.slice();
 const plain=Follow.project(p,z,basis,.4),warped=Follow.project(p,z,basis,.4,b);
 assert.equal(plain.inside,warped.inside);assert.equal(plain.distance,warped.distance);
 assert.ok(B.dist(plain.xyz,warped.xyz)>.01);assert.deepEqual(p,before);
 for(let i=0;i<240;i++)b=Follow.warpVector(b,z,axes,1/60);
 assert.ok(B.norm(b)<1e-7);
});

test("cuboidal warp grid spans three visible and four hidden axes with straight reference lines",()=>{
 const curves=Follow.referenceGrid(),zero=Array(7).fill(0),b=[.07,0,0,.025,0,0,0];
 assert.equal(curves.length,99);
 assert.equal(curves.filter(c=>!c.hidden).length,75);
 for(let k=0;k<7;k++)assert.ok(curves.some(c=>c.family===k));
 let displacement=0,bending=0;
 for(const c of curves){const p=c.points;assert.equal(p.length,25);
  for(let i=1;i<p.length-1;i++)assert.ok(B.dist(p[i],p[i-1].map((x,k)=>(x+p[i+1][k])/2))<1e-12);
  for(const x of p){assert.deepEqual(Follow.conformal(x,zero).point,x);const m=Follow.conformal(x,b);assert.ok(m&&m.point.every(Number.isFinite));displacement=Math.max(displacement,B.dist(m.point.slice(0,3),x.slice(0,3)))}
  const a=Follow.conformal(p[0],b).point,z=Follow.conformal(p[24],b).point,m=Follow.conformal(p[12],b).point;
  const d=z.map((x,k)=>x-a[k]),v=m.map((x,k)=>x-a[k]),t=B.dot(v,d)/B.dot(d,d);
  bending=Math.max(bending,B.norm(v.map((x,k)=>x-t*d[k])));
 }
 assert.ok(displacement>.25);assert.ok(bending>.1);
});

test("flat seven-torus wraps each coordinate, routes and proximity use shortest images",()=>{
 const a=[0,0,0,1.3,0,0,0],b=[0,0,0,-1.3,0,0,0];
 assert.ok(Math.abs(B.distance(a,b,"torus")-.1)<1e-12);
 assert.ok(Math.abs(B.planRoute(a,b,"torus").length-.1)<1e-12);
 assert.ok(Math.abs(B.imageNear(b,a,"torus")[3]-1.4)<1e-12);
 for(let k=0;k<7;k++){const p=Array(7).fill(0),q=p.slice();q[k]=B.PERIOD;assert.ok(B.distance(p,q,"torus")<1e-12)}
 const w=B.create(2),[x,y]=w.agents;x.p=a;y.p=b;x.needs=y.needs=[.95,.95,.95,.95,.05];B.setTopology(w,"torus");
 B.advance(w,1/60,{...signal,energy:0,bands:Array(7).fill(0)},{...opts,motivation:true});
 assert.ok(w.agents.every(p=>p.served[4]>0));
 B.setTopology(w,"bounded");assert.ok(w.agents.every(p=>p.route.length===0&&p.trail.length===0));
});
test("modular seeds and Fourier fields are deterministic, smooth and independently periodic",()=>{
 const c=B.modularConfig({modulus:9,operation:"multiply",step:2,winding:4,fieldStrength:.5});
 assert.deepEqual(c.sequence,[1,2,4,8,7,5,1]);assert.equal(B.modularCell(2,3,c),5);
 assert.notDeepEqual(c.modes,B.modularConfig({modulus:9,operation:"add",step:1,winding:4,fieldStrength:.5}).modes);
 const p=[.2,-.5,.8,.3,-.7,.4,.6],m=B.modularField(p,c);
 for(let k=0;k<7;k++){const q=p.slice();q[k]+=B.PERIOD;const n=B.modularField(q,c);assert.ok(Math.abs(n.value-m.value)<1e-10);assert.ok(B.dist(n.gradient,m.gradient)<1e-10);assert.ok(B.dist(B.field(p,signal,"torus").flow,B.field(q,signal,"torus").flow)<1e-10)}
});
test("motivational cost gradient matches central differences in bounded and toroidal worlds",()=>{
 const p=[.2,-.5,.8,.3,-.7,.4,.6],q=[-.8,.2,.1,-1.05,.4,.3,-.4],cfg=B.modularConfig({fieldStrength:.4,winding:6});
 for(const topology of ["bounded","torus"]){const ctx={topology,waypoint:q,sources:[{p:q,weight:-.22},{p:Array(7).fill(0),weight:.65}],config:cfg},m=B.potential(p,ctx);
  for(let k=0;k<7;k++){const a=p.slice(),b=p.slice();a[k]+=1e-5;b[k]-=1e-5;assert.ok(Math.abs((B.potential(a,ctx).value-B.potential(b,ctx).value)/2e-5-m.gradient[k])<1e-7)}
  const next=p.map((x,k)=>x-.001*m.gradient[k]);assert.ok(B.potential(next,ctx).value<m.value)
  if(topology==="torus"){const s=p.slice();s[3]+=B.PERIOD;assert.ok(Math.abs(B.potential(s,ctx).value-m.value)<1e-10);assert.ok(B.dist(B.potential(s,ctx).gradient,m.gradient)<1e-10)}
 }
});
test("integrated gradient torus crosses a seam, harvests, learns and retains bounded state",()=>{
 const w=B.create(1,323);B.setTopology(w,"torus");const p=w.agents[0];p.p=[0,0,0,1.28,0,0,0];p.v=[0,0,0,.55,0,0,0];p.needs=[.05,.95,.95,.95,.95];w.resources[0].p=[0,0,0,-1,0,0,0];p.goal={kind:0,site:0,peer:null,score:1};p.route=B.planRoute(p.p,w.resources[0].p,w.topology).waypoints;p.goalUntil=10;p.planAt=10;
 const silent={...signal,bands:Array(7).fill(0),energy:0,regularity:0};
 for(let i=0;i<180;i++)B.advance(w,1/60,silent,{...opts,gradient:true,gradientStrength:.45,fieldStrength:.05,motivation:true,cruise:.55,explore:.5});
 const a=w.agents[0];assert.ok(a.windings[3]>=1);assert.ok(a.served[0]>.1);assert.ok(a.p.every(x=>x>=-1.35&&x<1.35));assert.ok(a.gradient.every(Number.isFinite));assert.ok(a.navLearn>=0&&a.navLearn<=1&&Math.abs(a.navLearn-.5)>1e-6);assert.ok(Number.isFinite(a.navCost));
 const traits=B.navigationTraits(a),child={genes:a.genes.slice()};assert.deepEqual(B.navigationTraits(child),traits);
});
test("toroidal breeding uses seam-aware proximity and newborn midpoint",()=>{
 const w=B.create(2);B.setTopology(w,"torus");const [a,b]=w.agents;
 for(const p of [a,b]){p.needs=Array(5).fill(.95);p.age=30;p.cooldown=0;p.health=1;p.genes=Array(7).fill(.5);p.p=Array(7).fill(0)}
 a.p[3]=1.3;b.p[3]=-1.3;a.goal={type:"court",kind:4,peer:b.id,site:null};b.goal={type:"court",kind:4,peer:a.id,site:null};
 B.ecology(w,.5,{evolution:true,hunting:false,farming:false});assert.equal(w.births,1);const child=w.agents[2];assert.ok(Math.abs(child.p[3])>1.25);
 assert.ok(child.genes.every((x,i)=>Math.min(Math.abs(x-a.genes[i]),Math.abs(x-b.genes[i]))<=.081));assert.ok(child.navLearn===.5);
});
