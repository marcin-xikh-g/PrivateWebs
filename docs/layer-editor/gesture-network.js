/* Dependency-free neural kernel; serialized into a local worker for training. */
function createGestureNetwork(){
 'use strict';
 const POINTS=64,CONTEXT=512,NOISE=16,GEN=[528,320,256,192,128,64,126],OLD_CRITIC=[646,192,96,1],CRITIC=[662,192,96,1];
 const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
 const wrap=n=>Math.atan2(Math.sin(n),Math.cos(n));
 function resample(points,count=POINTS){
  if(points.length<2)return null;const p=[points[0]],lengths=[0];
  for(const q of points.slice(1)){const d=Math.hypot(q.x-p.at(-1).x,q.y-p.at(-1).y);if(d>1e-8){lengths.push(lengths.at(-1)+d);p.push(q);}}
  const length=lengths.at(-1);if(length<1e-8)return null;
  const out=[];let j=1;for(let i=0;i<count;i++){const d=length*i/(count-1);while(j<lengths.length-1&&lengths[j]<d)j++;const t=(d-lengths[j-1])/(lengths[j]-lengths[j-1]);out.push({x:p[j-1].x+(p[j].x-p[j-1].x)*t,y:p[j-1].y+(p[j].y-p[j-1].y)*t});}return {points:out,length};
 }
 function fromFlat(v){const p=[];for(let i=0;i<v.length;i+=2)p.push({x:v[i],y:v[i+1]});return p;}
 function crosses(a,b,c,d){
  const cross=(p,q,r)=>(q.x-p.x)*(r.y-p.y)-(q.y-p.y)*(r.x-p.x);
  const on=(p,q,r)=>Math.abs(cross(p,q,r))<1e-10&&r.x>=Math.min(p.x,q.x)-1e-10&&r.x<=Math.max(p.x,q.x)+1e-10&&r.y>=Math.min(p.y,q.y)-1e-10&&r.y<=Math.max(p.y,q.y)+1e-10;
  return (cross(a,b,c)*cross(a,b,d)<0&&cross(c,d,a)*cross(c,d,b)<0)||on(a,b,c)||on(a,b,d)||on(c,d,a)||on(c,d,b);
 }
 function detectCorners(points,headings){
  const turns=headings.map((h,i)=>i?wrap(h-headings[i-1]):0),groups=[];
  // A corner concentrates its turn into a few samples, with stable legs on
  // both sides. A rounded bend or dense alternating noise fails these tests.
  for(let i=1;i<turns.length;i++)if(Math.abs(turns[i])>=.2){
   const last=groups.at(-1);
   if(last&&i-last.end<=2&&Math.sign(turns[i])===last.sign)last.end=i;
   else groups.push({start:i,end:i,sign:Math.sign(turns[i])});
  }
  const result=[];
  for(const g of groups){
   let a=g.start,b=g.end;
   while(a>1&&b-a<4&&turns[a-1]*g.sign>.06)a--;
   while(b<turns.length-1&&b-a<4&&turns[b+1]*g.sign>.06)b++;
   if(a<3||b+3>=points.length||b-a>4)continue;
   const straight=(from,to)=>{let length=0;for(let i=from+1;i<=to;i++)length+=Math.hypot(points[i].x-points[i-1].x,points[i].y-points[i-1].y);return Math.hypot(points[to].x-points[from].x,points[to].y-points[from].y)/Math.max(1e-12,length);};
   if(straight(a-3,a)<.995||straight(b,b+3)<.995)continue;
   const incoming=Math.atan2(points[a].y-points[a-3].y,points[a].x-points[a-3].x),outgoing=Math.atan2(points[b+3].y-points[b].y,points[b+3].x-points[b].x),turn=wrap(outgoing-incoming);
   const peak=Math.max(...turns.slice(a,b+1).map(Math.abs));
   if(Math.abs(turn)<.4||peak/Math.abs(turn)<.32)continue;
   let center=0,weight=0;for(let i=a;i<=b;i++){center+=i*Math.abs(turns[i]);weight+=Math.abs(turns[i]);}
   const at=center/weight/(points.length-1);
   if(result.some(p=>Math.abs(p.at-at)<.055))continue;
   result.push({at,turn,strength:peak});
  }
  return result;
 }
 function describe(points){
  const r=resample(points);if(!r)return null;
  const h=r.points.slice(1).map((p,i)=>Math.atan2(p.y-r.points[i].y,p.x-r.points[i].x)),heading=h.at(-1),cs=Math.cos(heading),sn=Math.sin(heading),origin=r.points[0];
  const normalized=r.points.map(p=>{const x=(p.x-origin.x)/r.length,y=(p.y-origin.y)/r.length;return {x:x*cs+y*sn,y:-x*sn+y*cs};});
  const hits=new Array(POINTS).fill(0);let intersections=0,turn=0,absoluteTurn=0,area=0;
  for(let i=1;i<POINTS;i++){
   if(i>1){const t=wrap(h[i-1]-h[i-2]);turn+=t;absoluteTurn+=Math.abs(t);}
   area+=normalized[i-1].x*normalized[i].y-normalized[i].x*normalized[i-1].y;
   for(let j=i+2;j<POINTS;j++)if(crosses(normalized[i-1],normalized[i],normalized[j-1],normalized[j])){hits[i]++;hits[j]++;intersections++;}
  }
  const features=[];for(let i=0;i<POINTS;i++){const a=i?h[i-1]-heading:h[0]-heading,t=i>1?wrap(h[i-1]-h[i-2])/Math.PI:0;features.push(normalized[i].x,normalized[i].y,Math.cos(a),Math.sin(a),t,Math.min(1,hits[i]/4),i/(POINTS-1));}
  const chord=Math.hypot(normalized.at(-1).x,normalized.at(-1).y);
  const summary=[clamp(Math.log1p(r.length)/10,0,2),chord,clamp(turn/(Math.PI*6),-1,1),Math.min(1,absoluteTurn/(Math.PI*6)),Math.min(1,intersections/16),clamp(area,-1,1),normalized.at(-1).x,normalized.at(-1).y];
  const corners=detectCorners(r.points,h);
  if(corners.length){
   const bounds=[0,...corners.map(p=>Math.round(p.at*(POINTS-1))),POINTS-1];let arc=0,chords=0;
   for(let j=1;j<bounds.length;j++){const a=bounds[j-1],b=bounds[j];chords+=Math.hypot(r.points[b].x-r.points[a].x,r.points[b].y-r.points[a].y);for(let i=a+1;i<=b;i++)arc+=Math.hypot(r.points[i].x-r.points[i-1].x,r.points[i].y-r.points[i-1].y);}
   const bend=clamp((arc-chords)/Math.max(1e-12,arc)*8,0,1);for(const corner of corners)corner.bend=bend;
  }
  return {...r,heading,normalized,features,summary,intersections,corners};
 }
 function context(d,style,recent){
  const out=[...d.features,...d.summary];const count=style.count||0;
  for(let i=0;i<8;i++)out.push(count?style.sum[i]/count:0);
  for(let i=0;i<8;i++){const mean=count?style.sum[i]/count:0;out.push(count?Math.sqrt(Math.max(0,style.squares[i]/count-mean*mean)):0);}
  const selected=recent.slice(-5);for(let i=0;i<5;i++)out.push(...(selected[i]?.summary||new Array(8).fill(0)));
  return out;
 }
 function parameterCount(sizes){return sizes.slice(1).reduce((n,size,i)=>n+(sizes[i]+1)*size,0);}
 function makeNet(sizes,seed){
  const weights=new Float32Array(parameterCount(sizes)),velocity=new Float32Array(weights.length);let at=0,state=seed>>>0;
  const random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
  for(let l=1;l<sizes.length;l++){const scale=Math.sqrt(6/(sizes[l-1]+sizes[l]));for(let j=0;j<sizes[l];j++){for(let k=0;k<sizes[l-1];k++)weights[at++]=(random()*2-1)*scale;weights[at++]=0;}}
  return {sizes:[...sizes],weights,velocity,steps:0};
 }
 function create(seed=7841){return {version:2,generator:makeNet(GEN,seed),critic:makeNet(CRITIC,seed+57),batches:0,bootstrap:false};}
 function forward(net,input,critic=false){
  const values=[Float32Array.from(input)];let offset=0;
  for(let l=1;l<net.sizes.length;l++){
   const n=net.sizes[l-1],m=net.sizes[l],a=values.at(-1),b=new Float32Array(m),last=l===net.sizes.length-1;
   for(let j=0;j<m;j++){let v=0;for(let k=0;k<n;k++)v+=net.weights[offset++]*a[k];v+=net.weights[offset++];b[j]=last?(critic?1/(1+Math.exp(-clamp(v,-30,30))):Math.tanh(v)):(v>=0?v:v*.08);}
   values.push(b);
  }
  return {output:values.at(-1),values};
 }
 function step(net,input,target,critic=false,rate=.003){
  const result=forward(net,input,critic),last=result.output;
  let delta=Float32Array.from(last,(v,i)=>critic?v-target[i]:2*(v-target[i])*(1-v*v)/last.length);
  let offset=net.weights.length;
  for(let l=net.sizes.length-1;l>0;l--){
   const n=net.sizes[l-1],m=net.sizes[l],a=result.values[l-1],start=offset-(n+1)*m,previous=new Float32Array(n);
   for(let j=0;j<m;j++){
    const d=clamp(delta[j],-1,1),base=start+j*(n+1);
    for(let k=0;k<n;k++){const index=base+k,w=net.weights[index];previous[k]+=w*d;const gradient=clamp(d*a[k],-1,1);net.velocity[index]=net.velocity[index]*.85+gradient;net.weights[index]=clamp(w-rate*net.velocity[index],-8,8);}
    const bias=base+n;net.velocity[bias]=net.velocity[bias]*.85+d;net.weights[bias]=clamp(net.weights[bias]-rate*net.velocity[bias],-8,8);
   }
   if(l>1)for(let k=0;k<n;k++)previous[k]*=a[k]>=0?1:.08;
   delta=previous;offset=start;
  }
  net.steps++;return critic?-(target[0]*Math.log(last[0]+1e-7)+(1-target[0])*Math.log(1-last[0]+1e-7)):last.reduce((n,v,i)=>n+(v-target[i])**2,0)/last.length;
 }
 function length(path){let n=0;for(let i=2;i<path.length;i+=2)n+=Math.hypot(path[i]-path[i-2],path[i+1]-path[i-1]);return n;}
 function normalizePath(path){const r=resample(fromFlat(path));if(!r)return null;const p=r.points.flatMap(q=>[q.x-r.points[0].x,q.y-r.points[0].y]),scale=clamp(length(p),.1,1.5)/length(p);return p.map(n=>n*scale);}
 function strokePath(path,targetLength){
  // Dense network coordinates are samples of a trajectory, not independent
  // brush destinations. Project them onto a low-frequency cubic B-spline.
  const raw=fromFlat(path),controls=[],count=9,degree=3;
  for(let k=0;k<count;k++){
   const center=k*(raw.length-1)/(count-1),radius=Math.max(2,(raw.length-1)/(count-1)*.65);let x=0,y=0,total=0;
   for(let j=0;j<raw.length;j++){const d=(j-center)/radius;if(Math.abs(d)>2)continue;const w=Math.exp(-d*d*2);x+=raw[j].x*w;y+=raw[j].y*w;total+=w;}
   controls.push({x:x/total,y:y/total});
  }
  controls[0]={x:0,y:0};
  controls[1]={x:Math.max(1e-6,Math.hypot(controls[1].x,controls[1].y)),y:0};
  controls[count-1]={...raw.at(-1)};
  const knots=Array.from({length:count+degree+1},(_,i)=>i<=degree?0:i>=count?1:(i-degree)/(count-degree));
  const curve=[];
  for(let i=0;i<256;i++){
   const t=i/255;let span=degree;while(span<count-1&&t>=knots[span+1])span++;
   const work=controls.slice(span-degree,span+1).map(p=>({...p}));
   for(let r=1;r<=degree;r++)for(let j=degree;j>=r;j--){const a=knots[span-degree+j],b=knots[span+1+j-r],f=b===a?0:(t-a)/(b-a);work[j]={x:work[j-1].x*(1-f)+work[j].x*f,y:work[j-1].y*(1-f)+work[j].y*f};}
   curve.push(work[degree]);
  }
  const sampled=resample(curve),desired=clamp(targetLength??sampled?.length??.5,.1,1.5),step=desired/(POINTS-1),out=[0,0];let heading=0;
  for(let i=1;i<POINTS;i++){
   if(sampled&&i>1){const a=sampled.points[i-1],b=sampled.points[i],target=Math.atan2(b.y-a.y,b.x-a.x);heading+=clamp(wrap(target-heading),-.5,.5);}
   // Equal spatial steps and bounded tangent changes prevent rapid returns
   // to the same tiny area. The first step follows the human stroke's tangent.
   out.push(out.at(-2)+Math.cos(heading)*step,out.at(-1)+Math.sin(heading)*step);
  }
  return out;
 }
 function angularPath(path,corners,targetLength,variation={}){
  const guide=strokePath(path,targetLength),desired=length(guide),step=desired/(POINTS-1),program=[];
  for(const corner of [...corners].sort((a,b)=>(b.strength||Math.abs(b.turn))-(a.strength||Math.abs(a.turn))).slice(0,6)){
   const index=clamp(Math.round((corner.at+(variation.shift||0))*(POINTS-1)),5,POINTS-6);
   if(program.some(p=>Math.abs(p.index-index)<5))continue;
   program.push({index,turn:clamp(corner.turn*(variation.scale||1),-2.9,2.9)});
  }
  program.sort((a,b)=>a.index-b.index);
  const ps=fromFlat(guide),headings=ps.slice(1).map((p,i)=>Math.atan2(p.y-ps[i].y,p.x-ps[i].x));
  const curvature=Math.max(0,...corners.map(p=>p.bend||0));
  const curveWeight=.06+.94*clamp((curvature-.08)*2.5,0,1);
  const out=[0,0];let heading=0,lastCorner=0,next=0;
  for(let i=1;i<POINTS;i++){
   if(next<program.length&&i===program[next].index+1){heading+=program[next++].turn;lastCorner=i-1;}
   else if(i>1){
    // Curved sections may continue bending between hard vertices. Keep a
    // small stable neighborhood around a vertex so its angle stays sharp.
    const room=Math.min(i-1-lastCorner,(program[next]?.index??POINTS-1)-(i-1)),taper=clamp((room-3)/3,0,1);
    heading+=wrap(headings[i-1]-headings[i-2])*curveWeight*taper;
   }
   out.push(out.at(-2)+Math.cos(heading)*step,out.at(-1)+Math.sin(heading)*step);
  }
  return out;
 }
 function generate(neural,ctx,noise,corners=[]){const raw=[0,0,...Array.from(forward(neural.generator,[...ctx,...noise]).output,v=>v*1.5)];return corners.length?angularPath(raw,corners):strokePath(raw);}
 function candidateSummary(path){const d=describe(fromFlat(path));return d?d.summary:new Array(8).fill(0);}
 function sourceFromContext(ctx){return Array.from({length:POINTS},(_,i)=>({x:ctx[i*7],y:ctx[i*7+1]}));}
 function joinedGesture(ctx,path){const source=sourceFromContext(ctx),end=source.at(-1),tail=fromFlat(path).map(p=>({x:end.x+p.x,y:end.y+p.y}));return {source,tail,whole:[...source,...tail.slice(1)]};}
 function relationFeatures(ctx,path){
  const {source,tail,whole}=joinedGesture(ctx,path),joined=describe(whole),start=source[0],end=tail.at(-1),junction=source.at(-1);let crossings=0,near=0,retraced=0,samples=0;
  const nearest=p=>{
   let best=Infinity,index=0;
   for(let j=1;j<source.length;j++){const a=source[j-1],b=source[j],x=b.x-a.x,y=b.y-a.y,t=clamp(((p.x-a.x)*x+(p.y-a.y)*y)/Math.max(1e-12,x*x+y*y),0,1),d=(p.x-a.x-t*x)**2+(p.y-a.y-t*y)**2;if(d<best){best=d;index=j;}}
   return {distance:Math.sqrt(best),index};
  };
  for(let i=1;i<tail.length;i++)for(let j=1;j<source.length;j++){
   if(i===1&&j===source.length-1)continue;
   if(crosses(tail[i-1],tail[i],source[j-1],source[j]))crossings++;
  }
  for(let i=8;i<tail.length;i+=4){
   const hit=nearest(tail[i]);samples++;
   if(hit.distance<.025){near++;const a=source[hit.index-1],b=source[hit.index],dx=tail[i].x-tail[i-1].x,dy=tail[i].y-tail[i-1].y,sx=b.x-a.x,sy=b.y-a.y,alignment=Math.abs(dx*sx+dy*sy)/Math.max(1e-12,Math.hypot(dx,dy)*Math.hypot(sx,sy));if(alignment>.92)retraced++;}
  }
  const endDistance=Math.hypot(end.x-start.x,end.y-start.y),sourceGap=Math.hypot(junction.x-start.x,junction.y-start.y),first=tail[1],previous=source.at(-2),last=tail.at(-2),dx=end.x-last.x,dy=end.y-last.y,tx=start.x-end.x,ty=start.y-end.y;
  const angle=wrap(Math.atan2(first.y-junction.y,first.x-junction.x)-Math.atan2(junction.y-previous.y,junction.x-previous.x))/Math.PI;
  const approach=endDistance<1e-6?1:clamp((dx*tx+dy*ty)/Math.max(1e-12,Math.hypot(dx,dy)*endDistance),-1,1);
  return [...(joined?.summary||new Array(8).fill(0)),Math.min(1,crossings/8),Math.min(1,endDistance/2),Math.min(1,nearest(end).distance/2),near/Math.max(1,samples),retraced/Math.max(1,samples),angle,clamp(sourceGap-endDistance,-1,1),approach];
 }
 function criticInput(ctx,path,relations=relationFeatures(ctx,path)){return [...ctx,...path.slice(2).map(n=>n/1.5),...candidateSummary(path),...relations];}
 function arcGuide(d,wantedLength=.5,close=false){
  if(d.corners.length)return null;
  const source=d.normalized,mean=source.reduce((a,p)=>({x:a.x+p.x/source.length,y:a.y+p.y/source.length}),{x:0,y:0}),matrix=Array.from({length:3},()=>new Array(4).fill(0));
  for(const p of source){const x=p.x-mean.x,y=p.y-mean.y,row=[2*x,2*y,1],target=x*x+y*y;for(let i=0;i<3;i++){for(let j=0;j<3;j++)matrix[i][j]+=row[i]*row[j];matrix[i][3]+=row[i]*target;}}
  for(let k=0;k<3;k++){
   let pivot=k;for(let i=k+1;i<3;i++)if(Math.abs(matrix[i][k])>Math.abs(matrix[pivot][k]))pivot=i;
   if(Math.abs(matrix[pivot][k])<1e-10)return null;[matrix[k],matrix[pivot]]=[matrix[pivot],matrix[k]];
   const value=matrix[k][k];for(let j=k;j<4;j++)matrix[k][j]/=value;
   for(let i=0;i<3;i++)if(i!==k){const f=matrix[i][k];for(let j=k;j<4;j++)matrix[i][j]-=f*matrix[k][j];}
  }
  const center={x:matrix[0][3]+mean.x,y:matrix[1][3]+mean.y},radius=Math.sqrt(Math.max(0,matrix[2][3]+matrix[0][3]**2+matrix[1][3]**2));
  if(!Number.isFinite(radius)||radius<.05||radius>3)return null;
  const error=Math.sqrt(source.reduce((s,p)=>s+(Math.hypot(p.x-center.x,p.y-center.y)-radius)**2,0)/source.length)/radius;
  let observed=0;for(let i=1;i<source.length;i++)observed+=wrap(Math.atan2(source[i].y-center.y,source[i].x-center.x)-Math.atan2(source[i-1].y-center.y,source[i-1].x-center.x));
  if(error>.045||Math.abs(observed)<Math.PI/3||Math.abs(observed)>Math.PI*2-.08)return null;
  const direction=Math.sign(observed),remaining=Math.PI*2-Math.abs(observed),sweep=direction*(close?remaining:clamp(wantedLength,.1,1.5)/radius),end=source.at(-1),start=source[0],angle=Math.atan2(end.y-center.y,end.x-center.x),initial={x:center.x+radius*Math.cos(angle),y:center.y+radius*Math.sin(angle)};
  if(close&&(remaining*radius<.02||remaining*radius>1.48))return null;
  const path=[];for(let i=0;i<POINTS;i++){const a=angle+sweep*i/(POINTS-1);path.push(center.x+radius*Math.cos(a)-initial.x,center.y+radius*Math.sin(a)-initial.y);}
  if(close){const dx=start.x-end.x-path.at(-2),dy=start.y-end.y-path.at(-1);for(let i=1;i<POINTS;i++){const t=i/(POINTS-1),s=t*t*(3-2*t);path[i*2]+=dx*s;path[i*2+1]+=dy*s;}}
  path[0]=path[1]=0;path[2]=Math.hypot(path[2],path[3]);path[3]=0;
  if(length(path)>1.501||length(path)<.01)return null;
  return {path,kind:close?'source-loop':'source-arc',confidence:1-error/.045};
 }
 function score(neural,ctx,path,relations){return forward(neural.critic,criticInput(ctx,path,relations),true).output[0];}
 function train(neural,rows,epochs=3){
  let generatorLoss=0,criticLoss=0,g=0,c=0;
  for(let epoch=0;epoch<epochs;epoch++)for(const row of rows){
   const target=row.reward>0?1:row.reward===-5?0:.15;
   criticLoss+=step(neural.critic,criticInput(row.context,row.path),[target],true,.003);c++;
   if(row.reward>0){generatorLoss+=step(neural.generator,[...row.context,...row.noise],row.path.slice(2).map(n=>n/1.5),false,.008);g++;}
  }
  return {generatorLoss:generatorLoss/Math.max(1,g),criticLoss:criticLoss/Math.max(1,c),generatorSteps:g,criticSteps:c};
 }
 function toBase64(values){const bytes=new Uint8Array(values.length*4),view=new DataView(bytes.buffer);for(let i=0;i<values.length;i++)view.setFloat32(i*4,values[i],true);let string='';for(let i=0;i<bytes.length;i+=16384)string+=String.fromCharCode(...bytes.subarray(i,i+16384));return btoa(string);}
 function fromBase64(string,count){if(typeof string!=='string'||string.length!==4*Math.ceil(count*4/3))throw Error('Nieprawidłowy rozmiar wag.');const raw=atob(string);if(raw.length!==count*4)throw Error('Nieprawidłowe wagi.');const bytes=Uint8Array.from(raw,c=>c.charCodeAt(0)),view=new DataView(bytes.buffer),out=new Float32Array(count);for(let i=0;i<count;i++){const n=view.getFloat32(i*4,true);if(!Number.isFinite(n)||Math.abs(n)>1e6)throw Error('Nieprawidłowa wartość wagi.');out[i]=n;}return out;}
 function pack(neural){return {...neural,encoding:'float32-le-base64',generator:{...neural.generator,weights:toBase64(neural.generator.weights),velocity:toBase64(neural.generator.velocity)},critic:{...neural.critic,weights:toBase64(neural.critic.weights),velocity:toBase64(neural.critic.velocity)}};}
 function validate(value){
  if(!value||![1,2].includes(value.version)||!Number.isSafeInteger(value.batches)||value.batches<0||typeof value.bootstrap!=='boolean')throw Error('Nieprawidłowa sieć.');
  const out={version:2,batches:value.batches,bootstrap:value.bootstrap};
  for(const [key,sizes]of [['generator',GEN],['critic',value.version===1?OLD_CRITIC:CRITIC]]){
   const v=value[key],count=parameterCount(sizes);if(!v||JSON.stringify(v.sizes)!==JSON.stringify(sizes)||!Number.isSafeInteger(v.steps)||v.steps<0)throw Error('Nieprawidłowa architektura sieci.');
   const read=x=>{if(typeof x==='string')return fromBase64(x,count);if(!(x instanceof Float32Array)||x.length!==count||!x.every(n=>Number.isFinite(n)&&Math.abs(n)<1e6))throw Error('Nieprawidłowe wagi sieci.');return new Float32Array(x);};
   out[key]={sizes:[...sizes],steps:v.steps,weights:read(v.weights),velocity:read(v.velocity)};
  }
  if(value.version===1){
   const old=out.critic,n=CRITIC[0],m=CRITIC[1],oldN=OLD_CRITIC[0],oldEnd=(oldN+1)*m,newEnd=(n+1)*m;
   for(const key of ['weights','velocity']){const next=new Float32Array(parameterCount(CRITIC));for(let j=0;j<m;j++){next.set(old[key].subarray(j*(oldN+1),j*(oldN+1)+oldN),j*(n+1));next[j*(n+1)+n]=old[key][j*(oldN+1)+oldN];}next.set(old[key].subarray(oldEnd),newEnd);old[key]=next;}
   old.sizes=[...CRITIC];
  }
  return out;
 }
 return {POINTS,CONTEXT,NOISE,GEN,CRITIC,PARAMETERS:parameterCount(GEN)+parameterCount(CRITIC),resample,describe,fromFlat,context,create,forward,step,length,normalizePath,strokePath,angularPath,generate,score,train,pack,validate,criticInput,joinedGesture,relationFeatures,arcGuide};
}
globalThis.createGestureNetwork=createGestureNetwork;
globalThis.GestureNetwork=createGestureNetwork();
