const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const puppeteer=require(process.env.PUPPETEER_MODULE||'puppeteer');
(async()=>{
 const browser=await puppeteer.launch({headless:true,args:['--disable-accelerated-2d-canvas'],executablePath:process.env.CHROME_PATH||undefined});
 console.log('Opened owned automation browser PID:',browser.process().pid);
 try{
  const page=await browser.newPage(),errors=[],network=[];
  page.on('pageerror',e=>errors.push(e.message));await page.setViewport({width:1440,height:1000});
  await page.setRequestInterception(true);page.on('request',req=>{if(/^https?:/.test(req.url())){network.push(req.url());req.abort();}else req.continue();});
  await page.goto(pathToFileURL(path.resolve('docs/layer-editor/index.html')).href);
  await page.waitForFunction(()=>modelsReady&&sigilModelsReady);
  const gestureName=await page.evaluate(()=>currentModel().name);
  const emit=async(id,points,cancel=false)=>page.evaluate(({id,points,cancel})=>{
   const c=$(id),r=c.getBoundingClientRect(),width=id==='canvas'?W:800,height=id==='canvas'?H:360,capture=c.setPointerCapture;c.setPointerCapture=()=>{};
   try{points.forEach((p,i)=>c.dispatchEvent(new PointerEvent(i===0?'pointerdown':i===points.length-1?(cancel?'pointercancel':'pointerup'):'pointermove',{bubbles:true,pointerId:77,button:0,clientX:r.left+p.x*r.width/width,clientY:r.top+p.y*r.height/height})));}finally{c.setPointerCapture=capture;}
  },{id,points,cancel});
  const shapes=[[{x:100,y:90},{x:200,y:90}],[{x:150,y:60},{x:150,y:150}],[{x:110,y:130},{x:140,y:155},{x:180,y:125}],[{x:100,y:170},{x:200,y:170}]];
  await page.click('#train');await page.select('#trainMode','sigil');
  assert.equal(await page.$eval('#gestureTrainingPane',el=>el.hidden),true);
  await page.click('#newSigilModel');await page.$eval('#sigilModelName',el=>el.value='Runes');await page.click('#renameSigilModel');
  // Real mouse input exercises capture and completion as well as synthetic paths.
  const rect=await page.$eval('#sigilCanvas',c=>{const r=c.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};});
  await page.mouse.move(rect.x+100*rect.w/800,rect.y+90*rect.h/360);await page.mouse.down();await page.mouse.move(rect.x+200*rect.w/800,rect.y+90*rect.h/360,{steps:10});await page.mouse.up();
  for(const s of shapes.slice(1))await emit('sigilCanvas',s);
  await emit('sigilCanvas',[{x:650,y:270},{x:730,y:310}]);
  assert.equal(await page.evaluate(()=>sigilDraft.length),5);
  assert.deepEqual(await page.evaluate(()=>currentSigilModel().statistics),{sigilsTrained:0,gesturesTrained:0},'drawing alone must not train');
  assert.ok(await page.$eval('#sigilStatus',e=>e.textContent.includes('pomijane odległe: 1')));
  if(process.env.TEST_SIGIL_SCREENSHOT)await page.screenshot({path:process.env.TEST_SIGIL_SCREENSHOT});
  await page.click('#acceptSigil');
  assert.deepEqual(await page.evaluate(()=>currentSigilModel().statistics),{sigilsTrained:1,gesturesTrained:4});
  assert.equal(await page.evaluate(()=>sigilDraft.length),0);
  assert.deepEqual(await page.evaluate(()=>({count:sigilTrial.count,paths:sigilTrial.paths.length,used:sigilTrial.session.used.length})),{count:4,paths:4,used:4});
  const seed=await page.evaluate(()=>JSON.stringify(sigilTrial.seed));let prior=await page.evaluate(()=>JSON.stringify(sigilTrial.paths));
  for(let i=0;i<5;i++){await page.keyboard.press('Backspace');const variant=await page.evaluate(()=>JSON.stringify(sigilTrial.paths));assert.notEqual(variant,prior);prior=variant;assert.equal(await page.evaluate(()=>sigilTrial.paths.length),4);assert.equal(await page.evaluate(()=>JSON.stringify(sigilTrial.seed)),seed);}
  assert.equal(await page.evaluate(()=>currentSigilModel().ratings.rejected),5);
  await page.select('#sigilTrainStrategy','spatial');assert.equal(await page.$eval('#sigilBrushStrategy',e=>e.value),'spatial');
  await page.select('#sigilTrainStrategy','style');assert.equal(await page.evaluate(()=>sigilTrial.paths.length),4);
  if(process.env.TEST_SIGIL_TRIAL_SCREENSHOT)await page.screenshot({path:process.env.TEST_SIGIL_TRIAL_SCREENSHOT});
  await page.focus('#sigilCanvas');await page.keyboard.press('\\');assert.equal(await page.evaluate(()=>sigilTrial),null);assert.equal(await page.evaluate(()=>currentSigilModel().ratings.rejected),6);
  // Starting fresh accepts the proposal once and removes every preview stroke.
  await page.evaluate(()=>{sigilTrial={model:currentSigilModel(),seed:[{x:100,y:90},{x:200,y:90}],anchor:0,count:4,sampleIndex:0,attempt:0,paths:[]};generateSigilTrial();});
  await emit('sigilCanvas',shapes[0]);await emit('sigilCanvas',shapes[1],true);
  assert.equal(await page.evaluate(()=>sigilTrial),null);assert.equal(await page.evaluate(()=>currentSigilModel().ratings.accepted),1);
  assert.equal(await page.evaluate(()=>sigilDraft.length),1,'cancelled stroke was learned');
  await page.keyboard.press('Backspace');assert.equal(await page.evaluate(()=>sigilDraft.length),0);
  await page.select('#trainMode','gesture');assert.equal(await page.$eval('#sigilTrainingPane',e=>e.hidden),true);
  await page.select('#trainMode','sigil');
  await page.evaluate(()=>{window.savedSigil=null;window.download=(blob,name)=>{window.savedSigil={blob,name};};});
  await page.click('#exportSigilModel');await page.waitForFunction(()=>window.savedSigil);
  const exported=await page.evaluate(async()=>({name:savedSigil.name,model:JSON.parse(await savedSigil.blob.text())}));
  assert.equal(exported.name,'layer-studio-sigil.siglj');assert.equal(exported.model.kind,'layer-studio-sigil');assert.equal(exported.model.statistics.gesturesTrained,4);
  assert.equal(exported.model.strategy,'style');assert.equal(exported.model.ratings.rejected,6);
  await page.evaluate(async model=>{model.name='Imported sigil';const dt=new DataTransfer();dt.items.add(new File([JSON.stringify(model)],'runes.siglj',{type:'application/json'}));$('sigilModelFile').files=dt.files;await $('sigilModelFile').onchange({target:$('sigilModelFile')});},exported.model);
  assert.equal(await page.evaluate(()=>currentSigilModel().name),'Imported sigil');
  const count=await page.evaluate(()=>sigilModels.length);
  await page.evaluate(async()=>{const dt=new DataTransfer();dt.items.add(new File(['{"kind":"wrong"}'],'wrong.siglj'));$('sigilModelFile').files=dt.files;await $('sigilModelFile').onchange({target:$('sigilModelFile')});});
  assert.equal(await page.evaluate(()=>sigilModels.length),count);assert.ok(await page.$eval('#sigilStatus',e=>e.textContent.includes('Błąd importu')));
  await page.evaluate(async()=>{await saveModels();await saveSigilModels();});
  await page.reload();await page.waitForFunction(()=>modelsReady&&sigilModelsReady);
  assert.equal(await page.evaluate(()=>currentSigilModel().name),'Imported sigil');assert.equal(await page.evaluate(()=>currentModel().name),gestureName,'sigil saving overwrote continuation library');
  assert.equal(await page.$eval('#sigilBrushStrategy',e=>e.value),'style');await page.select('#sigilBrushStrategy','sequence');
  // Sigil assistance shares the original brush/history/selection implementation.
  await page.evaluate(()=>{newDocument(1024,768);$('size').value=$('sizeNum').value=4;$('assist').checked=true;$('sigilAssist').checked=true;$('sigilAssist').dispatchEvent(new Event('change',{bubbles:true}));});
  assert.equal(await page.$eval('#assist',e=>e.checked),false);
  await emit('canvas',shapes[0]);
  assert.equal(await page.evaluate(()=>history.length),1);
  assert.deepEqual(await page.evaluate(()=>sigilSession.sequence.used),[0,1]);
  const hasInk=async(x,y)=>page.evaluate(({x,y})=>selected().c.getContext('2d').getImageData(x,y,1,1).data[3]>0,{x,y});
  assert.ok(await hasInk(150,75),'separate second component was not painted');
  await page.evaluate(()=>{$('size').value=$('sizeNum').value=40;});
  await emit('canvas',[{x:125,y:90},{x:125,y:90}]);
  assert.deepEqual(await page.evaluate(()=>sigilSession.sequence.used),[0,1,2]);assert.equal(await hasInk(125,102),false,'trigger dot must leave no paint');
  assert.equal(await page.evaluate(()=>sigilSession.sequence.strokes.length),3,'trigger dot became a learned/completed component');
  await emit('canvas',[{x:125,y:90},{x:125,y:90}]);assert.deepEqual(await page.evaluate(()=>sigilSession.sequence.used),[0,1,2,3]);
  const completed=await page.evaluate(()=>({ink:selected().c.toDataURL(),undo:history.length}));await emit('canvas',[{x:125,y:90},{x:125,y:90}]);assert.equal(await page.evaluate(()=>selected().c.toDataURL()),completed.ink);assert.equal(await page.evaluate(()=>history.length),completed.undo,'ignored dot on completed sigil created an empty undo');
  await page.evaluate(()=>{newDocument(1024,768);$('size').value=$('sizeNum').value=4;});await emit('canvas',shapes[0]);
  const combined=await page.evaluate(()=>selected().c.toDataURL());await page.evaluate(()=>undo());assert.equal(await hasInk(150,75),false);await page.evaluate(()=>redo());assert.equal(await page.evaluate(()=>selected().c.toDataURL()),combined);
  // Undo/redo restoration invalidates the remembered sequence before new ink.
  await emit('canvas',shapes[0]);assert.deepEqual(await page.evaluate(()=>sigilSession.sequence.used),[0,1]);
  await emit('canvas',shapes[2]);assert.deepEqual(await page.evaluate(()=>sigilSession.sequence.used),[0,1,2,3]);assert.ok(await hasInk(160,170));
  await emit('canvas',[{x:600,y:450},{x:700,y:450}]);assert.deepEqual(await page.evaluate(()=>sigilSession.sequence.used),[0,1]);assert.ok(await hasInk(650,435),'distant gesture did not start new sigil');
  await page.evaluate(()=>newDocument(1024,768));await emit('canvas',shapes[0]);await emit('canvas',[{x:600,y:450},{x:700,y:450}]);await emit('canvas',[{x:125,y:90},{x:125,y:90}]);
  assert.deepEqual(await page.evaluate(()=>sigilSession.sequence.used),[0,1,2],'dot on an older nearby sigil failed to resume it');
  await page.evaluate(()=>resetSigilSession());await emit('canvas',[{x:125,y:90},{x:125,y:90}]);assert.ok(await page.evaluate(()=>sigilSession&&sigilSession.sequence.strokes[0].length===2),'existing raster ink did not seed a sigil');
  await page.evaluate(()=>{newDocument(1024,768);selection={x:95,y:80,w:110,h:20};});
  await emit('canvas',shapes[0]);assert.equal(await hasInk(150,75),false,'generated stroke escaped selection');assert.ok(await hasInk(150,85));
  await page.evaluate(()=>{newDocument(1024,768);selected().locked=true;});await emit('canvas',shapes[0]);assert.equal(await page.evaluate(()=>history.length),0);
  await page.setViewport({width:430,height:860,isMobile:true,hasTouch:true});await page.click('#train');await page.select('#trainMode','sigil');
  assert.ok(await page.$eval('#sigilCanvas',e=>e.getBoundingClientRect().width<430));
  await page.$eval('#sigilCanvas',c=>c.scrollIntoView({block:'center'}));
  const touchRect=await page.$eval('#sigilCanvas',c=>{const r=c.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};});
  const cdp=await page.createCDPSession();
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:touchRect.x+100*touchRect.w/800,y:touchRect.y+90*touchRect.h/360,id:1}]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:touchRect.x+200*touchRect.w/800,y:touchRect.y+90*touchRect.h/360,id:1}]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  assert.equal(await page.evaluate(()=>sigilDraft.length),1,'native tablet touch did not draw a sigil stroke');
  assert.deepEqual(errors,[]);assert.deepEqual(network,[]);
  console.log('PASS Sigil UI: strategies, counted trials, evolving retries, cancel/new draft, ratings, .siglj persistence, dot trigger without ink/history pollution, older/raster sigils, undo/redo, selection, locked layer, native tablet and offline.');
 }finally{await browser.close();console.log('Closed owned automation browser.');}
})().catch(error=>{console.error(error);process.exitCode=1;});
