/* Local multi-stroke exemplar model. Geometry stays a polyline, including corners.
   Every accepted group teaches relative placement, scale and stroke order. */
(function(root){
 'use strict';
 const MAX_SIGILS=256,MAX_STROKES=32,MAX_POINTS=256,POINT_BUDGET=400000;
 const pointCount=sigils=>sigils.reduce((n,s)=>n+s.reduce((m,p)=>m+p.length,0),0);
 const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 const strategies=[{id:'sequence',label:'Kolejność gestów',description:'Odtwarza elementy w kolejności z treningu.'},{id:'spatial',label:'Najbliższy element',description:'Dopasowuje dowolną linię wzoru i dodaje najbliższy brakujący element.'},{id:'style',label:'Kompozycja stylu',description:'Łączy proporcje pasujących sigili i tworzy wariant układu, zachowując załamania linii.'}];
 const strategyIndex=id=>Math.max(0,strategies.findIndex(s=>s.id===id));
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
 function frame(stroke,minLength=4){const d=GestureNetwork.resample(stroke);if(!d||d.length<minLength)return null;const p=d.points.at(-1),q=d.points.at(-2);return {x:stroke[0].x,y:stroke[0].y,angle:Math.atan2(p.y-q.y,p.x-q.x),scale:d.length};}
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
 function create(name='Mój sigil'){return {kind:'layer-studio-sigil',version:1,name,strategy:'sequence',sigils:[],scores:[],ratings:{accepted:0,rejected:0},statistics:{sigilsTrained:0,gesturesTrained:0}};}
 function learn(model,strokes){
  const group=cluster(strokes),f=frame(group.strokes[0]||[]);
  if(!f||group.strokes.length<2)throw Error('Narysuj co najmniej dwa pobliskie pociągnięcia.');
  if(group.strokes.length>MAX_STROKES)throw Error('Jeden sigil może mieć najwyżej 32 pociągnięcia.');
  const sample=group.strokes.map(s=>local(simplify(s),f));
  if(sample.some(s=>s.some(p=>Math.abs(p.x)>100||Math.abs(p.y)>100)))throw Error('Pierwszy gest jest zbyt mały względem całego sigila.');
  model.scores??=model.sigils.map(()=>[0,0,0]);model.sigils.push(sample);model.scores.push([0,0,0]);while(model.sigils.length>MAX_SIGILS||pointCount(model.sigils)>POINT_BUDGET){model.sigils.shift();model.scores.shift();}
  model.statistics.sigilsTrained++;model.statistics.gesturesTrained+=sample.length;
  return {included:sample.length,excluded:group.excluded.length};
 }
 function start(model,stroke,random=Math.random,options={}){
  const f=frame(stroke);if(!f||!model.sigils.length)return null;
  const strategy=options.strategy||model.strategy||'sequence',attempt=options.attempt||0,source=GestureNetwork.resample(stroke).points,ranked=[];
  model.sigils.forEach((s,i)=>{
   if(options.sampleIndex!==undefined&&i!==options.sampleIndex||options.count&&s.length!==options.count)return;
   const anchors=options.anchor!==undefined?[options.anchor]:strategy==='sequence'?[0]:s.map((_,j)=>j);
   for(const anchor of anchors){if(!s[anchor])continue;const af=frame(s[anchor],1e-8);if(!af)continue;
    const anchorPath=local(s[anchor],af),pose=fit(source,anchorPath,f);
    ranked.push({i,anchor,af,pose,error:shapeError(local(source,pose),anchorPath)});
   }
  });
  if(!ranked.length)return null;ranked.sort((a,b)=>a.error-b.error);
  const shortlist=ranked.filter(r=>r.error<=ranked[0].error+.12+Math.min(.4,attempt*.015)),weights=shortlist.map(r=>Math.exp(-(r.error-ranked[0].error)*12+Math.max(-3,Math.min(3,(model.scores?.[r.i]?.[strategyIndex(strategy)]||0)*.12)))),total=weights.reduce((a,b)=>a+b,0);
  let choice=random()*total,selected=shortlist[0];for(let i=0;i<shortlist.length;i++){choice-=weights[i];if(choice<=0){selected=shortlist[i];break;}}
  const {i:index,anchor,pose}=selected,templateFor=r=>model.sigils[r.i].map(path=>local(path,r.af));let template=templateFor(selected);
  if(strategy==='style'){
   const peers=shortlist.filter(r=>model.sigils[r.i].length===template.length&&r.anchor===anchor).slice(-16).map(templateFor);
   template=template.map((path,j)=>{if(j===anchor)return path;const b=bounds([path]),cx=(b.x+b.r)/2,cy=(b.y+b.b)/2;let x=0,y=0,size=0;
    for(const peer of peers){const pb=bounds([peer[j]]);x+=(pb.x+pb.r)/2;y+=(pb.y+pb.b)/2;size+=pb.size;}
    const n=peers.length||1,scale=Math.max(.65,Math.min(1.5,(size/n)/(b.size||1)));
    return path.map(p=>({x:cx*.5+x/n*.5+(p.x-cx)*(1+scale)/2,y:cy*.5+y/n*.5+(p.y-cy)*(1+scale)/2}));
   });
  }
  // Retries vary the layout, not the polyline topology: corners stay corners.
  const spread=attempt?Math.min(.32,.025+attempt*.012):strategy==='style'?.025:0;
  if(spread)template=template.map((path,j)=>{if(j===anchor)return path;const b=bounds([path]),cx=(b.x+b.r)/2,cy=(b.y+b.b)/2,dx=(random()-.5)*spread,dy=(random()-.5)*spread,angle=(random()-.5)*spread,scale=1+(random()-.5)*spread,c=Math.cos(angle),s=Math.sin(angle);return path.map(p=>({x:cx+dx+((p.x-cx)*c-(p.y-cy)*s)*scale,y:cy+dy+((p.x-cx)*s+(p.y-cy)*c)*scale}));});
  return {sample:index,strategy,anchor,template,frame:pose,used:[anchor],strokes:[stroke.map(p=>({...p}))]};
 }
 function next(model,session,input){
  const sample=session.template||model.sigils[session.sample];if(!sample)return null;
  if(input){
   const path=local(input,session.frame),available=sample.map((s,i)=>({i,error:shapeError(path,s)})).filter(r=>!session.used.includes(r.i)).sort((a,b)=>a.error-b.error);
   // A human may supply the next component themselves or add a new flourish.
   // Only a geometrically matching component counts as already completed.
   if(available[0]?.error<.28)session.used.push(available[0].i);
   session.strokes.push(input.map(p=>({...p})));
   if(session.strokes.length>64)session.strokes.splice(1,session.strokes.length-64);
  }
  let index=sample.findIndex((_,i)=>!session.used.includes(i));if(index<0)return null;
  if(session.strategy==='spatial'){const end=local([session.strokes.at(-1).at(-1)],session.frame)[0];let best=Infinity;sample.forEach((s,i)=>{if(session.used.includes(i))return;const d=Math.min(...s.map(p=>distance(p,end)));if(d<best){best=d;index=i;}});}
  const points=world(sample[index],session.frame);session.used.push(index);session.strokes.push(points);return points;
 }
 function rate(model,session,value){if(!session)return;model.scores??=model.sigils.map(()=>[0,0,0]);const row=model.scores[session.sample];if(!row)return;const i=strategyIndex(session.strategy);row[i]=Math.max(-50,Math.min(50,row[i]+value));model.ratings??={accepted:0,rejected:0};model.ratings[value>0?'accepted':'rejected']++;}
 function onLine(point,strokes,radius=4){return strokes.some(s=>s.length===1?distance(point,s[0])<=radius:s.slice(1).some((p,i)=>segmentDistance(point,s[i],p)<=radius));}
 function isTap(points,tolerance=4){return !!points.length&&bounds([points]).size<=tolerance;}
 function validate(raw){
  const fail=()=>{throw Error('Nieprawidłowy model Sigil .siglj.');};
  if(!raw||raw.kind!=='layer-studio-sigil'||raw.version!==1||typeof raw.name!=='string'||!raw.name.trim()||raw.name.length>60||!Array.isArray(raw.sigils)||raw.sigils.length>MAX_SIGILS)fail();
  const sigils=raw.sigils.map(sample=>{if(!Array.isArray(sample)||sample.length<2||sample.length>MAX_STROKES)fail();return sample.map(stroke=>{if(!Array.isArray(stroke)||stroke.length<2||stroke.length>MAX_POINTS)fail();const points=stroke.map(p=>{if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.y)||Math.abs(p.x)>100||Math.abs(p.y)>100)fail();return {x:p.x,y:p.y};});if(!GestureNetwork.resample(points))fail();return points;});});
  if(pointCount(sigils)>POINT_BUDGET)fail();
  const stats=raw.statistics;if(!stats||!Number.isSafeInteger(stats.sigilsTrained)||stats.sigilsTrained<sigils.length||!Number.isSafeInteger(stats.gesturesTrained)||stats.gesturesTrained<sigils.reduce((n,s)=>n+s.length,0))fail();
  const strategy=raw.strategy??'sequence';if(!strategies.some(s=>s.id===strategy))fail();
  const scores=raw.scores??sigils.map(()=>[0,0,0]);if(!Array.isArray(scores)||scores.length!==sigils.length||scores.some(s=>!Array.isArray(s)||s.length!==3||s.some(n=>!Number.isFinite(n)||Math.abs(n)>50)))fail();
  const ratings=raw.ratings??{accepted:0,rejected:0};if(!ratings||!Number.isSafeInteger(ratings.accepted)||ratings.accepted<0||!Number.isSafeInteger(ratings.rejected)||ratings.rejected<0)fail();
  return {kind:raw.kind,version:1,name:raw.name.trim(),strategy,sigils,scores:scores.map(s=>[...s]),ratings:{accepted:ratings.accepted,rejected:ratings.rejected},statistics:{sigilsTrained:stats.sigilsTrained,gesturesTrained:stats.gesturesTrained}};
 }
 root.SigilModel={create,learn,validate,cluster,near,start,next,bounds,strategies,rate,onLine,isTap};
})(globalThis);
