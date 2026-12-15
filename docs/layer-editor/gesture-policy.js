/* ML policy around the portable geometric examples. All learning stays local. */
(function(root){
 'use strict';const C=GestureNetwork,MAX_REPLAY=128;
 const numeric=(n,a,b)=>typeof n==='number'&&Number.isFinite(n)&&n>=a&&n<=b;
 const cornerCache=new WeakMap();
 function points(path){return C.fromFlat(path);}
 function describeLegacy(e){if(!e.shape)return null;return C.describe(points(e.shape).map(p=>({x:p.x*(e.length||100),y:p.y*(e.length||100)})));}
 function addStyle(style,summary){style.count++;for(let i=0;i<8;i++){style.sum[i]+=summary[i];style.squares[i]+=summary[i]**2;}}
 function ensure(model){
  model.version=3;
  if(!model.statistics)model.statistics={gesturesCollected:0,gesturesTrained:0,ratingsCollected:0,ratingsUsed:0,batchesCompleted:0,legacyExamples:model.examples.length};
  if(!model.training){
   const style={count:0,sum:new Array(8).fill(0),squares:new Array(8).fill(0)};
   for(const e of model.examples)if(e.score>0){const d=describeLegacy(e);if(d)addStyle(style,d.summary);}
   model.training={batchSize:5,pendingRatings:0,replay:[],recent:[],trainedIds:[],style};
  }return model;
 }
 function network(model){ensure(model);return model.neural||(model.neural=C.create(Math.floor(Math.random()*2147483647)));}
 function record(model,source){ensure(model);const d=C.describe(source);if(!d||d.length<8)return null;return {id:++model.statistics.gesturesCollected,source:d.points.flatMap(p=>[p.x,p.y]),summary:d.summary,accepted:false};}
 function observe(model,source){return {legacy:StrokeModel.observe(model,source),record:record(model,source)};}
 function legacyPath(path){const r=C.resample(points(path),17);return r.points.flatMap(p=>[p.x,p.y]);}
 function rotate(path,angle){const c=Math.cos(angle),s=Math.sin(angle);return points(path).flatMap(p=>[p.x*c-p.y*s,p.x*s+p.y*c]);}
 function cornerStyles(model){
  const last=model.examples.at(-1),recent=model.training.recent.at(-1),cached=cornerCache.get(model);
  if(cached&&cached.last===last&&cached.recent===recent&&cached.accepted===model.accepted&&cached.rejected===model.rejected)return cached.profiles;
  const profiles=[],add=(source,minimum=.4)=>{const d=C.describe(source),corners=d?.corners.filter(p=>Math.abs(p.turn)>=minimum);if(corners?.length)profiles.push(corners);};
  for(const r of model.training.recent.slice().reverse())add(points(r.source));
  for(const r of model.training.replay.slice().reverse())if(r.reward>0&&profiles.length<16)add(Array.from({length:64},(_,i)=>({x:r.context[i*7],y:r.context[i*7+1]})));
  // Old 17-point polylines approximate curves with straight segments. Only
  // their stronger corners are reliable evidence for an angular style.
  for(const e of model.examples.filter(e=>e.score>0).slice().reverse())if(profiles.length<24){if(e.shape)add(points(e.shape),.95);if(e.path)add(points(e.path),.95);}
  cornerCache.set(model,{last,recent,accepted:model.accepted,rejected:model.rejected,profiles});return profiles;
 }
 function predict(model,source,search={}){
  ensure(model);const d=C.describe(source);if(!d||d.length<8)return null;
  const old=StrokeModel.describe(source),rotation=old.heading-d.heading;
  const geoSearch={...search,rejected:(search.rejected||[]).map(p=>legacyPath(rotate(p,-rotation)))};if(search.anchor)geoSearch.anchor=legacyPath(rotate(search.anchor,-rotation));
  const base=StrokeModel.predict(model,source,geoSearch);if(!base)return null;
  const ctx=search.context||C.context(d,model.training.style,model.training.recent),neural=network(model);
  const geometric=C.strokePath(rotate(base.path,rotation),C.length(base.path)),arc=C.arcGuide(d,C.length(geometric)),closing=C.arcGuide(d,C.length(geometric),true);
  const styles=d.corners.length?[]:cornerStyles(model);
  const basePath=arc?C.strokePath(arc.path,C.length(arc.path)):geometric,candidates=[];
  const addCandidate=(path,noise,kind='ml',bonus=0)=>{
   const repetition=(search.rejected||[]).some(p=>p.length===path.length&&p.reduce((s,n,j)=>s+(n-path[j])**2,0)/path.length<.00002);
   if(repetition)return;
   const relations=C.relationFeatures(ctx,path),learned=neural.critic.steps?C.score(neural,ctx,path,relations):.5;
   // The learner can favor crossings and returns. This small prior only
   // discourages accidental tracing over the original line while warming up.
   const overlap=(d.intersections ? .04 : .12)*relations[12];
   const closure=relations[9]<.015&&relations[14]>.15 ? .08 : 0;
   candidates.push({path,noise,kind,relations,score:learned+bonus+closure-overlap});
  };
  if(closing)addCandidate(closing.path,new Array(C.NOISE).fill(0),closing.kind,closing.confidence*.18);
  if(arc)addCandidate(arc.path,new Array(C.NOISE).fill(0),arc.kind,arc.confidence*.08);
  for(let i=0;i<4;i++){
   const corners=d.corners.length?d.corners:(styles.length&&i%2===0?styles[(i+(search.attempt||0))%styles.length]:[]);
   const noise=Array.from({length:C.NOISE},()=>Math.random()*2-1),generated=C.generate(neural,ctx,noise,corners);
   // Critic-only negative batches must not amplify an untrained generator.
   const strength=.08+Math.min(.52,neural.generator.steps/300*.52);
   let mixed=basePath.map((n,j)=>n*(1-strength)+generated[j]*strength);
   // Latent noise also perturbs a smooth curve while the network warms up.
   mixed=mixed.map((n,j)=>{if(j<2)return 0;const t=Math.floor(j/2)/63;return n+Math.sin(t*Math.PI)*(j%2?noise[0]:noise[1])*.025;});
   const desiredLength=C.length(basePath)*(1-strength)+C.length(generated)*strength;
   const breadth=1-Math.exp(-(search.attempt||0)/18),mirror=breadth>.35&&noise[4]<-.3?-1:1;
   const variation={shift:noise[2]*(.035+breadth*.14),scale:(1+noise[3]*(.12+breadth*.35))*mirror};
   const path=corners.length?C.angularPath(mixed,corners,desiredLength,variation):C.strokePath(mixed,desiredLength);
   addCandidate(path,noise);
  }
  if(!candidates.length)candidates.push({path:basePath,noise:new Array(C.NOISE).fill(0),score:.5});
  // Sampling, rather than a fixed argmax, keeps similar gestures varied.
  const weights=candidates.map(p=>Math.exp(p.score*3)),total=weights.reduce((a,b)=>a+b,0);let pick=Math.random()*total,index=0;
  while(index<weights.length-1&&(pick-=weights[index])>0)index++;
  const chosen=candidates[index],cs=Math.cos(d.heading),sn=Math.sin(d.heading),end=source.at(-1),path=chosen.path;
  const generated=points(path).map(p=>({x:end.x+(p.x*cs-p.y*sn)*d.length,y:end.y+(p.x*sn+p.y*cs)*d.length}));
  const lp=legacyPath(rotate(path,-rotation)),tail=points(lp).slice(-2),turn=Math.atan2(tail[1].y-tail[0].y,tail[1].x-tail[0].x);
  const legacy={...base,path:lp,turn,ratio:Math.max(.1,Math.min(1.5,C.length(lp)))};
  return {...base,points:generated,path,continuationLength:C.length(path)*d.length,ratio:C.length(path),legacy,context:ctx,noise:chosen.noise,descriptor:d,source:d.points.flatMap(p=>[p.x,p.y]),score:chosen.score,sourceKind:chosen.kind||'ml',relations:chosen.relations||C.relationFeatures(ctx,path)};
 }
 function reward(model,prediction,value,gestureRecord){
  ensure(model);StrokeModel.reward(model,prediction.legacy||prediction,value);
  const r=gestureRecord||record(model,points(prediction.source));if(!r)return;
  if(value>0&&!r.accepted){r.accepted=true;addStyle(model.training.style,r.summary);model.training.recent.push({id:r.id,summary:r.summary,source:r.source});model.training.recent=model.training.recent.slice(-5);}
  model.statistics.ratingsCollected++;
  model.training.replay.push({serial:model.statistics.ratingsCollected,id:r.id,context:[...prediction.context],noise:[...prediction.noise],path:[...prediction.path],reward:value});
  if(model.training.replay.length>MAX_REPLAY)model.training.replay.shift();
  model.training.pendingRatings=Math.min(MAX_REPLAY,model.training.pendingRatings+1);
 }
 function recordContext(model,source){const d=C.describe(source);if(!d)return;ensure(model);model.training.recent.push({id:0,summary:d.summary,source:d.points.flatMap(p=>[p.x,p.y])});model.training.recent=model.training.recent.slice(-5);}
 function bootstrapRows(model){
  const positives=model.examples.filter(e=>e.score>0&&e.shape&&e.path),negative=model.examples.filter(e=>e.score<0&&e.shape&&e.path).slice(-12),rows=[];
  for(const e of [...positives.slice(-20),...negative]){const d=describeLegacy(e),path=C.normalizePath(e.path);if(d&&path)rows.push({id:0,context:C.context(d,model.training.style,[]),noise:new Array(16).fill(0),path,reward:e.score>0?1:-1});}
  return rows;
 }
 function job(model){
  const neural=network(model);
  if(!neural.bootstrap){const rows=model.statistics.legacyExamples?bootstrapRows(model):[];if(rows.length)return {neural,rows,bootstrap:true,consumed:0};neural.bootstrap=true;}
  const t=model.training;if(t.pendingRatings<5)return null;
  const fresh=t.replay.slice(-t.pendingRatings).slice(0,5),cutoff=fresh[0]?.serial||0;
  const positive=t.replay.filter(r=>r.reward>0&&r.serial<cutoff).slice(-4),rows=[...fresh,...positive];
  return {neural,rows,bootstrap:false,consumed:fresh.length};
 }
 function complete(model,job,result){
  model.neural=result.neural;model.neural.bootstrap=true;model.training.lastLoss=result.loss;
  if(!job.bootstrap){
   model.neural.batches++;model.statistics.batchesCompleted++;model.statistics.ratingsUsed+=job.consumed;model.training.pendingRatings=Math.max(0,model.training.pendingRatings-job.consumed);
   for(const row of job.rows)if(row.id&&!model.training.trainedIds.includes(row.id))model.training.trainedIds.push(row.id);
   model.statistics.gesturesTrained=model.training.trainedIds.length;
  }
 }
 function validate(value){
  if(!value||![1,2,3].includes(value.version))throw Error('Nieprawidłowy format modelu.');
  const model=StrokeModel.validate({...value,version:value.version===1?1:2});ensure(model);
  if(value.version<3)return model;
  const s=value.statistics,t=value.training;
  if(!s||!t||t.batchSize!==5||!numeric(t.pendingRatings,0,MAX_REPLAY)||!Number.isInteger(t.pendingRatings))throw Error('Nieprawidłowe dane treningu.');
  for(const key of Object.keys(model.statistics))if(!Number.isSafeInteger(s[key])||s[key]<0||s[key]>1e9)throw Error('Nieprawidłowy licznik gestów.');
  const vector=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(x=>numeric(x,-1e9,1e9));
  if(!t.style||!Number.isSafeInteger(t.style.count)||t.style.count<0||!vector(t.style.sum,8)||!vector(t.style.squares,8))throw Error('Nieprawidłowy styl.');
  if(!Array.isArray(t.recent)||t.recent.length>5||!t.recent.every(r=>Number.isSafeInteger(r.id)&&r.id>=0&&vector(r.summary,8)&&vector(r.source,128)))throw Error('Nieprawidłowa historia gestów.');
  if(!Array.isArray(t.replay)||t.replay.length>MAX_REPLAY||!t.replay.every(r=>Number.isSafeInteger(r.id)&&r.id>=1&&r.id<=s.gesturesCollected&&Number.isSafeInteger(r.serial)&&r.serial>0&&r.serial<=s.ratingsCollected&&[1,-1,-5].includes(r.reward)&&vector(r.context,512)&&vector(r.noise,16)&&vector(r.path,128)&&C.length(r.path)<=1.501&&C.length(r.path)>.001))throw Error('Nieprawidłowe przykłady treningowe.');
  if(!Array.isArray(t.trainedIds)||t.trainedIds.length>100000||new Set(t.trainedIds).size!==t.trainedIds.length||!t.trainedIds.every(id=>Number.isSafeInteger(id)&&id>0&&id<=s.gesturesCollected)||s.gesturesTrained!==t.trainedIds.length||t.pendingRatings>t.replay.length)throw Error('Nieprawidłowa liczba nauczonych gestów.');
  model.statistics={...s};model.training=structuredClone(t);if(value.neural)model.neural=C.validate(value.neural);
  return model;
 }
 function serialize(model){ensure(model);network(model);return {...model,neural:C.pack(model.neural)};}
 root.GesturePolicy={ensure,network,observe,record,predict,reward,recordContext,job,complete,validate,serialize};
})(globalThis);
