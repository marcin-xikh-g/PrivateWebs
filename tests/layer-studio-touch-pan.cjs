/* Native two-finger touch input via Chrome DevTools, plus mouse navigation.
 * Uses PUPPETEER_MODULE / CHROME_PATH like the other optional browser tests.
 */
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const puppeteer=require(process.env.PUPPETEER_MODULE||'puppeteer');
(async()=>{
 const browser=await puppeteer.launch({headless:true,args:['--disable-accelerated-2d-canvas'],executablePath:process.env.CHROME_PATH||undefined});
 const pid=browser.process().pid;console.log('Opened owned touch-test browser PID:',pid);
 try{
  const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.setViewport({width:1024,height:768,deviceScaleFactor:1,hasTouch:true,isMobile:true});
  await page.goto(pathToFileURL(path.resolve('docs/layer-editor/index.html')).href);
  await page.evaluate(()=>{newDocument(1600,1200);setZoom(1);allPanelsHidden=true;drawPanels();$('assist').checked=false;selectTool('brush');viewport.scrollLeft=300;viewport.scrollTop=200;});
  const client=await page.createCDPSession();
  const touch=async(type,points)=>{await client.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(p=>({...p,radiusX:7,radiusY:7,force:1}))});await page.evaluate(()=>new Promise(requestAnimationFrame));};
  const ink=()=>page.evaluate(()=>selected().c.toDataURL());
  const position=()=>page.evaluate(()=>({x:viewport.scrollLeft,y:viewport.scrollTop}));
  const checkDelta=async(before,x,y)=>{const after=await position();assert.ok(Math.abs(after.x-before.x-x)<2,JSON.stringify({before,after,x}));assert.ok(Math.abs(after.y-before.y-y)<2,JSON.stringify({before,after,y}));};
  const empty=await ink(),start=await position();
  let a={id:11,x:360,y:300},b={id:22,x:480,y:310};
  await touch('touchStart',[a]);a={...a,x:375,y:310};await touch('touchMove',[a]);
  assert.notEqual(await ink(),empty,'single-finger ink did not appear');
  await touch('touchStart',[a,b]);assert.equal(await ink(),empty,'second finger left stray ink');
  a={...a,x:335,y:270};b={...b,x:440,y:270};await touch('touchMove',[a,b]);await checkDelta(start,40,40);
  assert.equal(await ink(),empty);assert.equal(await page.evaluate(()=>history.length),0);
  // Lifting one finger must not resume painting or cause a scroll jump.
  const beforeLift=await position();await touch('touchEnd',[a]);b={...b,x:410,y:250};await touch('touchMove',[b]);
  await checkDelta(beforeLift,0,0);assert.equal(await ink(),empty);await touch('touchEnd',[]);
  assert.equal(await page.evaluate(()=>viewport.classList.contains('panning')),false);
  a={id:33,x:360,y:350};await touch('touchStart',[a]);a={...a,x:430,y:350};await touch('touchMove',[a]);await touch('touchEnd',[]);
  const painted=await ink();assert.notEqual(painted,empty);assert.equal(await page.evaluate(()=>history.length),1);
  console.log('PASS native two-finger pan, rollback, one-finger latch, next gesture draws');
  // A discrete tool can have committed before the second touch: undo that
  // transaction while retaining older pixels and the previous redo history.
  await page.evaluate(()=>{selectTool('fill');$('color').value='#2468ac';});
  const fillOrigin=await position();a={id:41,x:370,y:300};b={id:42,x:490,y:300};
  await touch('touchStart',[a]);assert.notEqual(await ink(),painted);
  await touch('touchStart',[a,b]);assert.equal(await ink(),painted,'fill was not rolled back');
  assert.equal(await page.evaluate(()=>history.length),1);
  a={...a,x:350,y:280};b={...b,x:470,y:280};await touch('touchMove',[a,b]);await checkDelta(fillOrigin,20,20);
  // Adding a third finger, or changing the active pair, must rebase the center.
  let c={id:43,x:580,y:320};const beforeThird=await position();await touch('touchStart',[a,b,c]);await checkDelta(beforeThird,0,0);
  await touch('touchEnd',[a]);await checkDelta(beforeThird,0,0);
  b={...b,x:b.x-12,y:b.y-12};c={...c,x:c.x-12,y:c.y-12};await touch('touchMove',[b,c]);await checkDelta(beforeThird,12,12);
  await touch('touchCancel',[]);assert.equal(await ink(),painted);assert.equal(await page.evaluate(()=>viewport.classList.contains('panning')),false);
  console.log('PASS fill transaction rollback, third-finger rebasing and touchcancel cleanup');
  // Both fingers may start in viewport padding rather than on the canvas.
  await page.evaluate(()=>{newDocument(1600,1200);setZoom(1);selectTool('brush');viewport.scrollLeft=0;viewport.scrollTop=0;});
  const top=await page.$eval('#viewport',e=>e.getBoundingClientRect().top);
  a={id:51,x:20,y:top+20};b={id:52,x:300,y:top+180};const paddingOrigin=await position();
  await touch('touchStart',[a]);await touch('touchStart',[a,b]);a={...a,x:10,y:a.y-10};b={...b,x:290,y:b.y-10};await touch('touchMove',[a,b]);
  await checkDelta(paddingOrigin,10,10);await touch('touchEnd',[]);
  assert.equal(await page.evaluate(()=>history.length),0);
  // Desktop panning still uses middle mouse or Space + drag.
  await page.evaluate(()=>{viewport.scrollLeft=250;viewport.scrollTop=200;});
  const beforeMouse=await position();await page.mouse.move(500,400);await page.mouse.down({button:'middle'});await page.mouse.move(460,360,{steps:5});await page.mouse.up({button:'middle'});await checkDelta(beforeMouse,40,40);
  const beforeSpace=await position();await page.keyboard.down('Space');await page.mouse.move(500,400);await page.mouse.down();await page.mouse.move(470,380,{steps:5});await page.mouse.up();await page.keyboard.up('Space');await checkDelta(beforeSpace,30,20);
  assert.equal(await page.evaluate(()=>history.length),0);assert.equal(await page.evaluate(()=>!gesture&&!viewDrag),true);
  // An attached keyboard must not route touch through the mouse drag handler.
  const withKeyboard=await position();await page.keyboard.down('Space');
  a={id:61,x:400,y:300};b={id:62,x:520,y:300};
  await touch('touchStart',[a]);await touch('touchStart',[a,b]);
  a={...a,x:385,y:285};b={...b,x:505,y:285};await touch('touchMove',[a,b]);
  await touch('touchEnd',[]);await page.keyboard.up('Space');await checkDelta(withKeyboard,15,15);
  assert.equal(await page.evaluate(()=>!gesture&&!viewDrag),true);
  assert.deepEqual(errors,[]);console.log('PASS padding touches, middle mouse and Space panning preserved; no JS errors');
 }finally{await browser.close();console.log('Closed owned touch-test browser and automation session. PID:',pid);}
})().catch(error=>{console.error(error);process.exitCode=1;});
