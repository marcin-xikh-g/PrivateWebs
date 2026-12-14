/* Small local, example-based policy. No network, runtime dependencies or opaque weights. */
(function(root){
'use strict';
const FORMAT='LayerStudioStrokeModel', LIMIT=256;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const angle=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
function resample(points,count=17){
  const clean=points.filter((p,i)=>!i||Math.hypot(p.x-points[i-1].x,p.y-points[i-1].y)>.01);
  if(clean.length<2)return null;
  const lengths=[0];for(let i=1;i<clean.length;i++)lengths.push(lengths[i-1]+Math.hypot(clean[i].x-clean[i-1].x,clean[i].y-clean[i-1].y));
  const length=lengths.at(-1);if(length<8)return null;
  const out=[];let j=1;
  for(let i=0;i<count;i++){const d=length*i/(count-1);while(j<clean.length-1&&lengths[j]<d)j++;const t=(d-lengths[j-1])/(lengths[j]-lengths[j-1]);out.push({x:clean[j-1].x+(clean[j].x-clean[j-1].x)*t,y:clean[j-1].y+(clean[j].y-clean[j-1].y)*t});}
  return {points:out,length};
}
function describe(points){
  const r=resample(points);if(!r)return null;
  const headings=r.points.slice(1).map((p,i)=>Math.atan2(p.y-r.points[i].y,p.x-r.points[i].x));
  let turn=0;for(let i=1;i<headings.length;i++)turn+=angle(headings[i-1],headings[i]);
  const chord=Math.hypot(r.points.at(-1).x-r.points[0].x,r.points.at(-1).y-r.points[0].y);
  return {...r,heading:headings.at(-1),feature:[clamp(turn,-Math.PI,Math.PI),clamp(chord/r.length,0,1)]};
}
function create(name){return {format:FORMAT,version:1,name:String(name).slice(0,60)||'Mój model',accepted:0,rejected:0,examples:[]};}
function validate(v){
  const number=(n,a,b)=>typeof n==='number'&&Number.isFinite(n)&&n>=a&&n<=b;
  if(!v||v.format!==FORMAT||v.version!==1||typeof v.name!=='string'||!v.name.trim()||v.name.length>60||!Array.isArray(v.examples)||v.examples.length>LIMIT||![v.accepted,v.rejected].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=1e9))throw Error('Nieprawidłowy format modelu.');
  const out=create(v.name);out.accepted=v.accepted;out.rejected=v.rejected;
  for(const e of v.examples){if(!e||!Array.isArray(e.feature)||e.feature.length!==2||!number(e.feature[0],-Math.PI,Math.PI)||!number(e.feature[1],0,1)||!number(e.turn,-Math.PI,Math.PI)||!number(e.ratio,.1,1.5)||!number(e.score,-20,20))throw Error('Nieprawidłowe parametry modelu.');out.examples.push({feature:[...e.feature],turn:e.turn,ratio:e.ratio,score:e.score});}
  return out;
}
function append(model,e){if(model.examples.length>=LIMIT)model.examples.shift();model.examples.push(e);}
// Supervised examples come from a human stroke: its first half is the context,
// the second half supplies the target continuation, independent of model output.
function observe(model,points){
  const r=resample(points,33);if(!r||r.length<16)return;
  const a=describe(r.points.slice(0,17)),b=describe(r.points.slice(16));if(!a||!b)return;
  append(model,{feature:a.feature,turn:clamp(angle(a.heading,b.heading),-Math.PI,Math.PI),ratio:.5,score:1});
}
function predict(model,points){
  const d=describe(points);if(!d)return null;
  let best=null,cost=Infinity;
  for(const e of model.examples){const c=(e.feature[0]-d.feature[0])**2+4*(e.feature[1]-d.feature[1])**2-.18*e.score;if(c<cost){cost=c;best=e;}}
  const e=best||{feature:d.feature,turn:d.feature[0]*.5,ratio:.5,score:0};
  const length=clamp(d.length*e.ratio,8,180),steps=Math.max(8,Math.ceil(length/3));
  let p={...points.at(-1)};const generated=[p];
  for(let i=1;i<=steps;i++){const h=d.heading+e.turn*i/steps;p={x:p.x+Math.cos(h)*length/steps,y:p.y+Math.sin(h)*length/steps};generated.push(p);}
  return {points:generated,example:best,feature:d.feature,turn:e.turn,ratio:e.ratio};
}
function reward(model,prediction,value){
  if(value!==1&&value!==-1)throw Error('Nieprawidłowa ocena.');
  if(prediction.example&&model.examples.includes(prediction.example))prediction.example.score=clamp(prediction.example.score+value*2,-20,20);
  else append(model,{feature:prediction.feature,turn:prediction.turn,ratio:prediction.ratio,score:value*2});
  model[value>0?'accepted':'rejected']++;
}
root.StrokeModel={create,validate,observe,predict,reward,describe};
})(globalThis);
