const assert=require('node:assert/strict');
require('../docs/layer-editor/stroke-model.js');
require('../docs/layer-editor/stroke-models.js');
const fs=require('node:fs');
for(const [index,name] of ['straight','arc','gesture','meander'].entries())assert.deepEqual(StrokeModel.validate(JSON.parse(fs.readFileSync(`docs/layer-editor/models/${name}.json`))),STROKE_PRESETS[index]);
const meander=STROKE_PRESETS.find(m=>m.name==='Meander');
assert.equal(meander.examples.length,256);assert.equal(meander.accepted,14);assert.equal(meander.rejected,414);
assert.ok(meander.examples.some(e=>e.score>0)&&meander.examples.some(e=>e.score<0));
const points=Array.from({length:41},(_,i)=>({x:i*3,y:i*i*.05}));
const model=StrokeModel.create('Test');
assert.equal(StrokeModel.predict(model,[{x:0,y:0}]),null);
StrokeModel.observe(model,points);assert.equal(model.examples.length,1);
const prediction=StrokeModel.predict(model,points);
StrokeModel.reward(model,prediction,-1);assert.equal(model.rejected,1);assert.ok(model.examples.some(e=>e.score<0&&e.length===prediction.length));
StrokeModel.reward(model,prediction,1);assert.equal(model.accepted,1);
assert.deepEqual(StrokeModel.validate(JSON.parse(JSON.stringify(model))),model);
assert.throws(()=>StrokeModel.validate({...model,examples:[{...model.examples[0],turn:Infinity}]}));
assert.throws(()=>StrokeModel.validate({...model,examples:[{...model.examples[0],feature:[0]}]}));
for(let i=0;i<300;i++)StrokeModel.observe(model,points);assert.equal(model.examples.length,256);
const a=StrokeModel.predict(STROKE_PRESETS[0],points),b=StrokeModel.predict(STROKE_PRESETS[1],points);assert.notDeepEqual(a.points,b.points);
console.log('PASS model: pretrained JSON parity, learning, rewards, validation, memory bound, different predictions');
// Shapes with equal total turn and terminal heading, but different bend order.
const waveA=Array.from({length:97},(_,i)=>({x:i*3,y:i<16||i>80?0:20*Math.sin((i-16)/64*Math.PI*2)**3}));
const waveB=waveA.map(p=>({x:p.x,y:-p.y}));
const da=StrokeModel.describe(waveA),db=StrokeModel.describe(waveB);
assert.notDeepEqual(da.shape,db.shape);
assert.ok(Math.abs(da.heading-db.heading)<1e-12);
assert.ok(da.feature.every((n,i)=>Math.abs(n-db.feature[i])<1e-12),'legacy two-number descriptors should be indistinguishable');
const learned=StrokeModel.create('Full path');
const predA=StrokeModel.predict(learned,waveA);
assert.notDeepEqual(predA.path,StrokeModel.predict(learned,waveB).path,'whole-stroke fallback must distinguish bend order too');
StrokeModel.reward(learned,predA,1);
// Teach the other whole-stroke shape a visibly different multi-bend trajectory.
const sessionB={attempt:7,rejected:[],anchor:StrokeModel.predict(learned,waveB).path};
const predB=StrokeModel.predict(learned,waveB,sessionB);
StrokeModel.reward(learned,predB,1);
assert.deepEqual(StrokeModel.predict(learned,waveA).path,predA.path);
assert.deepEqual(StrokeModel.predict(learned,waveB).path,predB.path);
assert.notDeepEqual(predA.path,predB.path);
// Rejection must explore a stable input, retain the origin, and not loop through presets.
const retryModel=StrokeModel.create('Retry'),session={attempt:0,rejected:[]};
let proposal=StrokeModel.predict(retryModel,waveA);session.anchor=proposal.path;
const variants=new Set();
for(let i=0;i<100;i++){
 variants.add(JSON.stringify(proposal.path.map(n=>+n.toFixed(5))));
 StrokeModel.reward(retryModel,proposal,-1);session.rejected.push(proposal.path);session.attempt++;
 const next=StrokeModel.predict(retryModel,waveA,session);
 assert.notDeepEqual(next.path,proposal.path,'rejection repeated prior proposal at '+i);
 assert.deepEqual(next.points[0],waveA.at(-1));
 assert.ok(next.points.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)));
 proposal=next;
}
assert.equal(variants.size,100);
assert.equal(retryModel.rejected,100);
StrokeModel.reward(retryModel,proposal,1);
const restored=StrokeModel.validate(JSON.parse(JSON.stringify(retryModel)));
assert.deepEqual(StrokeModel.predict(restored,waveA).path,proposal.path,'accepted retry must survive JSON round trip');
// Position and rotation remain invariant; scale is a separate learned feature.
const transformed=waveA.map(p=>({x:500-p.y,y:100+p.x}));
assert.deepEqual(StrokeModel.predict(restored,transformed).path,proposal.path);
const legacy=StrokeModel.validate({format:'LayerStudioStrokeModel',version:1,name:'Legacy',accepted:3,rejected:2,examples:[{feature:[0,1],turn:.2,ratio:.5,score:1}]});
assert.equal(legacy.version,2);assert.equal(legacy.accepted,3);assert.ok(StrokeModel.predict(legacy,points));
assert.throws(()=>StrokeModel.validate({...restored,examples:[{...restored.examples[0],shape:[0,1]}]}));
assert.throws(()=>StrokeModel.validate({...restored,examples:[{...restored.examples[0],path:Array(34).fill(0)}]}));
console.log('PASS whole-stroke distinction, 100 evolving retries, accepted-path recall, pose invariance, JSON v1 migration and v2 validation');
// Teach identical shapes at different physical lengths different continuations.
const lengthsModel=StrokeModel.create('Lengths');
const short=waveA.map(p=>({x:p.x*.25,y:p.y*.25})),long=waveA.map(p=>({x:p.x*2,y:p.y*2}));
const shortPrediction=StrokeModel.predict(lengthsModel,short);StrokeModel.reward(lengthsModel,shortPrediction,1);
const shortScore=lengthsModel.examples[0].score;
const longInitial=StrokeModel.predict(lengthsModel,long);StrokeModel.reward(lengthsModel,longInitial,-1);
assert.equal(lengthsModel.examples[0].score,shortScore,'long-stroke rejection changed the short-stroke score');
const longPrediction=StrokeModel.predict(lengthsModel,long,{attempt:7,anchor:longInitial.path,rejected:[longInitial.path]});
StrokeModel.reward(lengthsModel,longPrediction,1);
const lengthsLoaded=StrokeModel.validate(JSON.parse(JSON.stringify(lengthsModel)));
assert.deepEqual(StrokeModel.predict(lengthsLoaded,short).path,shortPrediction.path);
assert.deepEqual(StrokeModel.predict(lengthsLoaded,long).path,longPrediction.path);
assert.notDeepEqual(shortPrediction.path,longPrediction.path);
assert.ok(lengthsLoaded.examples.every(e=>Number.isFinite(e.length)&&e.length>=8));
// A long gesture's continuation scales by its learned ratio, without a 180px cap.
const fallback=StrokeModel.create('Proportional');
const shortOut=StrokeModel.predict(fallback,short),longOut=StrokeModel.predict(fallback,long);
assert.ok(longOut.continuationLength>180);
assert.ok(Math.abs(longOut.continuationLength/shortOut.continuationLength-8)<1e-10);
const drawnLength=ps=>ps.slice(1).reduce((n,p,i)=>n+Math.hypot(p.x-ps[i].x,p.y-ps[i].y),0);
assert.ok(Math.abs(drawnLength(longOut.points)-longOut.continuationLength)<1e-8);
assert.ok(StrokeModel.describe(waveA).length>Math.hypot(waveA.at(-1).x-waveA[0].x,waveA.at(-1).y-waveA[0].y),'length must follow the path');
// Earlier v2 JSON omitted length: preserve its examples and learn length on new feedback.
const oldV2=structuredClone(lengthsLoaded);oldV2.examples.forEach(e=>delete e.length);
const migratedV2=StrokeModel.validate(oldV2);assert.equal(migratedV2.examples.length,oldV2.examples.length);
assert.ok(StrokeModel.predict(migratedV2,long));
assert.throws(()=>StrokeModel.validate({...lengthsLoaded,examples:[{...lengthsLoaded.examples[0],length:-1}]}));
assert.throws(()=>StrokeModel.validate({...lengthsLoaded,examples:[{...lengthsLoaded.examples[0],length:Infinity}]}));
console.log('PASS length-specific learning and rejection, proportional continuation beyond 180px, arc length, JSON length persistence and backward compatibility');
// Strong cancellation is one rejection with a larger penalty, even for a
// previously highly-rated exact continuation.
const strongModel=StrokeModel.create('Strong rejection'),strongPrediction=StrokeModel.predict(strongModel,points);
for(let i=0;i<6;i++)StrokeModel.reward(strongModel,strongPrediction,1);
assert.equal(strongModel.examples[0].score,20);
StrokeModel.reward(strongModel,strongPrediction,-5);
assert.equal(strongModel.examples[0].score,-20);assert.equal(strongModel.rejected,1);
assert.deepEqual(StrokeModel.validate(JSON.parse(JSON.stringify(strongModel))),strongModel);
assert.throws(()=>StrokeModel.reward(strongModel,strongPrediction,-2));
console.log('PASS strong downscore floors the weight, counts one rejection and persists in JSON');
// Repeated rejection of one gesture must broaden actual geometry and length,
// beyond merely assigning unique floating-point coordinates to similar arcs.
for(const curved of [false,true]){
 const input=Array.from({length:41},(_,i)=>({x:i*3,y:curved?30*Math.sin(i/40*Math.PI*2):0}));
 const m=StrokeModel.create('Diversity'),search={attempt:0,rejected:[]};let p=StrokeModel.predict(m,input);search.anchor=p.path;
 const proposals=[];
 for(let attempt=1;attempt<=80;attempt++){
  StrokeModel.reward(m,p,-1);search.rejected.push(p.path);search.attempt=attempt;
  p=StrokeModel.predict(m,input,search);proposals.push(p);
 }
 const spread=list=>{
  let sum=0,pairs=0;
  for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++){
   const a=list[i],b=list[j];sum+=Math.sqrt(a.path.reduce((n,x,k)=>n+(x/a.ratio-b.path[k]/b.ratio)**2,0)/a.path.length);pairs++;
  }
  return sum/pairs;
 };
 const early=proposals.slice(0,5),late=proposals.slice(40);
 assert.ok(spread(late)>spread(early)*1.2,'late shapes insufficiently diverse: '+curved);
 assert.ok(Math.max(...late.map(p=>p.ratio))/Math.min(...late.map(p=>p.ratio))>5,'late lengths insufficiently varied');
 assert.ok(late.filter(p=>p.path.at(-2)<0).length>=5,'late search never explores returns');
 assert.ok(late.some(p=>p.path.at(-1)>0)&&late.some(p=>p.path.at(-1)<0),'late search must explore both sides');
 // A new gesture's search is local despite a high global rejection count.
 const freshInput=input.map(p=>({x:p.x+15,y:p.y+20}));
 const fresh=StrokeModel.predict(m,freshInput),withoutHistory=StrokeModel.predict(m,freshInput,{attempt:0,rejected:[],anchor:proposals.at(-1).path});
 assert.deepEqual(fresh.path,withoutHistory.path);
 StrokeModel.reward(m,p,1);
 assert.deepEqual(StrokeModel.predict(StrokeModel.validate(JSON.parse(JSON.stringify(m))),input).path,p.path,'broad variant failed to learn');
}
console.log('PASS repeated rejection broadens shape/length/direction for one gesture; fresh search resets and broad variants remain learnable');
