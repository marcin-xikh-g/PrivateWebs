const assert=require('node:assert/strict');
require('../docs/layer-editor/stroke-model.js');require('../docs/layer-editor/gesture-network.js');require('../docs/layer-editor/gesture-policy.js');
const C=GestureNetwork,P=GesturePolicy;
assert.equal(C.PARAMETERS,484799);assert.equal(C.GEN.length-1,6);
const source=Array.from({length:81},(_,i)=>({x:i*2,y:15*Math.sin(i/80*Math.PI*2)}));
const figure8=Array.from({length:257},(_,i)=>{const t=(i+.3)/256*Math.PI*2;return {x:100*Math.sin(t),y:70*Math.sin(t*2)};});
const d=C.describe(figure8);assert.equal(d.points.length,64);assert.ok(d.intersections>=1);assert.equal(C.describe(source.map(p=>({x:p.x,y:0}))).intersections,0);
const circle=Array.from({length:129},(_,i)=>({x:100*Math.cos(i/128*Math.PI*2),y:100*Math.sin(i/128*Math.PI*2)}));
assert.ok(C.describe(circle).intersections>=1,'closed loop must count as a self interaction');
const model=P.ensure(StrokeModel.create('Neural')),observation=P.observe(model,source);
assert.equal(model.statistics.gesturesCollected,1);
let p=P.predict(model,source);assert.equal(p.points.length,64);assert.equal(p.context.length,512);
const repeated=P.predict(model,source);assert.notDeepEqual(repeated.path,p.path,'same input always generated the same path');
const initial=model.neural.critic.weights.slice();
for(let i=0;i<4;i++){P.reward(model,p,-1,observation.record);p=P.predict(model,source,{attempt:i+1,anchor:p.path,rejected:[]});assert.equal(P.job(model),null);}
assert.deepEqual(model.neural.critic.weights,initial,'weights changed before the fifth rating');
P.reward(model,p,1,observation.record);const job=P.job(model);assert.equal(job.consumed,5);
const beforeLoss=C.score(model.neural,p.context,p.path),loss=C.train(job.neural,job.rows,3);P.complete(model,job,{neural:job.neural,loss});
assert.notDeepEqual(model.neural.critic.weights,initial);assert.equal(model.statistics.gesturesTrained,1);assert.equal(model.statistics.batchesCompleted,1);assert.equal(model.training.pendingRatings,0);
assert.equal(model.training.recent.length,1);
// Backpropagation must train the hidden layers and reduce a real fitting loss.
const net=C.create(123),ctx=new Array(512).fill(.1),noise=new Array(16).fill(.2),target=new Array(126).fill(.2);
const fitting=()=>C.forward(net.generator,[...ctx,...noise]).output.reduce((s,n,i)=>s+(n-target[i])**2,0)/126;
const fitBefore=fitting(),firstWeight=net.generator.weights[0];for(let i=0;i<100;i++)C.step(net.generator,[...ctx,...noise],target,false,.04);
assert.ok(fitting()<fitBefore*.8,{fitBefore,after:fitting()});assert.notEqual(net.generator.weights[0],firstWeight);
const packed=P.serialize(model),json=JSON.stringify(packed),restored=P.validate(JSON.parse(json));
assert.equal(restored.version,3);assert.equal(restored.statistics.gesturesTrained,1);assert.deepEqual(restored.neural.generator.weights,model.neural.generator.weights);assert.deepEqual(restored.neural.critic.velocity,model.neural.critic.velocity);
assert.ok(json.length<32*1024*1024);
assert.throws(()=>P.validate({...packed,neural:{...packed.neural,generator:{...packed.neural.generator,weights:'bad'}}}));
const invalid=structuredClone(packed);invalid.training.replay[0].context[0]=NaN;assert.throws(()=>P.validate(invalid));
for(let i=0;i<7;i++){const o=P.observe(model,source.map(q=>({x:q.x+i,y:q.y+i})));const x=P.predict(model,source);P.reward(model,x,1,o.record);}
assert.equal(model.training.recent.length,5);
const migrated=P.validate({format:'LayerStudioStrokeModel',version:2,name:'Old',accepted:14,rejected:414,examples:[]});assert.equal(migrated.statistics.gesturesTrained,0);assert.equal(migrated.accepted,14);
console.log('PASS 484799 real parameters, 64-point curves/intersections, five-rating batches, hidden-layer learning, diverse output, recent-five context, JSON weights/data/counters and validation');
// A busy worker must not pull future, not-yet-batched positive ratings into an
// earlier batch merely because the user has already entered more feedback.
const queued=P.ensure(StrokeModel.create('Queue'));
let first=P.observe(queued,source),proposal=P.predict(queued,source);
for(let i=0;i<20;i++)P.reward(queued,proposal,-1,first.record);
for(let i=0;i<3;i++){const o=P.observe(queued,source);P.reward(queued,P.predict(queued,source),1,o.record);}
for(let i=0;i<4;i++){const j=P.job(queued);assert.ok(j.rows.every(r=>r.serial<=5*(i+1)));P.complete(queued,j,{neural:j.neural,loss:{}});}
assert.equal(queued.statistics.gesturesTrained,1);assert.equal(queued.training.pendingRatings,3);assert.equal(P.job(queued),null);
console.log('PASS queued batches never train on later ratings before their five-rating group');
// The 17-point legacy memory and the 64-point network use different terminal
// tangents on curves. Stored feedback must still project onto the same ink.
const curvedPrediction=P.predict(model,figure8.slice(0,200));
const oldDescriptor=StrokeModel.describe(figure8.slice(0,200)),end=figure8[199],cs=Math.cos(oldDescriptor.heading),sn=Math.sin(oldDescriptor.heading);
const projected=C.fromFlat(curvedPrediction.legacy.path).map(q=>({x:end.x+(q.x*cs-q.y*sn)*oldDescriptor.length,y:end.y+(q.x*sn+q.y*cs)*oldDescriptor.length}));
const expected=C.resample(curvedPrediction.points,17).points;
assert.ok(projected.every((q,i)=>Math.hypot(q.x-expected[i].x,q.y-expected[i].y)<1e-7));
console.log('PASS curved feedback remains aligned between legacy and 64-point coordinate frames');
// A proposal must remain a stroke even with untrained or previously noisy
// generator weights: ordered spatial steps, a connected tangent and no jitter.
function assertStroke(prediction,input){
 const ps=prediction.points,segments=ps.slice(1).map((q,i)=>({x:q.x-ps[i].x,y:q.y-ps[i].y}));
 const lengths=segments.map(q=>Math.hypot(q.x,q.y));
 assert.ok(Math.max(...lengths)/Math.min(...lengths)<1.00001,'irregular scatter-like spatial steps');
 const headings=segments.map(q=>Math.atan2(q.y,q.x));
 const turns=headings.slice(1).map((h,i)=>Math.abs(Math.atan2(Math.sin(h-headings[i]),Math.cos(h-headings[i]))));
 assert.ok(Math.max(...turns)<=.500001,'high-frequency zigzag survived stroke decoding');
 const heading=C.describe(input).heading;
 assert.ok(Math.abs(Math.atan2(Math.sin(headings[0]-heading),Math.cos(headings[0]-heading)))<1e-7,'continuation did not follow the source tangent');
 assert.deepEqual(ps[0],input.at(-1));
 const extent=Math.hypot(Math.max(...ps.map(q=>q.x))-Math.min(...ps.map(q=>q.x)),Math.max(...ps.map(q=>q.y))-Math.min(...ps.map(q=>q.y)));
 assert.ok(extent/prediction.continuationLength>.1,'stroke collapsed into a particle-like clump');
}
const originalRandom=Math.random;
function seeded(seed){let state=seed;return ()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};}
try{
 for(let seed=1;seed<=12;seed++)for(const steps of [0,1000]){
  const m=P.ensure(StrokeModel.create('Coherent'));m.neural=C.create(seed);m.neural.generator.steps=steps;m.neural.batches=1000;
  Math.random=seeded(seed);const candidate=P.predict(m,source,{attempt:50,rejected:[]});assertStroke(candidate,source);
 }
 const m=P.ensure(StrokeModel.create('Negative batches'));m.neural=C.create(71);
 Math.random=seeded(12);const before=P.predict(m,source);
 m.neural.batches=1000;Math.random=seeded(12);const after=P.predict(m,source);
 assert.deepEqual(after.path,before.path,'critic-only batches increased the influence of untrained generator points');
}finally{Math.random=originalRandom;}
const loop=C.describe(figure8).normalized.flatMap(p=>[p.x,p.y]);
assert.ok(C.describe(C.fromFlat(C.strokePath(loop,1))).intersections>=1,'coherent decoder erased the figure-eight crossing');
console.log('PASS coherent brush trajectories across noisy weights, smooth source junctions, no critic-only amplification, and preserved loop crossing');
// Sharp turns must be represented explicitly rather than removed by smoothing.
const elbow=[{x:0,y:0},{x:120,y:0},{x:120,y:120}];
const stairs=[{x:0,y:0},{x:80,y:0},{x:80,y:80},{x:160,y:80},{x:160,y:160}];
const acute=[{x:0,y:0},{x:100,y:0},{x:40,y:60}];
assert.equal(C.describe(elbow).corners.length,1);
assert.ok(Math.abs(C.describe(elbow).corners[0].turn-Math.PI/2)<1e-10);
assert.equal(C.describe(stairs).corners.length,3);
assert.equal(C.describe(acute).corners.length,1);
assert.equal(C.describe(C.resample(elbow).points).corners.length,1,'corner lost in the saved 64-point gesture');
assert.equal(C.describe(circle).corners.length,0,'smooth circle misclassified as a corner');
assert.equal(C.describe(source).corners.length,0,'smooth wave misclassified as angular');
const jitter=Array.from({length:64},(_,i)=>({x:i*3,y:i%2?.6:-.6}));
assert.equal(C.describe(jitter).corners.length,0,'dense pointer jitter classified as deliberate corners');
try{
 for(const input of [elbow,stairs,acute])for(let seed=1;seed<=6;seed++){
  const m=P.ensure(StrokeModel.create('Angular'));m.neural=C.create(seed);m.neural.generator.steps=1000;
  Math.random=seeded(seed);const out=P.predict(m,input),corners=C.describe(out.points).corners;
  assert.equal(corners.length,C.describe(input).corners.length,'proposal rounded away a deliberate corner');
  assert.ok(corners.every(p=>Math.abs(p.turn)>.9),'proposal has no visibly sharp turn');
  assert.deepEqual(out.points[0],input.at(-1));
  const stepLengths=out.points.slice(1).map((p,i)=>Math.hypot(p.x-out.points[i].x,p.y-out.points[i].y));
  assert.ok(Math.max(...stepLengths)/Math.min(...stepLengths)<1.00001,'angular stroke has disconnected/scattered steps');
 }
 // An accepted angular gesture remains a style source after it leaves recent
 // history and after a .gestj round trip, using its full stored input features.
 const m=P.ensure(StrokeModel.create('Angular style')),o=P.observe(m,elbow);
 Math.random=seeded(2);P.reward(m,P.predict(m,elbow),1,o.record);m.training.recent=[];m.examples=[];
 const loaded=P.validate(JSON.parse(JSON.stringify(P.serialize(m))));
 Math.random=()=>0;
 assert.ok(C.describe(P.predict(loaded,[{x:0,y:0},{x:140,y:0}]).points).corners.length>=1,'learned angular style was lost from the library');
}finally{Math.random=originalRandom;}
console.log('PASS explicit sharp corners, stair/acute patterns, smooth-curve and jitter discrimination, and angular style across .gestj');
// A mixed gesture keeps curvature between its explicit sharp vertices.
const mixedGesture=Array.from({length:101},(_,i)=>({x:100*Math.sin(i/100*Math.PI/2),y:100*(1-Math.cos(i/100*Math.PI/2))}));mixedGesture.push({x:200,y:100});
assert.equal(C.describe(mixedGesture).corners.length,1);
try{
 const m=P.ensure(StrokeModel.create('Curves and corners'));m.neural=C.create(17);Math.random=seeded(17);
 const out=P.predict(m,mixedGesture),detected=C.describe(out.points).corners;
 assert.equal(detected.length,1);
 const h=out.points.slice(1).map((p,i)=>Math.atan2(p.y-out.points[i].y,p.x-out.points[i].x));
 const away=h.slice(1).reduce((sum,a,i)=>Math.abs((i+1)/63-detected[0].at)>.06?sum+Math.abs(Math.atan2(Math.sin(a-h[i]),Math.cos(a-h[i]))):sum,0);
 assert.ok(away>.2,'angular decoder flattened the curved portions of a mixed gesture');
}finally{Math.random=originalRandom;}
console.log('PASS mixed curved/angular gesture retains its curves and sharp corner');
