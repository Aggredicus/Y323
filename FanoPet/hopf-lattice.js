"use strict";
// World-anchored lattice from the quaternionic Hopf fibration S^7 -> S^4.
// Stereographic projection gives seven real coordinates; the observer
// subsequently applies the exact same camera transform as the organisms.
const HopfLattice=(()=>{
 const norm=a=>Math.hypot(...a),unit=a=>{const n=norm(a);return a.map(x=>x/n)};
 function liftBase(base){
   // H(a,b)=(2 a conjugate(b), |a|^2-|b|^2); b is positive real.
   const t=base[4],b=Math.sqrt((1-t)/2);
   if(b<1e-8)return null;
   return [...base.slice(0,4).map(x=>x/(2*b)),b,0,0,0]
 }
 function stereo(z,scale=.72){const d=1-z[7];if(d<1e-7)return null;return z.slice(0,7).map(x=>scale*x/d)}
 function inverse(p,scale=.72){const x=p.map(v=>v/scale),r=x.reduce((s,v)=>s+v*v,0),d=1+r;return [...x.map(v=>2*v/d),(r-1)/d]}
 function build(C,density=1){
  const curves=[],count=density===2?14:7,samples=density===2?48:32,scale=.72;
  function curve(kind,family,sample,n=samples){
    let segment=[];const flush=()=>{if(segment.length>1)curves.push({kind,family,points:segment});segment=[]};
    for(let i=0;i<=n;i++){const z=sample(i/n),p=z&&stereo(z,scale);
      if(!p||norm(p)>2.65){flush();continue}
      if(segment.length&&C.dist(p,segment[segment.length-1])>.85)flush();
      segment.push(p)
    }flush()
  }
  for(let i=0;i<count;i++){
    const family=i%7,theta=i*2.39996323,t=.57*Math.sin(i*1.91+.3);
    const q=unit([Math.cos(theta),Math.sin(theta),Math.cos(theta*.73+.8),Math.sin(theta*1.37+.4)]);
    const base=[...q.map(x=>x*Math.sqrt(1-t*t)),t],z=liftBase(base);
    for(let j=0;j<3;j++){const axis=[0,0,0];axis[j]=1;curve("fiber",family,u=>C.fiber(z,2*Math.PI*u,axis))}
  }
  // Meridians are section curves over paths on S^4, not horizontal lifts.
  for(let k=0;k<7;k++){
    const theta=k*2.39996323,q=unit([Math.cos(theta),Math.sin(theta),Math.cos(theta*.73+.8),Math.sin(theta*1.37+.4)]);
    for(const phase of [0,Math.PI*.5])curve("meridian",k,u=>{
      const t=-.82+1.64*u,z=liftBase([...q.map(x=>x*Math.sqrt(1-t*t)),t]);
      return C.fiber(z,phase,[1,0,0])
    },24)
  }
  return curves
 }
 return {liftBase,stereo,inverse,build}
})();
if(typeof module!=="undefined")module.exports=HopfLattice;
