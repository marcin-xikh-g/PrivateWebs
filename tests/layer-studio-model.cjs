const assert=require('node:assert/strict');
require('../docs/layer-editor/stroke-model.js');
require('../docs/layer-editor/stroke-models.js');
const fs=require('node:fs');
for(const name of ['straight','arc','gesture'])assert.deepEqual(StrokeModel.validate(JSON.parse(fs.readFileSync(`docs/layer-editor/models/${name}.json`))),STROKE_PRESETS[['straight','arc','gesture'].indexOf(name)]);
const points=Array.from({length:41},(_,i)=>({x:i*3,y:i*i*.05}));
const model=StrokeModel.create('Test');
assert.equal(StrokeModel.predict(model,[{x:0,y:0}]),null);
StrokeModel.observe(model,points);assert.equal(model.examples.length,1);
const prediction=StrokeModel.predict(model,points),score=prediction.example.score;
StrokeModel.reward(model,prediction,-1);assert.equal(model.rejected,1);assert.ok(prediction.example.score<score);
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
// Matching uses the whole shape in a coordinate frame independent of pose/scale.
const transformed=waveA.map(p=>({x:500-p.y*2,y:100+p.x*2}));
assert.deepEqual(StrokeModel.predict(restored,transformed).path,proposal.path);
const legacy=StrokeModel.validate({format:'LayerStudioStrokeModel',version:1,name:'Legacy',accepted:3,rejected:2,examples:[{feature:[0,1],turn:.2,ratio:.5,score:1}]});
assert.equal(legacy.version,2);assert.equal(legacy.accepted,3);assert.ok(StrokeModel.predict(legacy,points));
assert.throws(()=>StrokeModel.validate({...restored,examples:[{...restored.examples[0],shape:[0,1]}]}));
assert.throws(()=>StrokeModel.validate({...restored,examples:[{...restored.examples[0],path:Array(34).fill(0)}]}));
console.log('PASS whole-stroke distinction, 100 evolving retries, accepted-path recall, pose invariance, JSON v1 migration and v2 validation');
