"use strict";
const Ballet = (function BalletCore(){
 const D=7,clamp=(x,l,h)=>Math.max(l,Math.min(h,x)),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),norm=a=>Math.hypot(...a),unit=a=>{const n=norm(a);return a.map(x=>n>1e-9?x/n:0)},dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
 function rng(seed){let s=seed>>>0;return()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296}}
 function create(n=36,seed=323){const random=rng(seed);return {time:0,random,agents:Array.from({length:n},(_,i)=>{const group=i%3,angle=random()*Math.PI*2;return {id:i+1,p:Array.from({length:D},(_,k)=>.49*(random()*2-1)+(k===group?.4:0)),v:unit(Array.from({length:D},()=>random()-.5)).map(x=>x*.18),phase:angle,rate:.85+random()*.3,group,affinity:[.22,.22,.22,.22,.22,.22,.22],visits:Array(7).fill(0),dance:0,trail:[],reward:0,efficiency:0,work:0,travel:0}}),anchors:[]}}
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
 function advance(w,dt,audio,opts){
 const agents=w.agents,band=audio.bands.indexOf(Math.max(...audio.bands)),rhythm=clamp(audio.regularity,0,1),energy=clamp(audio.energy,0,1),radius=opts.radius||1.2;
 const anchors=w.anchors.map(p=>displace(p,audio,opts.waves??1));
 const next=agents.map(a=>{let count=0,al=Array(D).fill(0),co=al.slice(),sep=al.slice(),phase=0,localOrder=0;const speed=Math.max(.0001,norm(a.v));
 for(const b of agents){if(a===b)continue;const d=dist(a.p,b.p);if(d>radius||d<1e-8)continue;count++;phase+=Math.sin(b.phase-a.phase);localOrder+=dot(a.v,b.v)/(speed*Math.max(.0001,norm(b.v)));for(let k=0;k<D;k++){al[k]+=b.v[k];co[k]+=b.p[k]-a.p[k];if(d<.48)sep[k]+=(a.p[k]-b.p[k])*(.48-d)/(d+.04)}}
 const ambient=field(a.p,audio).flow.map(x=>x*(opts.waves??1)*1.8),affinity=a.affinity.slice(),visits=a.visits.slice();
 const rhythmDrive=energy*rhythm*(opts.learn?(.12+.88*affinity[band]):.34);
 const dance=rhythmDrive;
 const ph=a.phase+dt*(audio.tempo/60*Math.PI*2*a.rate+opts.align*.8*phase/Math.max(1,count)+dance*2.4*Math.sin(audio.phase-a.phase));
 let target=null,best=Infinity;for(const p of anchors){const d=dist(a.p,p);if(d<best){best=d;target=p}}
 const effort=[];const v=a.v.map((x,k)=>{const tangent=k%2===0?Math.sin(ph*(1+Math.floor(k/2)*.12)+k*1.7):Math.cos(ph*(1+Math.floor(k/2)*.12)+k*1.7);let f=opts.align*(al[k]/Math.max(1,count)-x)*.8+opts.cohesion*co[k]/Math.max(1,count)*.55+opts.separation*sep[k]*1.5-a.p[k]*.16+(target?opts.world*.13*(target[k]-a.p[k]):0)+opts.drive*dance*(tangent*.15+ambient[k]*.5)+(.035*(w.random()-.5));effort[k]=f;return x+dt*(f-.38*x+ambient[k])});
 const length=norm(v);if(length>.85)for(let k=0;k<D;k++)v[k]*=.85/length;
 const p=a.p.map((x,k)=>clamp(x+dt*v[k],-1.35,1.35));
 const travel=dist(p,a.p),work=dt*dot(effort,effort),assist=dt*Math.max(0,dot(v,ambient)),efficiency=travel/(travel+.5*work+1e-9);
 const reward=clamp((.65*efficiency+.35*assist/(assist+work+.001))*(.75+.25*clamp(localOrder/Math.max(1,count),0,1)),0,1);
 if(opts.learn&&energy>.035&&rhythm>.15){affinity[band]=clamp(affinity[band]+dt*.65*(reward-affinity[band]),0,1);visits[band]+=dt}for(let k=0;k<D;k++)if(Math.abs(p[k])>=1.35)v[k]*=-.5;
 return {...a,p,v,phase:ph%(Math.PI*2),affinity,visits,dance,reward,efficiency,work:a.work+work,travel:a.travel+travel,trail:a.trail}});
 w.agents=next;w.time+=dt;return w
 }
 function metrics(w){const a=w.agents,n=a.length||1,mean=Array(D).fill(0),motion=Array(D).fill(0);let speed=0,phaseX=0,phaseY=0,learn=0,efficiency=0,travel=0,work=0;for(const p of a){speed+=norm(p.v);phaseX+=Math.cos(p.phase);phaseY+=Math.sin(p.phase);learn+=Math.max(...p.affinity);efficiency+=p.efficiency;travel+=p.travel;work+=p.work;for(let k=0;k<D;k++){mean[k]+=p.v[k];motion[k]+=p.v[k]**2}}return {order:clamp(norm(mean)/Math.max(speed,1e-9),0,1),sync:Math.hypot(phaseX,phaseY)/n,learning:learn/n,motion:motion.map(x=>Math.sqrt(x/n)),speed:speed/n,efficiency:efficiency/n,travel,work}}
 function parseWorld(raw){const d=JSON.parse(raw);if(!d||d.version!==1||!Array.isArray(d.S)||d.S.length>384||!Array.isArray(d.active)||d.active.length!==d.S.length||!Array.isArray(d.pets)||d.pets.length>24)throw Error("Not a supported EigenWorld checkpoint");const state=v=>{if(!Array.isArray(v)||v.length!==7||v.some(q=>!Array.isArray(q)||q.length!==2||q.some(x=>typeof x!=="number"||!Number.isFinite(x)||Math.abs(x)>1.01)))throw Error("Invalid state vector");return v.map(q=>q[0])};return {anchors:d.S.flatMap((v,i)=>d.active[i]===true?[state(v)]:[]),pets:d.pets.map(p=>({p:state(p.state),id:p.id,name:typeof p.name==="string"?p.name.slice(0,48):"Inhabitant"}))}}
 return {create,advance,metrics,rotate,section,lift,hopf,fiber,field,displace,parseWorld,dist,norm,dot}
})();
if(typeof module!=="undefined")module.exports=Ballet;
