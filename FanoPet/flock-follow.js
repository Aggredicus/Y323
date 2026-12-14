"use strict";
// Camera-only R^7 coordinates. A moving origin and orthonormal frame do not
// alter positions, simulation forces, metric distances or topology.
const FlockFollow=(()=>{
 const D=7,dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),norm=a=>Math.hypot(...a),sub=(a,b)=>a.map((x,i)=>x-b[i]),unit=a=>{const n=norm(a);return n>1e-10?a.map(x=>x/n):null},clamp=(x,l,h)=>Math.max(l,Math.min(h,x));
 function initial(axes,rotate,angle){const order=[...axes,...Array.from({length:D},(_,i)=>i).filter(i=>!axes.includes(i))];const cols=Array.from({length:D},(_,i)=>rotate(Array.from({length:D},(_,j)=>i===j?1:0),angle));return order.map(k=>cols.map(c=>c[k]))}
 // Minimal plane rotation of the complete basis. Locked rows are preserved by
 // projecting the target into their orthogonal complement.
 function turn(basis,index,target,limit){
 const x=basis[index];let t=target.slice();for(let j=0;j<index;j++){const d=dot(t,basis[j]);t=t.map((v,k)=>v-d*basis[j][k])}t=unit(t);if(!t||limit<=0)return basis;
 const c=clamp(dot(x,t),-1,1),angle=Math.acos(c);if(angle<1e-8)return basis;
 let y=unit(t.map((v,k)=>v-c*x[k]));if(!y)y=basis[index+1]?.slice();if(!y)return basis;
 const a=Math.min(angle,limit),cs=Math.cos(a),sn=Math.sin(a);
 return basis.map((row,j)=>{if(j<index)return row;const u=dot(row,x),v=dot(row,y);return row.map((z,k)=>z+u*((cs-1)*x[k]+sn*y[k])+v*(-sn*x[k]+(cs-1)*y[k]))});
 }
 function advance(basis,velocity,routeDirection,dt,adaptive=true){
 if(!adaptive)return basis;const v=unit(velocity),r=unit(routeDirection||[]);let b=basis;
 if(v)b=turn(b,0,v,Math.min(.16,Math.max(0,dt)*1.6));else if(r)b=turn(b,0,r,Math.min(.16,Math.max(0,dt)*1.6));
 if(v&&r){const residual=r.map((x,i)=>x-dot(r,b[0])*b[0][i]);if(norm(residual)>.16)b=turn(b,1,residual,Math.min(.10,Math.max(0,dt)*.85))}
 return b;
 }
 function coordinates(p,center,basis){const delta=sub(p,center);return basis.map(row=>dot(row,delta))}
 // Special conformal map I(I(x)+b), a higher-dimensional Möbius map.
 // The observer limits |b| to .1, so its pole lies outside the bounded scene.
 function conformal(q,b){
  const r2=dot(q,q),den=1+2*dot(b,q)+dot(b,b)*r2;
  if(!Number.isFinite(den)||den<1e-8)return null;
  return {point:q.map((v,i)=>(v+b[i]*r2)/den),scale:1/den};
 }
 // Use original hidden-axis velocity: the adaptive frame rotates it into view.
 function warpVector(previous,velocity,axes,dt,strength=1){
  const hidden=velocity.map((v,i)=>axes.includes(i)?0:v),speed=norm(hidden);
  const gain=.1*clamp(strength,0,1)/(speed+.25);
  const blend=-Math.expm1(-4*Math.max(0,Math.min(dt,.15)));
  return previous.map((v,i)=>v+(hidden[i]*gain-v)*blend);
 }
 // A sampled cuboidal 3D lattice in the seven-dimensional observer chart.
 // Additional axis-aligned lines probe all four hidden dimensions.
 function referenceGrid(){
  const curves=[],ticks=[-1.8,-.9,0,.9,1.8],n=24;
  function add(axis,base,radius,hidden=false){
   const points=Array.from({length:n+1},(_,i)=>{const q=base.slice();q[axis]=radius*(2*i/n-1);return q});
   curves.push({family:axis,hidden,points});
  }
  for(let axis=0;axis<3;axis++){
   const others=[0,1,2].filter(i=>i!==axis);
   for(const u of ticks)for(const v of ticks){const q=Array(7).fill(0);q[others[0]]=u;q[others[1]]=v;add(axis,q,2.7)}
  }
  for(let axis=3;axis<7;axis++)for(let k=0;k<3;k++)for(const sign of [-1,1]){
   const q=Array(7).fill(0);q[k]=sign*.9;add(axis,q,1.8,true);
  }
  return curves;
 }
 function project(p,center,basis,thickness,lens=null){
  const q=coordinates(p,center,basis),distance=Math.hypot(...q.slice(3));
  const mapped=lens?conformal(q,lens):{point:q,scale:1};
  return {xyz:mapped?mapped.point.slice(0,3):[NaN,NaN,NaN],distance,inside:!!mapped&&distance<=thickness,valid:!!mapped,stretch:mapped?.scale??0};
 }
 function unproject(q,center,basis){return center.map((x,k)=>x+basis.reduce((sum,row,i)=>sum+row[k]*q[i],0))}
 function coverage(vector,basis){const n=norm(vector);return n<1e-10?0:clamp(norm(basis.slice(0,3).map(row=>dot(row,vector)))/n,0,1)}
 function pick(hits,x,y){let best=null,score=Infinity;for(const h of hits){const d=Math.hypot(x-h.x,y-h.y);if(d>h.radius)continue;const q=d/h.radius;if(q<score-1e-8||(Math.abs(q-score)<1e-8&&h.depth>(best?.depth??-Infinity))){best=h;score=q}}return best?.id??null}
 return {initial,advance,coordinates,project,unproject,coverage,pick,conformal,warpVector,referenceGrid};
})();
if(typeof module!=="undefined")module.exports=FlockFollow;
