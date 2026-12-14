const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const puppeteer=require(process.env.PUPPETEER_MODULE||'puppeteer');
(async()=>{
 const browser=await puppeteer.launch({headless:true,args:['--disable-accelerated-2d-canvas'],executablePath:process.env.CHROME_PATH||undefined});
 const pid=browser.process().pid;console.log('Opened owned automation browser PID:',pid);
 try{
  const page=await browser.newPage(),errors=[],network=[];
  page.on('pageerror',e=>errors.push(e.message));await page.setViewport({width:1440,height:1000});
  await page.setRequestInterception(true);page.on('request',req=>{if(/^https?:/.test(req.url())){network.push(req.url());req.abort();}else req.continue();});
  await page.goto(pathToFileURL(path.resolve('docs/layer-editor/index.html')).href);
  const baseCount=await page.evaluate(()=>STROKE_PRESETS.length);
  assert.equal(await page.evaluate(()=>currentModel().name),'Meander');
  assert.equal(await page.$eval('#train',el=>el.nextElementSibling.id),'export');
  assert.equal(await page.$eval('#fullscreenTips',el=>el.hidden),true);
  await page.click('#train');assert.equal(await page.$eval('#trainDialog',el=>el.open),true);
  await page.click('#newModel');
  const emitStroke=async(x,y)=>page.evaluate(({x,y})=>{
   const c=$('trainCanvas'),r=c.getBoundingClientRect(),capture=c.setPointerCapture;c.setPointerCapture=()=>{};
   try{for(let i=0;i<=20;i++)c.dispatchEvent(new PointerEvent(i===0?'pointerdown':i===20?'pointerup':'pointermove',{bubbles:true,pointerId:77,button:0,clientX:r.left+(x+i*5)*r.width/800,clientY:r.top+(y+i*.5)*r.height/360}));}finally{c.setPointerCapture=capture;}
  },{x,y});
  await emitStroke(50,90);
  assert.ok(await page.evaluate(()=>pendingTraining&&currentModel().examples.length===1));
  assert.ok(await page.$eval('#trainStatus',e=>/Gest: \d+ px · kontynuacja: \d+ px/.test(e.textContent)));
  assert.ok(await page.evaluate(()=>Math.abs(pendingTraining.prediction.length-Math.hypot(100,10))<1e-8));
  const human=await page.evaluate(()=>Array.from(trainingCtx.getImageData(80,93,1,1).data));
  const firstVariant=await page.evaluate(()=>JSON.stringify(pendingTraining.prediction.path));
  const inputBefore=await page.evaluate(()=>JSON.stringify(pendingTraining.source));
  const inkBefore=await page.evaluate(()=>trainingDrawing.toDataURL());
  const variants=new Set([firstVariant]);
  for(let i=0;i<20;i++){
   if(i===5)await page.click('#rejectStroke');else await page.keyboard.press('Backspace');
   const state=await page.evaluate(()=>({path:JSON.stringify(pendingTraining.prediction.path),attempt:pendingTraining.attempt,rejected:currentModel().rejected,source:JSON.stringify(pendingTraining.source)}));
   assert.equal(state.attempt,i+1);assert.equal(state.rejected,i+1);assert.equal(state.source,inputBefore);
   assert.ok(!variants.has(state.path),'UI repeated a rejected continuation');variants.add(state.path);
  }
  assert.equal(await page.evaluate(()=>trainingDrawing.toDataURL()),inkBefore,'retries changed human ink or baked rejected variants');
  assert.equal(await page.$eval('#rejectStroke',e=>e.disabled),false);
  assert.ok(await page.$eval('#trainStatus',e=>e.textContent.includes('Wariant 21')));
  assert.ok(await page.$eval('#trainStatus',e=>e.textContent.includes('duża różnorodność')));
  assert.deepEqual(await page.evaluate(()=>Array.from(trainingCtx.getImageData(80,93,1,1).data)),human);
  const acceptedPath=await page.evaluate(()=>pendingTraining.prediction.path);
  await page.click('#acceptStroke');assert.equal(await page.evaluate(()=>pendingTraining),null);
  assert.deepEqual(await page.evaluate(source=>StrokeModel.predict(currentModel(),JSON.parse(source)).path,inputBefore),acceptedPath);
  await emitStroke(60,160);
  assert.equal(await page.evaluate(()=>pendingTraining.attempt),0,'new gesture inherited earlier exploration');
  assert.ok(await page.$eval('#trainStatus',e=>e.textContent.includes('blisko gestu')));
  await emitStroke(60,240);
  assert.equal(await page.evaluate(()=>currentModel().accepted),2);
  // Typing Backspace in the name field must not reject the pending proposal.
  await page.focus('#modelName');await page.keyboard.press('Backspace');assert.equal(await page.evaluate(()=>currentModel().rejected),20);
  await page.evaluate(()=>{window.savedModel=null;window.download=(blob,name)=>{window.savedModel={blob,name};};});
  await page.click('#exportModel');const exported=await page.evaluate(async()=>JSON.parse(await savedModel.blob.text()));
  assert.equal(exported.accepted,3);assert.equal(exported.rejected,20);assert.equal(exported.version,2);
  assert.ok(exported.examples.every(e=>Number.isFinite(e.length)&&e.length>=8),'export lost gesture lengths');
  const upload=await page.$('#modelFile');await upload.uploadFile(path.resolve('docs/layer-editor/models/arc.json'));
  await page.waitForFunction(()=>currentModel().name==='Łuk');assert.equal(await page.evaluate(()=>studioModels.length),baseCount+2);
  // Invalid model must not replace the active model or damage the library.
  await page.evaluate(async()=>{const f=new File(['{"format":"bad"}'],'bad.json',{type:'application/json'}),dt=new DataTransfer();dt.items.add(f);$('modelFile').files=dt.files;await $('modelFile').onchange({target:$('modelFile')});});
  assert.equal(await page.evaluate(()=>studioModels.length),baseCount+2);
  assert.ok(await page.$eval('#trainStatus',e=>e.textContent.includes('Błąd importu')));
  if(process.env.TEST_SCREENSHOT)await page.screenshot({path:process.env.TEST_SCREENSHOT});
  await page.click('#closeTrain');
  const main=await page.evaluate(()=>{
   newDocument(320,240);setZoom(1);selection={x:0,y:0,w:240,h:240};$('assist').checked=true;selectTool('brush');
   const r=view.getBoundingClientRect(),capture=view.setPointerCapture;view.setPointerCapture=()=>{};
   try{for(let i=0;i<=20;i++)view.dispatchEvent(new PointerEvent(i===0?'pointerdown':i===20?'pointerup':'pointermove',{bubbles:true,pointerId:80,button:0,clientX:r.left+40+i*5,clientY:r.top+100}));}finally{view.setPointerCapture=capture;}
   flush();const continued=ctx.getImageData(155,102,1,1).data[3],outside=ctx.getImageData(250,102,1,1).data[3];undo();const undone=ctx.getImageData(100,100,1,1).data[3];redo();return {continued,outside,undone,redone:ctx.getImageData(155,102,1,1).data[3]};
  });
  assert.ok(main.continued>0,JSON.stringify(main));assert.equal(main.outside,0);assert.equal(main.undone,0);assert.ok(main.redone>0);
  await page.click('#fullscreen');await page.waitForFunction(()=>!!document.fullscreenElement);
  assert.equal(await page.$eval('#fullscreenTips',e=>e.hidden),false);
  await page.hover('#train');assert.equal(await page.$eval('#studioTooltip',e=>e.hidden),false);
  await page.click('#fullscreenTips');await page.hover('#train');assert.equal(await page.$eval('#studioTooltip',e=>e.hidden),true);
  await page.click('#fullscreenTips');await page.focus('#train');assert.equal(await page.$eval('#studioTooltip',e=>e.hidden),false);
  await page.click('#fullscreen');await page.waitForFunction(()=>!document.fullscreenElement);assert.equal(await page.$eval('#fullscreenTips',e=>e.hidden),true);
  await page.reload();assert.equal(await page.evaluate(()=>studioModels.length),baseCount+2);
  assert.equal(await page.evaluate(i=>studioModels[i].rejected,baseCount),20);assert.equal(await page.evaluate(i=>studioModels[i].accepted,baseCount),3);
  // A fully trained v2 model can exceed the old 256 KB import limit. Its own
  // pretty-printed export must remain importable after hundreds of retries.
  await page.evaluate(async()=>{
   const large=structuredClone(studioModels[STROKE_PRESETS.length]),examples=large.examples;large.name='Full training';
   large.examples=Array.from({length:256},(_,i)=>structuredClone(examples[i%examples.length]));
   const text=JSON.stringify(large,null,2);if(text.length<=256*1024)throw Error('Fixture did not exceed old import limit');
   const dt=new DataTransfer();dt.items.add(new File([text],'full-model.json',{type:'application/json'}));
   $('modelFile').files=dt.files;await $('modelFile').onchange({target:$('modelFile')});
  });
  assert.equal(await page.evaluate(()=>studioModels.length),baseCount+3);assert.equal(await page.evaluate(()=>currentModel().examples.length),256);
  await page.click('#train');
  const priorInk=await page.evaluate(()=>trainingDrawing.toDataURL());
  const priorVotes=await page.evaluate(()=>({accepted:currentModel().accepted,rejected:currentModel().rejected}));
  await emitStroke(290,90);
  // The text field must still accept a literal backslash.
  await page.focus('#modelName');await page.keyboard.press('Backslash');
  assert.ok(await page.evaluate(()=>!!pendingTraining));
  assert.equal(await page.evaluate(()=>currentModel().rejected),priorVotes.rejected);
  await page.focus('#trainCanvas');await page.keyboard.press('Backspace');
  await page.evaluate(()=>{window.cancelledPrediction=pendingTraining.prediction;window.cancelledObservation=pendingTraining.observed;});
  await page.keyboard.press('Backslash');
  assert.equal(await page.evaluate(()=>pendingTraining),null);
  assert.equal(await page.evaluate(()=>trainingDrawing.toDataURL()),priorInk,'cancel did not restore previously accepted ink');
  assert.equal(await page.evaluate(()=>currentModel().accepted),priorVotes.accepted);
  assert.equal(await page.evaluate(()=>currentModel().rejected),priorVotes.rejected+2);
  assert.ok(await page.evaluate(()=>!currentModel().examples.includes(cancelledObservation)));
  assert.ok(await page.evaluate(()=>currentModel().examples.some(e=>e.score===-20&&JSON.stringify(e.path)===JSON.stringify(cancelledPrediction.path))));
  await page.keyboard.press('Backslash'); // key repeat/no active gesture is a no-op
  assert.equal(await page.evaluate(()=>currentModel().rejected),priorVotes.rejected+2);
  assert.equal(await page.$eval('#cancelStroke',e=>e.disabled),true);
  await emitStroke(300,170);await page.click('#cancelStroke');
  assert.equal(await page.evaluate(()=>trainingDrawing.toDataURL()),priorInk);
  assert.equal(await page.evaluate(()=>currentModel().accepted),priorVotes.accepted,'starting after cancellation accepted a cancelled variant');
  // Cancel a live, captured native pointer gesture, then release the mouse.
  const box=await page.$eval('#trainCanvas',el=>{const r=el.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};});
  await page.mouse.move(box.x+400*box.w/800,box.y+230*box.h/360);await page.mouse.down();
  await page.mouse.move(box.x+500*box.w/800,box.y+240*box.h/360,{steps:10});
  await page.keyboard.press('Backslash');await page.mouse.up();
  assert.equal(await page.evaluate(()=>trainingGesture),null);assert.equal(await page.evaluate(()=>pendingTraining),null);
  assert.equal(await page.evaluate(()=>trainingDrawing.toDataURL()),priorInk);
  const finalRejected=priorVotes.rejected+4;
  assert.equal(await page.evaluate(()=>currentModel().rejected),finalRejected);
  await page.evaluate(()=>{window.savedModel=null;window.download=(blob,name)=>{window.savedModel={blob,name};};});
  await page.click('#exportModel');
  const cancelledExport=await page.evaluate(async()=>JSON.parse(await savedModel.blob.text()));
  assert.equal(cancelledExport.rejected,finalRejected);assert.equal(cancelledExport.accepted,priorVotes.accepted);
  assert.ok(cancelledExport.examples.some(e=>e.score===-20));
  await page.click('#closeTrain');
  await page.reload();assert.equal(await page.evaluate(()=>currentModel().rejected),finalRejected);
  await page.setViewport({width:390,height:844});await page.click('#train');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  assert.ok(await page.$eval('#trainCanvas',el=>el.getBoundingClientRect().width<390));
  await page.click('#closeTrain');
  // An existing library must receive the new preset once, retaining its models,
  // current selection and user edits to the newly installed preset.
  // pagehide normally saves the current library; seed the legacy state after it.
  await page.evaluate(()=>{window.addEventListener('pagehide',()=>{const own=StrokeModel.create('Mój zapisany model');own.accepted=9;localStorage.setItem(MODEL_KEY,JSON.stringify({models:[...STROKE_PRESETS.slice(0,3),own],active:3}));},{once:true});});
  await page.reload();
  assert.equal(await page.evaluate(()=>studioModels.length),5);
  assert.equal(await page.evaluate(()=>currentModel().name),'Mój zapisany model');
  assert.equal(await page.evaluate(()=>currentModel().accepted),9);
  assert.equal(await page.evaluate(()=>studioModels.filter(m=>m.name==='Meander').length),1);
  assert.equal(await page.evaluate(()=>studioModels.find(m=>m.name==='Meander').examples.length),256);
  await page.evaluate(()=>{studioModels.find(m=>m.name==='Meander').name='Mój Meander';saveModels();});
  await page.reload();
  assert.equal(await page.evaluate(()=>studioModels.length),5);
  assert.ok(await page.evaluate(()=>studioModels.some(m=>m.name==='Mój Meander')));
  assert.equal(await page.evaluate(()=>studioModels.filter(m=>m.name==='Meander').length),0);
  assert.deepEqual(errors,[]);assert.deepEqual(network,[]);
  console.log('PASS training +/−, strong cancellation by key/button/live pointer, JSON import/export and validation, persistence, assisted brush undo/redo and selection, fullscreen tooltip toggle, mobile, offline');
 }finally{await browser.close();console.log('Closed owned test browser and automation session. PID:',pid);}
})().catch(error=>{console.error(error);process.exitCode=1;});
