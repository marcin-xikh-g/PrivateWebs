/* Local multi-stroke exemplar model. Geometry stays a polyline, including corners.
   Every accepted group teaches relative placement, scale and stroke order. */
(function(root){
 'use strict';
 const MAX_SIGILS=256,MAX_STROKES=32,MAX_POINTS=256,POINT_BUDGET=400000;
 const pointCount=sigils=>sigils.reduce((n,s)=>n+s.reduce((m,p)=>m+p.length,0),0);
 const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 function bounds(strokes){let x=Infinity,y=Infinity,r=-Infinity,b=-Infinity;for(const s of strokes)for(const p of s){x=Math.min(x,p.x);y=Math.min(y,p.y);r=Math.max(r,p.x);b=Math.max(b,p.y);}return {x,y,r,b,size:Math.max(r-x,b-y)};}
 function segmentDistance(p,a,b){const dx=b.x-a.x,dy=b.y-a.y,t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1)));return distance(p,{x:a.x+t*dx,y:a.y+t*dy});}
 function simplify(points,tolerance=.45){
  if(points.length<=2)return points.map(p=>({...p}));
  const keep=new Set([0,points.length-1]),stack=[[0,points.length-1]];
  while(stack.length){const [a,b]=stack.pop();let best=tolerance,index=-1;for(let i=a+1;i<b;i++){const d=segmentDistance(points[i],points[a],points[b]);if(d>best){best=d;index=i;}}if(index>=0){keep.add(index);stack.push([a,index],[index,b]);}}
  const out=[...keep].sort((a,b)=>a-b).map(i=>({...points[i]}));return out.length<=MAX_POINTS?out:simplify(points,tolerance*1.6);
 }
 function near(a,b){
  const aa=bounds([a]),bb=bounds([b]),limit=Math.max(24,Math.min(96,Math.max(aa.size,bb.size)*.4));
  if(Math.hypot(Math.max(0,aa.x-bb.r,bb.x-aa.r),Math.max(0,aa.y-bb.b,bb.y-aa.b))>limit)return false;
  const ra=GestureNetwork.resample(a)?.points||a,rb=GestureNetwork.resample(b)?.points||b;
  for(const p of ra)for(let i=1;i<rb.length;i++)if(segmentDistance(p,rb[i-1],rb[i])<=limit)return true;
  for(const p of rb)for(let i=1;i<ra.length;i++)if(segmentDistance(p,ra[i-1],ra[i])<=limit)return true;
  return false;
 }
 // The first stroke anchors the group. Connected neighbours may join later;
 // isolated marks never enter the accepted training example.
 function cluster(strokes){const included=new Set(strokes.length?[0]:[]);let changed=true;while(changed){changed=false;for(let i=1;i<strokes.length;i++)if(!included.has(i)&&[...included].some(j=>near(strokes[i],strokes[j]))){included.add(i);changed=true;}}return {strokes:strokes.filter((_,i)=>included.has(i)),excluded:strokes.filter((_,i)=>!included.has(i))};}
 function frame(stroke){const d=GestureNetwork.describe(stroke);if(!d||d.length<4)return null;return {x:stroke[0].x,y:stroke[0].y,angle:d.heading,scale:d.length};}
 function local(stroke,f){const c=Math.cos(f.angle),s=Math.sin(f.angle);return stroke.map(p=>({x:((p.x-f.x)*c+(p.y-f.y)*s)/f.scale,y:(-(p.x-f.x)*s+(p.y-f.y)*c)/f.scale}));}
 function world(stroke,f){const c=Math.cos(f.angle),s=Math.sin(f.angle);return stroke.map(p=>({x:f.x+(p.x*c-p.y*s)*f.scale,y:f.y+(p.x*s+p.y*c)*f.scale}));}
 function shapeError(a,b){const aa=GestureNetwork.resample(a)?.points,bb=GestureNetwork.resample(b)?.points;if(!aa||!bb)return Infinity;let sum=0;for(let i=0;i<aa.length;i++)sum+=distance(aa[i],bb[i]);return sum/aa.length;}
 // Least-squares pose fitting uses all 64 source points, so a short final kink
 // cannot rotate the entire sigil. Translation remains anchored at the start.
 function fit(source,template,base){
  const points=GestureNetwork.resample(template).points;let dot=0,cross=0,norm=0;
  for(let i=0;i<points.length;i++){const p=points[i],x=source[i].x-base.x,y=source[i].y-base.y;dot+=p.x*x+p.y*y;cross+=p.x*y-p.y*x;norm+=p.x*p.x+p.y*p.y;}
  if(norm<1e-8||Math.hypot(dot,cross)<1e-8)return base;
  return {...base,angle:Math.atan2(cross,dot),scale:Math.max(base.scale*.2,Math.min(base.scale*5,Math.hypot(dot,cross)/norm))};
 }
 function create(name='Mój sigil'){return {kind:'layer-studio-sigil',version:1,name,sigils:[],statistics:{sigilsTrained:0,gesturesTrained:0}};}
 function learn(model,strokes){
  const group=cluster(strokes),f=frame(group.strokes[0]||[]);
  if(!f||group.strokes.length<2)throw Error('Narysuj co najmniej dwa pobliskie pociągnięcia.');
  if(group.strokes.length>MAX_STROKES)throw Error('Jeden sigil może mieć najwyżej 32 pociągnięcia.');
  const sample=group.strokes.map(s=>local(simplify(s),f));
  if(sample.some(s=>s.some(p=>Math.abs(p.x)>100||Math.abs(p.y)>100)))throw Error('Pierwszy gest jest zbyt mały względem całego sigila.');
  model.sigils.push(sample);while(model.sigils.length>MAX_SIGILS||pointCount(model.sigils)>POINT_BUDGET)model.sigils.shift();
  model.statistics.sigilsTrained++;model.statistics.gesturesTrained+=sample.length;
  return {included:sample.length,excluded:group.excluded.length};
 }
 function start(model,stroke,random=Math.random){
  const f=frame(stroke);if(!f||!model.sigils.length)return null;
  const source=GestureNetwork.resample(stroke).points,ranked=model.sigils.map((s,i)=>{const pose=fit(source,s[0],f);return {i,pose,error:shapeError(local(stroke,pose),s[0])};}).sort((a,b)=>a.error-b.error);
  const shortlist=ranked.filter(r=>r.error<=ranked[0].error+.12),weights=shortlist.map(r=>Math.exp(-(r.error-ranked[0].error)*12)),total=weights.reduce((a,b)=>a+b,0);
  let choice=random()*total,index=shortlist[0].i;for(let i=0;i<shortlist.length;i++){choice-=weights[i];if(choice<=0){index=shortlist[i].i;break;}}
  return {sample:index,frame:ranked.find(r=>r.i===index).pose,used:[0],strokes:[stroke.map(p=>({...p}))]};
 }
 function next(model,session,input){
  const sample=model.sigils[session.sample];if(!sample)return null;
  if(input){
   const path=local(input,session.frame),available=sample.map((s,i)=>({i,error:shapeError(path,s)})).filter(r=>!session.used.includes(r.i)).sort((a,b)=>a.error-b.error);
   // A human may supply the next component themselves or add a new flourish.
   // Only a geometrically matching component counts as already completed.
   if(available[0]?.error<.28)session.used.push(available[0].i);
   session.strokes.push(input.map(p=>({...p})));
   if(session.strokes.length>64)session.strokes.splice(1,session.strokes.length-64);
  }
  const index=sample.findIndex((_,i)=>!session.used.includes(i));if(index<0)return null;
  const points=world(sample[index],session.frame);session.used.push(index);session.strokes.push(points);return points;
 }
 function validate(raw){
  const fail=()=>{throw Error('Nieprawidłowy model Sigil .siglj.');};
  if(!raw||raw.kind!=='layer-studio-sigil'||raw.version!==1||typeof raw.name!=='string'||!raw.name.trim()||raw.name.length>60||!Array.isArray(raw.sigils)||raw.sigils.length>MAX_SIGILS)fail();
  const sigils=raw.sigils.map(sample=>{if(!Array.isArray(sample)||sample.length<2||sample.length>MAX_STROKES)fail();return sample.map(stroke=>{if(!Array.isArray(stroke)||stroke.length<2||stroke.length>MAX_POINTS)fail();const points=stroke.map(p=>{if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.y)||Math.abs(p.x)>100||Math.abs(p.y)>100)fail();return {x:p.x,y:p.y};});if(!GestureNetwork.resample(points))fail();return points;});});
  if(pointCount(sigils)>POINT_BUDGET)fail();
  const stats=raw.statistics;if(!stats||!Number.isSafeInteger(stats.sigilsTrained)||stats.sigilsTrained<sigils.length||!Number.isSafeInteger(stats.gesturesTrained)||stats.gesturesTrained<sigils.reduce((n,s)=>n+s.length,0))fail();
  return {kind:raw.kind,version:1,name:raw.name.trim(),sigils,statistics:{sigilsTrained:stats.sigilsTrained,gesturesTrained:stats.gesturesTrained}};
 }
 root.SigilModel={create,learn,validate,cluster,near,start,next,bounds};
})(globalThis);
