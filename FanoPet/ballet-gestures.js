"use strict";
// Pure camera math; no browser dependencies, shared by touch handling and tests.
const BalletGestures=(()=>{
 const limit=(x,a,b)=>Math.max(a,Math.min(b,x)),angle=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x);
 const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
 function two(c,old,next,origin){const a=old[0],b=old[1],u=next[0],v=next[1];const m={x:(a.x+b.x)/2,y:(a.y+b.y)/2},n={x:(u.x+v.x)/2,y:(u.y+v.y)/2};const d=Math.hypot(b.x-a.x,b.y-a.y),e=Math.hypot(v.x-u.x,v.y-u.y);
 const zoom=limit(c.zoom*(d>=8?e/d:1),.35,4),factor=zoom/c.zoom,turn=d>=8&&e>=8?wrap(angle(u,v)-angle(a,b)):0,cs=Math.cos(turn),sn=Math.sin(turn),x=origin.x+c.panX-m.x,y=origin.y+c.panY-m.y;
 return {...c,zoom,roll:wrap(c.roll+turn),panX:n.x-origin.x+factor*(cs*x-sn*y),panY:n.y-origin.y+factor*(sn*x+cs*y)}}
 function one(c,old,next,pan=false){const dx=next.x-old.x,dy=next.y-old.y;return pan?{...c,panX:c.panX+dx,panY:c.panY+dy}:{...c,yaw:wrap(c.yaw+dx*.008),pitch:limit(c.pitch+dy*.008,-1.5,1.5)}}
 function wheel(c,delta,point,origin){const zoom=limit(c.zoom*Math.exp(-delta*.001),.35,4),f=zoom/c.zoom;return {...c,zoom,panX:point.x-origin.x+(origin.x+c.panX-point.x)*f,panY:point.y-origin.y+(origin.y+c.panY-point.y)*f}}
 return {two,one,wheel}
})();
if(typeof module!=="undefined")module.exports=BalletGestures;