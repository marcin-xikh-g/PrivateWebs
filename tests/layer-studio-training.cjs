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
  assert.deepEqual(await page.evaluate(()=>Array.from(trainingCtx.getImageData(80,93,1,1).data)),human);
  const acceptedPath=await page.evaluate(()=>pendingTraining.prediction.path);
  await page.click('#acceptStroke');assert.equal(await page.evaluate(()=>pendingTraining),null);
  assert.deepEqual(await page.evaluate(source=>StrokeModel.predict(currentModel(),JSON.parse(source)).path,inputBefore),acceptedPath);
  await emitStroke(60,160);await emitStroke(60,240);
  assert.equal(await page.evaluate(()=>currentModel().accepted),2);
  // Typing Backspace in the name field must not reject the pending proposal.
  await page.focus('#modelName');await page.keyboard.press('Backspace');assert.equal(await page.evaluate(()=>currentModel().rejected),20);
  await page.evaluate(()=>{window.savedModel=null;window.download=(blob,name)=>{window.savedModel={blob,name};};});
  await page.click('#exportModel');const exported=await page.evaluate(async()=>JSON.parse(await savedModel.blob.text()));
  assert.equal(exported.accepted,3);assert.equal(exported.rejected,20);assert.equal(exported.version,2);
  assert.ok(exported.examples.every(e=>Number.isFinite(e.length)&&e.length>=8),'export lost gesture lengths');
  const upload=await page.$('#modelFile');await upload.uploadFile(path.resolve('docs/layer-editor/models/arc.json'));
  await page.waitForFunction(()=>currentModel().name==='Łuk');assert.equal(await page.evaluate(()=>studioModels.length),5);
  // Invalid model must not replace the active model or damage the library.
  await page.evaluate(async()=>{const f=new File(['{"format":"bad"}'],'bad.json',{type:'application/json'}),dt=new DataTransfer();dt.items.add(f);$('modelFile').files=dt.files;await $('modelFile').onchange({target:$('modelFile')});});
  assert.equal(await page.evaluate(()=>studioModels.length),5);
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
  await page.reload();assert.equal(await page.evaluate(()=>studioModels.length),5);
  assert.equal(await page.evaluate(()=>studioModels[3].rejected),20);assert.equal(await page.evaluate(()=>studioModels[3].accepted),3);
  // A fully trained v2 model can exceed the old 256 KB import limit. Its own
  // pretty-printed export must remain importable after hundreds of retries.
  await page.evaluate(async()=>{
   const large=structuredClone(studioModels[3]),examples=large.examples;large.name='Full training';
   large.examples=Array.from({length:256},(_,i)=>structuredClone(examples[i%examples.length]));
   const text=JSON.stringify(large,null,2);if(text.length<=256*1024)throw Error('Fixture did not exceed old import limit');
   const dt=new DataTransfer();dt.items.add(new File([text],'full-model.json',{type:'application/json'}));
   $('modelFile').files=dt.files;await $('modelFile').onchange({target:$('modelFile')});
  });
  assert.equal(await page.evaluate(()=>studioModels.length),6);assert.equal(await page.evaluate(()=>currentModel().examples.length),256);
  await page.setViewport({width:390,height:844});await page.click('#train');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  assert.ok(await page.$eval('#trainCanvas',el=>el.getBoundingClientRect().width<390));
  assert.deepEqual(errors,[]);assert.deepEqual(network,[]);
  console.log('PASS training +/−, JSON import/export and validation, persistence, assisted brush undo/redo and selection, fullscreen tooltip toggle, mobile, offline');
 }finally{await browser.close();console.log('Closed owned test browser and automation session. PID:',pid);}
})().catch(error=>{console.error(error);process.exitCode=1;});
