/* Correctness test, not a latency benchmark. Uses the same optional Puppeteer
 * installation / PUPPETEER_MODULE / CHROME_PATH as the variants test.
 * Run from repo root: node tests/layer-studio-dirty-rect.cjs
 */
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const path = require('node:path');
const puppeteer = require(process.env.PUPPETEER_MODULE || 'puppeteer');

(async()=>{
  const browser=await puppeteer.launch({headless:true,args:['--disable-accelerated-2d-canvas'],executablePath:process.env.CHROME_PATH||undefined});
  console.log('Owned test browser PID:',browser.process().pid);
  try {
    const page=await browser.newPage(),errors=[],network=[];
    await page.setViewport({width:1440,height:1000});
    page.on('pageerror',e=>errors.push(e.message));
    await page.setRequestInterception(true);
    page.on('request',req=>{if(/^https?:/.test(req.url())){network.push(req.url());req.abort();}else req.continue();});
    await page.goto(pathToFileURL(path.resolve('docs/layer-editor/index.html')).href);
    await page.waitForFunction(()=>typeof prefReady!=='undefined'&&prefReady);
    const result=await page.evaluate(()=>{
      const failures=[],checks=[];
      const check=(test,description)=>{if(!test)failures.push(description);else checks.push(description);};
      newDocument(320,240);setZoom(1);flush();
      // Hold all animation callbacks. Ink must still be visible before a frame.
      const raf=window.requestAnimationFrame;window.requestAnimationFrame=()=>999999;
      const captured=view.setPointerCapture;view.setPointerCapture=()=>{};
      const clears=[],clear=ctx.clearRect.bind(ctx);
      ctx.clearRect=(x,y,w,h)=>{clears.push({x,y,w,h});clear(x,y,w,h);};
      const pixel=(x,y)=>Array.from(ctx.getImageData(x,y,1,1).data);
      const buffer=()=>ctx.getImageData(0,0,W,H).data;
      function equal(a,b){if(a.length!==b.length)return false;for(let i=0;i<a.length;i++)if(a[i]!==b[i])return false;return true;}
      function oracle(label){
        // Independent, full-scene reference: no dirty rects or source cropping.
        const c=canvas(),t=c.getContext('2d');
        for(const l of layers)if(l.visible&&l.opacity>0){t.globalAlpha=l.opacity;t.globalCompositeOperation=l.blend;t.drawImage(l.c,l.x,l.y);}
        const actual=buffer(),expected=t.getImageData(0,0,W,H).data;
        let changed=0,maxDelta=0,first=null;
        for(let i=0;i<actual.length;i++)if(actual[i]!==expected[i]){changed++;maxDelta=Math.max(maxDelta,Math.abs(actual[i]-expected[i]));if(!first)first={x:Math.floor(i/4)%W,y:Math.floor(i/4/W),channel:i%4,actual:actual[i],expected:expected[i]};}
        check(!changed,label+(changed?' '+JSON.stringify({changed,maxDelta,first}):''));
      }
      function emit(type,x,y,extra={}){
        const r=view.getBoundingClientRect();view.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerId:73,button:0,buttons:type==='pointerup'?0:1,pointerType:'mouse',clientX:r.left+(x+.2)*r.width/W,clientY:r.top+(y+.2)*r.height/H,...extra}));
      }
      function draw(type,a,b){selectTool(type);emit('pointerdown',...a);emit('pointermove',...b);emit('pointerup',...b);flush();}
      try {
        $('sizeNum').value='12';$('color').value='#e23c64';$('brushOpacity').value='100';
        const start=clears.length;
        selectTool('brush');emit('pointerdown',40,40);emit('pointermove',100,40);
        check(pixel(70,40)[3]===255,'ink visible synchronously while rAF is held');
        check(clears.slice(start).every(r=>r.w*r.h<W*H/4),'stroke redraws bounded rectangles, never the full canvas');
        emit('pointerup',100,40);flush();oracle('brush matches full composite');
        const painted=buffer();undo();check(pixel(70,40)[3]===0,'undo restores canvas');redo();check(equal(buffer(),painted),'redo restores pixels');
        // A moved translucent layer over an existing background, all blend modes.
        selected().c.getContext('2d').fillStyle='#589ac0';selected().c.getContext('2d').fillRect(0,0,W,H);refresh();
        addLayer();selected().x=13;selected().y=-9;selected().opacity=.6;
        $('brushOpacity').value='65';$('pixel').checked=true;$('sizeNum').value='9';
        for(const blend of blends){selected().blend=blend;refresh();draw('brush',[30,30],[160,90]);oracle('partial composite with '+blend);}
        selected().blend='source-over';refresh();selection={x:55,y:50,w:45,h:35};
        const outside=pixel(40,60);draw('brush',[35,60],[130,60]);check(equal(pixel(40,60),outside),'selection clips brush');oracle('selected brush matches full composite');
        draw('eraser',[40,65],[120,65]);oracle('selected translucent eraser matches full composite');
        selection=null;$('pixel').checked=false;draw('eraser',[70,75],[110,75]);oracle('round eraser matches full composite');
        for(const type of ['line','rect','ellipse']){draw(type,[180,120],[260,180]);oracle(type+' commit matches full composite');}
        $('filled').checked=true;draw('rect',[200,140],[240,170]);oracle('filled shape matches full composite');
        draw('move',[100,100],[120,115]);oracle('moved layer redraws both old and new bounds');
        const beforeCancel=buffer();selectTool('brush');emit('pointerdown',280,210);emit('pointermove',290,215);emit('pointercancel',290,215);flush();check(equal(buffer(),beforeCancel),'pointercancel restores previous pixels');
        const hidden=selected();hidden.visible=false;refresh();oracle('hidden layers excluded');hidden.visible=true;refresh();
        draw('select',[20,20],[80,80]);flush();check(selection?.w===61,'selection tool preserved');selection=null;
        selectTool('picker');emit('pointerdown',5,5);check(/^#[a-f0-9]{6}$/i.test($('color').value),'picker reads current composite');
        selectTool('fill');emit('pointerdown',310,230);oracle('bucket fill preserved');
        filter('invert');oracle('filter preserved');
        check($('engineStatus').textContent.includes('Dirty Rect'),'renderer label updated');
        check(!$('gpuEnabled')&&!$('gpuCanvas'),'old GPU path removed');
      } finally {window.requestAnimationFrame=raf;view.setPointerCapture=captured;ctx.clearRect=clear;flush();}
      return {failures,checks};
    });
    for(const check of result.checks)console.log('PASS',check);
    assert.deepEqual(result.failures,[]);
    // Native capture and pointer release, with normal animation frames.
    await page.evaluate(()=>{newDocument(320,240);setZoom(1);selectTool('brush');$('brushOpacity').value='100';toggleAllPanels();});
    const box=await page.$eval('#canvas',el=>{const r=el.getBoundingClientRect();return {x:r.x,y:r.y};});
    await page.mouse.move(box.x+30,box.y+190);await page.mouse.down();await page.mouse.move(box.x+200,box.y+190,{steps:10});await page.mouse.up();
    assert.equal(await page.evaluate(()=>!gesture),true);
    assert.ok(await page.evaluate(()=>ctx.getImageData(100,190,1,1).data[3]>0));
    console.log('PASS native mouse capture / pointer release');
    if(process.env.TEST_SCREENSHOT)await page.screenshot({path:process.env.TEST_SCREENSHOT});
    assert.deepEqual(errors,[]);assert.deepEqual(network,[]);
    console.log('PASS file:// offline, zero network requests, no JS errors');
  } finally {await browser.close();console.log('Closed owned test browser and automation session.');}
})().catch(error=>{console.error(error);process.exitCode=1;});
