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
