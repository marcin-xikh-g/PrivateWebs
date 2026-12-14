/* Local example-based policy: whole-stroke shapes and editable continuation paths. */
(function(root){
'use strict';
const FORMAT='LayerStudioStrokeModel', LIMIT=256, COUNT=17;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const angle=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
function resample(points,count=COUNT){
  const clean=points.filter((p,i)=>!i||Math.hypot(p.x-points[i-1].x,p.y-points[i-1].y)>.01);
  if(clean.length<2)return null;
  const lengths=[0];for(let i=1;i<clean.length;i++)lengths.push(lengths[i-1]+Math.hypot(clean[i].x-clean[i-1].x,clean[i].y-clean[i-1].y));
  const length=lengths.at(-1);if(length<8)return null;
  const out=[];let j=1;
  for(let i=0;i<count;i++){const d=length*i/(count-1);while(j<clean.length-1&&lengths[j]<d)j++;const t=(d-lengths[j-1])/(lengths[j]-lengths[j-1]);out.push({x:clean[j-1].x+(clean[j].x-clean[j-1].x)*t,y:clean[j-1].y+(clean[j].y-clean[j-1].y)*t});}
  return {points:out,length};
}
function localPath(points,origin,heading,length){
  const c=Math.cos(heading),s=Math.sin(heading);
  return points.flatMap(p=>{const x=(p.x-origin.x)/length,y=(p.y-origin.y)/length;return [x*c+y*s,-x*s+y*c];});
}
function describe(points){
  const r=resample(points);if(!r)return null;
  const headings=r.points.slice(1).map((p,i)=>Math.atan2(p.y-r.points[i].y,p.x-r.points[i].x));
  let turn=0;for(let i=1;i<headings.length;i++)turn+=angle(headings[i-1],headings[i]);
  const chord=Math.hypot(r.points.at(-1).x-r.points[0].x,r.points.at(-1).y-r.points[0].y);
  // Retain every resampled point in drawing order, normalized for translation,
  // rotation and scale. Physical arc length remains a separate context feature.
  // The terminal heading is only the coordinate frame.
  return {...r,headings,heading:headings.at(-1),shape:localPath(r.points,r.points[0],headings.at(-1),r.length),feature:[clamp(turn,-Math.PI,Math.PI),clamp(chord/r.length,0,1)]};
}
function create(name){return {format:FORMAT,version:2,name:String(name).trim().slice(0,60)||'Mój model',accepted:0,rejected:0,examples:[]};}
function validate(v){
  const number=(n,a,b)=>typeof n==='number'&&Number.isFinite(n)&&n>=a&&n<=b;
  const vector=(a,bound)=>Array.isArray(a)&&a.length===COUNT*2&&a.every(n=>number(n,-bound,bound));
  if(!v||v.format!==FORMAT||![1,2].includes(v.version)||typeof v.name!=='string'||!v.name.trim()||v.name.length>60||!Array.isArray(v.examples)||v.examples.length>LIMIT||![v.accepted,v.rejected].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=1e9))throw Error('Nieprawidłowy format modelu.');
  const out=create(v.name);out.accepted=v.accepted;out.rejected=v.rejected;
  for(const e of v.examples){
    if(!e||!Array.isArray(e.feature)||e.feature.length!==2||!number(e.feature[0],-Math.PI,Math.PI)||!number(e.feature[1],0,1)||!number(e.turn,-Math.PI,Math.PI)||!number(e.ratio,.1,1.5)||!number(e.score,-20,20))throw Error('Nieprawidłowe parametry modelu.');
    const item={feature:[...e.feature],turn:e.turn,ratio:e.ratio,score:e.score};
    if(v.version===2){
      if(e.length!==undefined){if(!number(e.length,8,1e9))throw Error('Nieprawidłowa długość gestu.');item.length=e.length;}
      if(e.shape!==undefined){if(!vector(e.shape,1.001))throw Error('Nieprawidłowy kształt śladu.');item.shape=[...e.shape];}
      if(e.path!==undefined){if(!vector(e.path,1.501)||Math.hypot(e.path[0],e.path[1])>1e-6)throw Error('Nieprawidłowa kontynuacja.');
        let length=0;for(let i=2;i<e.path.length;i+=2)length+=Math.hypot(e.path[i]-e.path[i-2],e.path[i+1]-e.path[i-1]);
        if(length<.01||length>1.501)throw Error('Nieprawidłowa długość kontynuacji.');item.path=[...e.path];}
    }
    out.examples.push(item);
  }
  return out;
}
function append(model,e){if(model.examples.length>=LIMIT)model.examples.shift();model.examples.push(e);return e;}
// Learn the actual target path, including the order of bends, from a human stroke.
function observe(model,points){
  const r=resample(points,33);if(!r||r.length<16)return;
  const a=describe(r.points.slice(0,17)),b=describe(r.points.slice(16));if(!a||!b)return;
  let path=localPath(b.points,a.points.at(-1),a.heading,a.length);
  const length=pathLength(path);if(length>1.5)path=path.map(n=>n*1.5/length);
  return append(model,{feature:a.feature,shape:a.shape,length:a.length,path,turn:clamp(angle(a.heading,b.heading),-Math.PI,Math.PI),ratio:clamp(pathLength(path),.1,1.5),score:1});
}
function distance(a,b){let sum=0;for(let i=0;i<a.length;i++)sum+=(a[i]-b[i])**2;return sum/a.length;}
function lengthCost(e,d){return e.length===undefined?.35:1.5*Math.log(d.length/e.length)**2;}
function sameLength(a,b){return a!==undefined&&b!==undefined&&Math.abs(Math.log(a/b))<.01;}
function contextCost(e,d){return (e.shape?distance(e.shape,d.shape)*30:(e.feature[0]-d.feature[0])**2+4*(e.feature[1]-d.feature[1])**2+.35)+lengthCost(e,d);}
function arcPath(turn,ratio){
  const path=[0,0];let x=0,y=0;
  for(let i=1;i<COUNT;i++){const h=turn*i/(COUNT-1);x+=Math.cos(h)*ratio/(COUNT-1);y+=Math.sin(h)*ratio/(COUNT-1);path.push(x,y);}return path;
}
// Extrapolate the sequence of turns over the whole stroke, rather than reducing
// an S, a wave and a line with the same final heading to one circular arc.
function patternPath(d){
  const turns=d.headings.slice(1).map((h,i)=>angle(d.headings[i],h));
  let heading=0,x=0,y=0;const path=[0,0];
  for(let i=1;i<COUNT;i++){heading+=clamp(turns[(i-1)%turns.length],-.65,.65);x+=Math.cos(heading)*.5/(COUNT-1);y+=Math.sin(heading)*.5/(COUNT-1);path.push(x,y);}return path;
}
function pathOf(e){return e.path||arcPath(e.turn,e.ratio);}
function isRejected(path,rejected){return rejected.some(p=>distance(path,p)<.00004);}
function penalty(model,d,path){
  let result=0;
  for(const e of model.examples)if(e.score<0){const context=Math.exp(-contextCost(e,d)*2),similarity=Math.exp(-distance(path,pathOf(e))*300);result+=context*similarity*(-e.score)*.25;}
  return result;
}
// Exploration depends only on rejections of THIS gesture, never global scores.
// Early retries stay near its original path; continued rejection opens up
// independent arcs, S curves, loops, hooks and waves with continuous parameters.
function exploration(attempt){return 1-Math.exp(-Math.max(0,attempt)/18);}
function mutate(path,index,attempt){
  const fraction=n=>n-Math.floor(n),depth=exploration(attempt);
  const rotation=(fraction(index*.61803398875)*2-1)*Math.PI*(.08+depth);
  const turn=(fraction(index*.75487766625)*2-1)*Math.PI*(.15+depth*3);
  const wave=(fraction(index*.73205080757)*2-1)*(.08+depth*2.8);
  const frequency=1+fraction(index*.2360679775)*2.5*depth;
  const family=attempt<5?0:index%6;
  const baseLength=pathLength(path),f=fraction(index*.41421356237);
  const length=clamp(baseLength*(.8+f*.4)*(1-depth)+(.1+f*1.4)*depth,.1,1.5);
  const result=[0,0];
  for(let i=1;i<COUNT;i++){
    const t=(i-1)/(COUNT-2),blend=t*t*(3-2*t);
    const dx=path[i*2]-path[(i-1)*2],dy=path[i*2+1]-path[(i-1)*2+1];
    let heading;
    if(family===0)heading=Math.atan2(dy,dx)+rotation*blend+wave*Math.sin(t*Math.PI*frequency);
    else if(family===1)heading=turn*t+rotation*blend;
    else if(family===2)heading=wave*Math.sin(t*Math.PI*2*frequency)+rotation*blend;
    else if(family===3)heading=Math.sign(turn||1)*Math.PI*(.5+depth*2.5)*t+wave*Math.sin(t*Math.PI*2);
    else if(family===4)heading=turn*Math.sin(t*Math.PI*.75)+rotation*blend;
    else heading=wave*Math.tanh(3*Math.sin(t*Math.PI*2*frequency))+turn*t;
    // Alternative profiles blend out of the original path as search broadens.
    if(family)heading=Math.atan2(dy,dx)*(1-depth)+heading*depth;
    const step=length/(COUNT-1);
    result.push(result.at(-2)+Math.cos(heading)*step,result.at(-1)+Math.sin(heading)*step);
  }
  return result;
}
function novelty(path,rejected,anchor){
  // Compare both the shape and its length so that search cannot get variety
  // merely by shortening the same arc over and over.
  const length=pathLength(path),shape=path.map(n=>n/length);
  let nearest=Infinity;
  for(const previous of [anchor,...rejected.slice(-48)]){
    const otherLength=pathLength(previous),other=previous.map(n=>n/otherLength);
    nearest=Math.min(nearest,Math.sqrt(distance(shape,other))+.2*Math.abs(Math.log(length/otherLength)));
  }
  return nearest;
}
function predict(model,points,search={}){
  const d=describe(points);if(!d)return null;
  const rejected=search.rejected||[],attempt=search.attempt||0;
  const candidates=model.examples.filter(e=>e.score>=0).map(e=>({path:pathOf(e),example:e,cost:contextCost(e,d)-.12*e.score-(e.score>0&&e.shape&&distance(e.shape,d.shape)<1e-8&&sameLength(e.length,d.length)?10000:0)}));
  candidates.push({path:patternPath(d),example:null,cost:.6});
  const ranked=candidates.map(c=>({...c,cost:c.cost+penalty(model,d,c.path)})).sort((a,b)=>a.cost-b.cost);
  let best=ranked.find(c=>!isRejected(c.path,rejected));
  if(attempt){
    const anchor=search.anchor||ranked[0].path,depth=exploration(attempt);
    const variants=[];
    for(let i=1;i<=28;i++){
      const path=mutate(anchor,(attempt-1)*28+i,attempt);
      if(!isRejected(path,rejected))variants.push({path,example:null,cost:.4+penalty(model,d,path)-depth*2*novelty(path,rejected,anchor)});
    }
    variants.sort((a,b)=>a.cost-b.cost);
    if(variants.length&&(!best||variants[0].cost<best.cost||attempt>=4))best=variants[0];
  }
  if(!best)best={path:mutate(patternPath(d),attempt*28+29,attempt),example:null};
  const path=best.path,scale=d.length,c=Math.cos(d.heading),s=Math.sin(d.heading),end=points.at(-1);
  const generated=[];for(let i=0;i<path.length;i+=2)generated.push({x:end.x+(path[i]*c-path[i+1]*s)*scale,y:end.y+(path[i]*s+path[i+1]*c)*scale});
  const tail=generated.at(-1),prev=generated.at(-2);
  return {points:generated,example:best.example,feature:d.feature,shape:d.shape,length:d.length,continuationLength:pathLength(path)*scale,path:[...path],turn:angle(d.heading,Math.atan2(tail.y-prev.y,tail.x-prev.x)),ratio:clamp(pathLength(path),.1,1.5)};
}
function pathLength(path){let n=0;for(let i=2;i<path.length;i+=2)n+=Math.hypot(path[i]-path[i-2],path[i+1]-path[i-1]);return n;}
function reward(model,prediction,value){
  if(![1,-1,-5].includes(value))throw Error('Nieprawidłowa ocena.');
  // Store feedback against the full input shape AND the exact proposed path.
  // An accepted variation becomes a reusable example for the complete stroke.
  const exact=model.examples.find(e=>e.shape&&e.path&&sameLength(e.length,prediction.length)&&distance(e.shape,prediction.shape)<1e-8&&distance(e.path,prediction.path)<1e-8);
  if(exact)exact.score=value===-5?-20:clamp(exact.score+value*4,-20,20);
  else append(model,{feature:[...prediction.feature],shape:[...prediction.shape],length:prediction.length,path:[...prediction.path],turn:prediction.turn,ratio:prediction.ratio,score:value*4});
  if(prediction.example&&prediction.example!==exact&&sameLength(prediction.example.length,prediction.length)&&model.examples.includes(prediction.example))prediction.example.score=value===-5?-20:clamp(prediction.example.score+value,-20,20);
  model[value>0?'accepted':'rejected']++;
}
root.StrokeModel={create,validate,observe,predict,reward,describe};
})(globalThis);
