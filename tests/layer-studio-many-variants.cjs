/* Optional browser integration test. The app itself has no dependencies.
 * npm install --no-save --prefix <temporary-directory> puppeteer
 * PUPPETEER_MODULE may point to that installation's puppeteer directory.
 * Run from the repository root: node tests/layer-studio-many-variants.cjs
 */
const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const puppeteer = require(process.env.PUPPETEER_MODULE || 'puppeteer');

(async () => {
  // Pixel assertions need deterministic rasterization: Chrome can otherwise
  // switch a canvas from GPU to CPU after readbacks and rerasterize edge AA.
  // This is a correctness suite, not a latency or GPU performance benchmark.
  const browser = await puppeteer.launch({headless:true, args:['--disable-accelerated-2d-canvas'], executablePath:process.env.CHROME_PATH || undefined});
  console.log('Owned test browser PID:',browser.process().pid);
  try {
    const page = await browser.newPage();
    const errors = [], external = [];
    page.on('pageerror',e=>errors.push(e.message));
    await page.setViewport({width:1440,height:1000,deviceScaleFactor:1});
    await page.setRequestInterception(true);
    page.on('request',req=>{
      if(/^https?:/.test(req.url())) {external.push(req.url());req.abort();} else req.continue();
    });
    await page.goto(pathToFileURL(path.resolve('docs/layer-studio-many-variants/index.html')).href);
    const ready = () => page.waitForFunction(()=>!busy && !stroke,{timeout:15000});
    const ink = () => page.evaluate(async()=>{
      const pixels=selected().c.getContext('2d').getImageData(0,0,W,H).data;
      const hash=await crypto.subtle.digest('SHA-256',pixels);
      return Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('');
    });
    const pixel = (x,y) => page.evaluate((x,y)=>Array.from(selected().c.getContext('2d').getImageData(x,y,1,1).data),x,y);
    const choose = async id => {await page.click('#tab-'+id);await ready();assert.equal(await page.evaluate(()=>mode),id);};
    const strokeAt = async (x1,y1,x2,y2,pen=false) => {
      await page.evaluate(({x1,y1,x2,y2,pen})=>{
        const el=document.getElementById('input'),r=el.getBoundingClientRect();
        const emit=(type,x,y,p)=>el.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerId:51,pointerType:pen?'pen':'mouse',button:0,buttons:type==='pointerup'?0:1,pressure:p,clientX:r.left+x*r.width/1280,clientY:r.top+y*r.height/800}));
        // Synthetic events do not establish native capture; stub just for this sequence.
        const capture=el.setPointerCapture;el.setPointerCapture=()=>{};
        try {
          emit('pointerdown',x1,y1,pen?.2:1);
          for(let i=1;i<=20;i++)emit('pointermove',x1+(x2-x1)*i/20,y1+(y2-y1)*i/20,pen?.2+.8*i/20:1);
          emit('pointerup',x2,y2,0);
        } finally {el.setPointerCapture=capture;}
      },{x1,y1,x2,y2,pen});
      await ready();await page.evaluate(()=>new Promise(requestAnimationFrame));
    };
    const ids=['direct','desync','raf','dirty','stack','worker'];
    const brushes=['round','soft','square','eraser'];
    await page.evaluate(()=>{window.brushReference=new Map();});
    for (const id of ids) {
      await choose(id);
      for (const type of brushes) {
        await page.click('#clearLayer');await ready();
        await page.click('[data-brush="round"]');
        await strokeAt(100,100,500,100);
        await page.click('[data-brush="'+type+'"]');
        await strokeAt(150,100,450,100,true);
        const difference=await page.evaluate(({type,save})=>{
          const current=selected().c.getContext('2d').getImageData(0,0,W,H).data;
          if(save){window.brushReference.set(type,current);return null;}
          const reference=window.brushReference.get(type);let total=0,mass=0,maxAlpha=0,changed=0;
          // Compare premultiplied values: tiny-alpha RGB can differ greatly after
          // rounding despite equivalent visible color. CPU/GPU AA also differs.
          for(let i=0;i<current.length;i+=4){
            const alpha=Math.abs(current[i+3]-reference[i+3]);maxAlpha=Math.max(maxAlpha,alpha);
            let delta=alpha;mass+=reference[i+3];
            for(let c=0;c<3;c++){delta+=Math.abs(current[i+c]*current[i+3]/255-reference[i+c]*reference[i+3]/255);mass+=reference[i+c]*reference[i+3]/255;}
            total+=delta;if(delta>.1)changed++;
          }
          return {mean:total/current.length,relative:total/Math.max(1,mass),maxAlpha,changed};
        },{type,save:id==='direct'});
        if(difference)assert.ok(difference.mean<.02 && difference.relative<.035,id+' brush parity '+type+': '+JSON.stringify(difference));
        assert.ok((await pixel(110,100))[3]>0,id+' missing ink');
      }
      const before = await ink();
      await choose(id==='direct'?'dirty':'direct');
      assert.equal(await ink(),before,'switch lost pixels: '+id);
      await choose(id);
      // Real mouse path validates capture, scaled coordinates and pointerup.
      await page.click('[data-brush="round"]');
      const box = await page.$eval('#input',el=>{const r=el.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};});
      await page.mouse.move(box.x+box.w*.2,box.y+box.h*.7);await page.mouse.down();
      await page.mouse.move(box.x+box.w*.8,box.y+box.h*.7,{steps:15});await page.mouse.up();await ready();
      assert.ok((await pixel(640,560))[3]>0,id+' real mouse stroke missing');
      console.log('PASS',id,': four brushes, pressure, switch preservation, native mouse');
    }
    // Layer operations while the worker is selected must synchronize its copies.
    await page.click('#addLayer');await ready();assert.equal(await page.evaluate(()=>layers.length),2);
    await strokeAt(200,300,800,300);
    const original = await ink();
    await page.click('#duplicate');await ready();assert.equal(await ink(),original);
    await page.click('#down');await ready();assert.equal(await ink(),original);
    await page.type('#layerName',' — test');await page.$eval('#layerName',el=>el.dispatchEvent(new Event('change')));
    await page.$eval('#layerOpacity',el=>{el.value='40';el.dispatchEvent(new Event('input'));el.dispatchEvent(new Event('change'));});await ready();
    assert.equal(await page.evaluate(()=>selected().opacity),.4);
    await page.click('#locked');const lockedInk=await ink();await strokeAt(200,200,600,200);assert.equal(await ink(),lockedInk);
    await page.click('#locked');
    await page.click('.layer.active > button');await ready();assert.equal(await page.evaluate(()=>selected().visible),false);
    await page.click('.layer.active > button');await ready();
    await page.click('#removeLayer');await ready();assert.equal(await page.evaluate(()=>layers.length),2);
    await choose('stack');assert.equal(await page.$$eval('#surfaces canvas',els=>els.length),2);
    await choose('worker');
    // Simulate a worker error mid-stroke and verify sample-based recovery.
    await page.evaluate(()=>{
      const el=$('input'),r=el.getBoundingClientRect(),capture=el.setPointerCapture;el.setPointerCapture=()=>{};
      el.dispatchEvent(new PointerEvent('pointerdown',{pointerId:72,button:0,clientX:r.left+r.width*.5,clientY:r.top+r.height*.5,pointerType:'mouse'}));
      el.setPointerCapture=capture;workerFailure('Test awarii');
    });
    await ready();assert.equal(await page.evaluate(()=>mode),'dirty');assert.ok((await pixel(640,400))[3]>0);
    console.log('PASS layers, worker resynchronization, fallback retains unfinished stroke');
    // Check exports without triggering an external application.
    const client=await page.createCDPSession();
    await client.send('Page.setDownloadBehavior',{behavior:'deny'});
    await page.click('#export');await page.waitForFunction(()=>$('message').textContent==='Zapisano PNG.');
    await choose('stack');
    if(process.env.TEST_SCREENSHOT)await page.screenshot({path:process.env.TEST_SCREENSHOT});
    await page.setViewport({width:390,height:844,deviceScaleFactor:1});
    await page.waitForFunction(()=>document.querySelector('#input').getBoundingClientRect().width>0);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),'mobile horizontal overflow');
    assert.equal(external.length,0,'Unexpected network requests');assert.deepEqual(errors,[]);
    console.log('PASS file:// offline (zero network), PNG export, mobile layout, no JS errors');
  } finally {
    await browser.close();
    console.log('Closed owned test browser and automation session.');
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
