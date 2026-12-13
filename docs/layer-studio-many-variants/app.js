'use strict';

// No modules, fetches or external dependencies: also works directly from file://.
const $ = id => document.getElementById(id);
const W = 1280, H = 800, MAX_LAYERS = 24;
const workerSupported = !!(window.Worker && window.OffscreenCanvas && window.createImageBitmap && HTMLCanvasElement.prototype.transferControlToOffscreen);
const modes = [
  {id:'direct', name:'2D Direct', tag:'Natychmiast', description:'Rysowanie i kompozycja bezpośrednio w zdarzeniu wskaźnika. Bez kolejki klatek.'},
  {id:'desync', name:'2D Desync', tag:'Niska latencja', description:'Bezpośredni Canvas 2D z desynchronized: true. Przeglądarka może skrócić drogę do wyświetlenia.'},
  {id:'raf', name:'rAF Batch', tag:'Jedna klatka', description:'Ślad powstaje od razu; kompozycja warstw jest łączona w jedno requestAnimationFrame.'},
  {id:'dirty', name:'Dirty Rect', tag:'Tylko zmiany', description:'Natychmiastowa kompozycja tylko prostokąta zmienionego przez pędzel, bez odświeżania reszty płótna.'},
  {id:'stack', name:'Layer Stack', tag:'Kompozytor przeglądarki', description:'Każda warstwa jest osobnym widocznym canvasem. Pędzel zmienia tylko aktywną warstwę; kompozycję wykonuje przeglądarka.'},
  {id:'worker', name:'Offscreen Worker', tag:'Osobny wątek', description:'Pędzel i kompozycja zmienionego obszaru działają w workerze na OffscreenCanvas. Główny wątek przesyła próbki ruchu.'}
];
let mode = 'dirty', layers = [], activeId = 0, nextId = 1, brush = 'round';
let display = null, displayCtx = null, frame = 0, stroke = null, busy = false;
let worker = null, workerURL = null, workerReady = false, workerTimer = 0, generation = 0;
let cpuTotal = 0, cpuCount = 0, pointCount = 0, lastCpu = 0;
let zoom = 1, autoFit = true, workerPending = null;

function makeCanvas(desync = false) {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  c.getContext('2d', {desynchronized:desync});
  return c;
}
function selected() { return layers.find(l => l.id === activeId); }
function message(text) { $('message').textContent = text; }
function setBusy(value) {
  busy = value; document.body.classList.toggle('busy', value);
  for (const el of document.querySelectorAll('button, input')) el.disabled = value;
  updateActions();
}
function blocked() { return busy || !!stroke; }
function bounds(a, b, size) {
  const pad = size / 2 + 3;
  const x = Math.max(0, Math.floor(Math.min(a.x, b.x) - pad));
  const y = Math.max(0, Math.floor(Math.min(a.y, b.y) - pad));
  return {x, y, w:Math.max(0, Math.min(W, Math.ceil(Math.max(a.x, b.x) + pad)) - x), h:Math.max(0, Math.min(H, Math.ceil(Math.max(a.y, b.y) + pad)) - y)};
}
function union(a,b) {
  if (!a) return b;
  const x = Math.min(a.x,b.x), y = Math.min(a.y,b.y);
  return {x,y,w:Math.max(a.x+a.w,b.x+b.w)-x,h:Math.max(a.y+a.h,b.y+b.h)-y};
}

// This exact brush kernel is shared with the worker (serialized into a local Blob).
// Soft tips are cached; there are no pixel readbacks or gradients in the move loop.
function createBrushEngine() {
  const tips = new Map();
  function tip(color) {
    if (tips.has(color)) return tips.get(color);
    const c = typeof document === 'undefined' ? new OffscreenCanvas(128,128) : document.createElement('canvas');
    c.width = c.height = 128;
    const ctx = c.getContext('2d'), g = ctx.createRadialGradient(64,64,0,64,64,64);
    g.addColorStop(0, color); g.addColorStop(.25, color + 'c0'); g.addColorStop(1, color + '00');
    ctx.fillStyle = g; ctx.fillRect(0,0,128,128);
    if (tips.size >= 16) tips.delete(tips.keys().next().value);
    tips.set(color,c); return c;
  }
  function radius(p, settings) { return settings.size * (settings.pressure ? Math.max(.08,p.p) : 1) / 2; }
  function dab(ctx,p,settings) {
    const r = radius(p,settings);
    if (settings.type === 'soft') ctx.drawImage(tip(settings.color),p.x-r,p.y-r,r*2,r*2);
    else if (settings.type === 'square') ctx.fillRect(p.x-r,p.y-r,r*2,r*2);
    else { ctx.beginPath(); ctx.arc(p.x,p.y,r,0,Math.PI*2); ctx.fill(); }
  }
  return function paint(ctx,a,b,settings,start) {
    ctx.save();
    ctx.globalCompositeOperation = settings.type === 'eraser' ? 'destination-out' : 'source-over';
    ctx.globalAlpha = settings.opacity; ctx.fillStyle = ctx.strokeStyle = settings.color;
    if (start) dab(ctx,b,settings);
    else if ((settings.type === 'round' || settings.type === 'eraser') && (!settings.pressure || Math.abs(a.p-b.p)<.015)) {
      ctx.lineWidth = radius(b,settings)*2; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(a.x,a.y); ctx.lineTo(b.x,b.y); ctx.stroke();
    } else {
      const distance = Math.hypot(b.x-a.x,b.y-a.y);
      const spacing = Math.max(.5,Math.min(radius(a,settings),radius(b,settings)) * (settings.type==='soft' ? .3 : .35));
      const steps = Math.max(1,Math.ceil(distance/spacing));
      for (let i=1;i<=steps;i++) { const t=i/steps; dab(ctx,{x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,p:a.p+(b.p-a.p)*t},settings); }
    }
    ctx.restore();
  };
}
const paint = createBrushEngine();

function composite(ctx, list, rect = {x:0,y:0,w:W,h:H}) {
  if (!rect.w || !rect.h) return;
  const {x,y,w,h} = rect;
  ctx.save(); ctx.beginPath(); ctx.rect(x,y,w,h); ctx.clip(); ctx.clearRect(x,y,w,h);
  for (const l of list) if (l.visible && l.opacity>0) {
    ctx.globalAlpha = l.opacity; ctx.drawImage(l.c,x,y,w,h,x,y,w,h);
  }
  ctx.restore();
}
function present(rect) {
  if (mode === 'stack' || mode === 'worker') return;
  if (mode === 'raf') {
    if (!frame) frame = requestAnimationFrame(() => { frame=0; const t=performance.now(); composite(displayCtx,layers); cpuTotal += performance.now()-t; });
  } else composite(displayCtx,layers,mode==='dirty' ? rect : undefined);
}
function syncStack() {
  for (const l of layers) {
    l.c.style.opacity = l.opacity;
    l.c.style.display = l.visible ? 'block' : 'none';
    $('surfaces').append(l.c);
  }
}

// Worker owns its display and layer copies. Main-thread buffers are synchronized
// once per completed stroke; no ImageBitmap round-trip per pointer movement.
function workerMain() {
  const paint = createBrushEngine();
  let ctx, layers = [], active, settings, last, canvas, strokeDirty;
  self.onmessage = async ({data:m}) => {
    try {
      if (m.type==='init') {
        canvas=m.canvas; ctx=canvas.getContext('2d',{desynchronized:true});
        layers=m.layers.map(l => { const c=new OffscreenCanvas(W,H); c.getContext('2d').drawImage(l.bitmap,0,0); l.bitmap.close(); return {...l,c}; });
        composite(ctx,layers); self.postMessage({type:'ready'});
      } else if (m.type==='start') {
        active=layers.find(l=>l.id===m.id); settings=m.settings; last=m.point;
        const t=performance.now(); paint(active.c.getContext('2d'),last,last,settings,true);
        strokeDirty=bounds(last,last,settings.size);
        composite(ctx,layers,strokeDirty); self.postMessage({type:'timing',cpu:performance.now()-t});
      } else if (m.type==='points') {
        const t=performance.now(); let dirty=null;
        for (const p of m.points) { paint(active.c.getContext('2d'),last,p,settings,false); dirty=union(dirty,bounds(last,p,settings.size)); last=p; }
        if (dirty) {strokeDirty=union(strokeDirty,dirty);composite(ctx,layers,dirty);}
        self.postMessage({type:'timing',cpu:performance.now()-t});
      } else if (m.type==='end') {
        // transferToImageBitmap would clear the canonical worker layer.
        const {x,y,w,h}=strokeDirty;
        const bitmap=await createImageBitmap(active.c,x,y,w,h);
        self.postMessage({type:'committed',id:active.id,rect:strokeDirty,bitmap},[bitmap]);
      }
    } catch (e) { self.postMessage({type:'failure',message:e.message}); }
  };
}
function stopWorker() {
  generation++; clearTimeout(workerTimer); workerTimer=0;
  if (worker) worker.terminate(); worker=null; workerReady=false;
  if (workerURL) URL.revokeObjectURL(workerURL); workerURL=null;
}
function workerFailure(reason) {
  // Keep the samples until acknowledgement, so a failed worker cannot lose ink.
  if (workerPending) {
    const {layer,settings,points}=workerPending; const ctx=layer.c.getContext('2d');
    paint(ctx,points[0],points[0],settings,true);
    for(let i=1;i<points.length;i++) paint(ctx,points[i-1],points[i],settings,false);
  }
  workerPending=null;
  if (stroke) { const id=stroke.pointerId; stroke=null; if ($('input').hasPointerCapture(id)) $('input').releasePointerCapture(id); }
  stopWorker(); mode='dirty'; setBusy(false); rebuildSurface(); updateTabs(); renderLayers();
  message('Worker niedostępny — aktywny Dirty Rect. '+reason);
}
async function startWorker() {
  setBusy(true); workerReady=false;
  const token=++generation;
  let bitmaps=[];
  try {
    for (const l of layers) bitmaps.push(await createImageBitmap(l.c));
    if (token!==generation) { bitmaps.forEach(b=>b.close()); return; }
    const code=`'use strict'; const W=${W}, H=${H}; ${createBrushEngine.toString()} ${bounds.toString()} ${union.toString()} ${composite.toString()} (${workerMain.toString()})();`;
    workerURL=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
    worker=new Worker(workerURL);
    worker.onerror=e=>{e.preventDefault();if(token===generation)workerFailure(e.message||'Błąd workera.');};
    worker.onmessage=({data:m})=>{
      if (token!==generation) { if(m.bitmap)m.bitmap.close(); return; }
      if(m.type==='ready') {
        clearTimeout(workerTimer); workerReady=true; $('workerPreview')?.remove(); setBusy(false); updateTabs(); message('Offscreen Worker gotowy.');
      } else if(m.type==='timing') { lastCpu=m.cpu; cpuTotal+=m.cpu;cpuCount++; }
      else if(m.type==='committed') {
        clearTimeout(workerTimer);
        const l=layers.find(l=>l.id===m.id), ctx=l.c.getContext('2d');
        const {x,y,w,h}=m.rect;
        ctx.clearRect(x,y,w,h);ctx.drawImage(m.bitmap,x,y);m.bitmap.close();
        workerPending=null; setBusy(false); renderLayers(); message('Ślad zapisany w warstwie.');
      } else if(m.type==='failure') workerFailure(m.message);
    };
    // Keep a static preview visible until the first worker frame arrives.
    const offscreen=display.transferControlToOffscreen();
    worker.postMessage({type:'init',canvas:offscreen,layers:layers.map((l,i)=>({id:l.id,visible:l.visible,opacity:l.opacity,bitmap:bitmaps[i]}))},[offscreen,...bitmaps]);
    workerTimer=setTimeout(()=>workerFailure('Przekroczono czas inicjalizacji.'),8000);
  } catch(e) { bitmaps.forEach(b=>{try{b.close();}catch{}}); if(token===generation)workerFailure(e.message); }
}
function rebuildSurface() {
  cancelAnimationFrame(frame);frame=0;stopWorker();
  $('surfaces').replaceChildren(); display=null;displayCtx=null;
  // Keep the original layer buffers: copying translucent pixels between GPU
  // surfaces can introduce premultiplied-alpha rounding. Only the presentation
  // surface needs recreation when its context attributes change.
  if(mode==='stack') syncStack();
  else {
    display=document.createElement('canvas');display.width=W;display.height=H;
    $('surfaces').append(display);
    if(mode==='worker') {
      const preview=makeCanvas(false);preview.id='workerPreview';composite(preview.getContext('2d'),layers);$('surfaces').append(preview);
      startWorker();
    }
    else {displayCtx=display.getContext('2d',{desynchronized:mode==='desync'});composite(displayCtx,layers);}
  }
}
function updateTabs() {
  for(const tab of $('renderTabs').children) {
    const on=tab.dataset.mode===mode;tab.setAttribute('aria-selected',on);tab.tabIndex=on?0:-1;
  }
  const info=modes.find(m=>m.id===mode);$('engineName').textContent=info.name;
  $('engineDescription').textContent=info.description;
  if(mode==='desync') {
    const attributes=displayCtx?.getContextAttributes?.();
    $('engineDescription').textContent+=' '+(attributes?.desynchronized?'Przeglądarka potwierdza desynchronized.':'Przeglądarka nie potwierdziła wskazówki; działa bezpośrednie 2D.');
  }
  $('enginePanel').setAttribute('aria-labelledby','tab-'+mode);
}
function switchMode(id) {
  if(blocked() || mode===id)return;
  if(id==='worker'&&!workerSupported){message('OffscreenCanvas / Worker niedostępny w tej przeglądarce. Wybierz inny tryb.');return;}
  mode=id;cpuTotal=cpuCount=pointCount=lastCpu=0;rebuildSurface();updateTabs();
  if(mode!=='worker')message('Aktywny '+modes.find(m=>m.id===mode).name+'. Rysunek zachowany.');
}
for(const m of modes) {
  const b=document.createElement('button');b.type='button';b.role='tab';b.id='tab-'+m.id;b.dataset.mode=m.id;b.setAttribute('aria-controls','enginePanel');
  const title=document.createElement('strong');title.textContent=m.name;
  const tag=document.createElement('span');tag.textContent=m.tag;b.append(title,tag);
  b.onclick=()=>switchMode(m.id);$('renderTabs').append(b);
}
$('renderTabs').onkeydown=e=>{
  const keys=['ArrowRight','ArrowLeft','Home','End'];if(!keys.includes(e.key)||blocked())return;e.preventDefault();
  let i=modes.findIndex(m=>m.id===mode);i=e.key==='Home'?0:e.key==='End'?5:(i+(e.key==='ArrowRight'?1:5))%6;
  switchMode(modes[i].id);$('tab-'+mode).focus();
};

function updateActions() {
  const l=selected(),i=layers.indexOf(l);
  $('addLayer').disabled=busy||layers.length>=MAX_LAYERS;
  $('duplicate').disabled=busy||layers.length>=MAX_LAYERS;
  $('removeLayer').disabled=busy||layers.length<=1;
  $('up').disabled=busy||i===layers.length-1;
  $('down').disabled=busy||i===0;
  $('clearLayer').disabled=busy||!!l?.locked;
  $('tab-worker').disabled=busy||!workerSupported;
}
function renderLayers() {
  $('layers').replaceChildren();
  for(const l of [...layers].reverse()) {
    const row=document.createElement('div');row.className='layer'+(l.id===activeId?' active':'');row.dataset.id=l.id;
    const eye=document.createElement('button');eye.textContent=l.visible?'◉':'○';eye.title=l.visible?'Ukryj warstwę':'Pokaż warstwę';eye.setAttribute('aria-label',eye.title+' '+l.name);eye.setAttribute('aria-pressed',String(l.visible));eye.disabled=busy;
    eye.onclick=()=>{if(blocked())return;l.visible=!l.visible;layerChanged();};
    const thumb=document.createElement('canvas');thumb.width=68;thumb.height=43;thumb.getContext('2d').drawImage(l.c,0,0,68,43);
    const select=document.createElement('button');select.style.minWidth='0';select.style.textAlign='left';select.setAttribute('aria-label','Wybierz '+l.name);select.setAttribute('aria-pressed',String(l.id===activeId));select.disabled=busy;
    const name=document.createElement('span');name.className='name';name.textContent=l.name;
    const info=document.createElement('small');info.textContent=Math.round(l.opacity*100)+'%'+(l.locked?' · blokada':'');select.append(name,info);
    select.onclick=()=>{if(blocked())return;activeId=l.id;renderLayers();};
    row.onclick=e=>{if(e.target===thumb&&!blocked()){activeId=l.id;renderLayers();}};
    row.append(eye,thumb,select);$('layers').append(row);
  }
  const l=selected();$('layerCount').textContent=layers.length+' / '+MAX_LAYERS;
  $('layerName').value=l.name;$('layerOpacity').value=Math.round(l.opacity*100);$('layerOpacityValue').value=Math.round(l.opacity*100)+'%';$('locked').checked=l.locked;
  updateActions();
}
function layerChanged() {
  renderLayers();
  if(mode==='worker')rebuildSurface();else if(mode==='stack')syncStack();else composite(displayCtx,layers);
}
function addLayer(name) {
  const id=nextId++;
  const l={id,name:name||'Warstwa '+id,visible:true,locked:false,opacity:1,c:makeCanvas()};
  const i=layers.findIndex(l=>l.id===activeId);layers.splice(i+1,0,l);activeId=l.id;return l;
}
$('addLayer').onclick=()=>{if(blocked()||layers.length>=MAX_LAYERS)return;addLayer('Warstwa '+nextId);layerChanged();};
$('duplicate').onclick=()=>{
  if(blocked()||layers.length>=MAX_LAYERS)return;
  const old=selected(),l=addLayer(old.name+' — kopia');
  // An explicit duplicate can afford one readback. drawImage may round alpha.
  l.c.getContext('2d').putImageData(old.c.getContext('2d').getImageData(0,0,W,H),0,0);
  l.opacity=old.opacity;l.visible=old.visible;layerChanged();
};
for(const [id,direction] of [['up',1],['down',-1]]) $(id).onclick=()=>{
  if(blocked())return;const i=layers.findIndex(l=>l.id===activeId),j=i+direction;if(j<0||j>=layers.length)return;
  [layers[i],layers[j]]=[layers[j],layers[i]];layerChanged();
};
$('removeLayer').onclick=()=>{if(blocked()||layers.length<=1)return;const i=layers.findIndex(l=>l.id===activeId);layers[i].c.remove();layers.splice(i,1);activeId=layers[Math.min(i,layers.length-1)].id;layerChanged();};
$('clearLayer').onclick=()=>{if(blocked()||selected().locked)return;selected().c.getContext('2d').clearRect(0,0,W,H);layerChanged();message('Wyczyszczono aktywną warstwę.');};
$('layerName').onchange=()=>{if(blocked())return;selected().name=$('layerName').value.trim()||'Warstwa';renderLayers();};
$('layerOpacity').oninput=()=>{
  if(blocked())return;selected().opacity=Number($('layerOpacity').value)/100;
  $('layerOpacityValue').value=$('layerOpacity').value+'%';
  // Worker restarts only on change (release), not for every slider event.
  if(mode==='stack')syncStack();else if(mode!=='worker')composite(displayCtx,layers);
};
$('layerOpacity').onchange=()=>{if(!blocked())layerChanged();};
$('locked').onchange=()=>{if(blocked())return;selected().locked=$('locked').checked;renderLayers();};

function brushSettings() {
  return {type:brush,size:Number($('size').value),opacity:Number($('brushOpacity').value)/100,color:$('color').value,pressure:$('pressure').checked};
}
function point(e,rect) {
  return {x:(e.clientX-rect.left)*W/rect.width,y:(e.clientY-rect.top)*H/rect.height,p:e.pointerType==='pen'?Math.max(.01,e.pressure):1};
}
function accumulate(points) {
  if(!points.length||!stroke)return;
  pointCount+=points.length;
  if(mode==='worker') { workerPending.points.push(...points);worker.postMessage({type:'points',points});stroke.last=points[points.length-1];return; }
  const t=performance.now();let dirty=null;
  for(const p of points) {
    paint(stroke.ctx,stroke.last,p,stroke.settings,false);dirty=union(dirty,bounds(stroke.last,p,stroke.settings.size));stroke.last=p;
  }
  present(dirty);lastCpu=performance.now()-t;cpuTotal+=lastCpu;cpuCount++;
}
function inputPoints(e) {
  let events=[];try{events=e.getCoalescedEvents?.()||[];}catch{}
  if(!events.length)events=[e];
  const rect=$('input').getBoundingClientRect();return events.map(ev=>point(ev,rect));
}
const input=$('input');
input.onpointerdown=e=>{
  if(e.button!==0||blocked())return;
  const layer=selected();
  if(layer.locked||!layer.visible||layer.opacity===0){message('Wybierz widoczną, odblokowaną warstwę z kryciem powyżej 0%.');return;}
  if(mode==='worker'&&!workerReady)return;
  e.preventDefault();input.focus({preventScroll:true});input.setPointerCapture(e.pointerId);
  const p=point(e,input.getBoundingClientRect()),settings=brushSettings();
  stroke={pointerId:e.pointerId,layer,settings,last:p,ctx:layer.c.getContext('2d')};pointCount++;
  if(mode==='worker') {
    workerPending={layer,settings,points:[p]};worker.postMessage({type:'start',id:layer.id,settings,point:p});
  } else {
    const t=performance.now();paint(stroke.ctx,p,p,settings,true);present(bounds(p,p,settings.size));lastCpu=performance.now()-t;cpuTotal+=lastCpu;cpuCount++;
  }
  message('Rysowanie · '+layer.name);
};
input.onpointermove=e=>{if(!stroke||stroke.pointerId!==e.pointerId)return;accumulate(inputPoints(e));};
function finishStroke(e,includePoint=false) {
  if(!stroke||e.pointerId!==stroke.pointerId)return;
  if(includePoint) {
    const p=point(e,input.getBoundingClientRect());p.p=stroke.last.p;
    if(Math.hypot(p.x-stroke.last.x,p.y-stroke.last.y)>.01)accumulate([p]);
  }
  const id=stroke.pointerId;stroke=null;
  if(input.hasPointerCapture(id))input.releasePointerCapture(id);
  if(mode==='worker') {setBusy(true);worker.postMessage({type:'end'});workerTimer=setTimeout(()=>workerFailure('Przekroczono czas zapisu śladu.'),8000);}
  else {renderLayers();message('Gotowe · '+selected().name);}
}
input.onpointerup=e=>finishStroke(e,true);
input.onpointercancel=e=>finishStroke(e);
input.onlostpointercapture=e=>finishStroke(e);
window.addEventListener('blur',()=>{if(stroke)finishStroke({pointerId:stroke.pointerId});});
input.oncontextmenu=e=>e.preventDefault();
function selectBrush(type) {
  brush=type;for(const b of $('brushes').children){const on=b.dataset.brush===brush;b.classList.toggle('selected',on);b.setAttribute('aria-pressed',String(on));}
}
for(const b of $('brushes').children)b.onclick=()=>selectBrush(b.dataset.brush);
for(const color of ['#252a36','#ffffff','#a6b8ff','#f08eaa','#f1c979','#8bd7bd']) {
  const b=document.createElement('button');b.style.setProperty('--color',color);b.title=color;b.setAttribute('aria-label','Kolor '+color);b.onclick=()=>{$('color').value=color;};$('swatches').append(b);
}
$('size').oninput=()=>{$('sizeValue').value=$('size').value+' px';};
$('brushOpacity').oninput=()=>{$('brushOpacityValue').value=$('brushOpacity').value+'%';};
function setZoom(value) {
  zoom=Math.max(.08,Math.min(2,value));$('sheet').style.width=W*zoom+'px';$('sheet').style.height=H*zoom+'px';$('zoomLabel').textContent=Math.round(zoom*100)+'%';
}
function fit() { const v=$('viewport');setZoom(Math.min(1,(v.clientWidth-48)/W,(v.clientHeight-48)/H)); }
$('fit').onclick=()=>{if(!stroke){autoFit=true;fit();}};
$('actual').onclick=()=>{if(!stroke){autoFit=false;setZoom(1);}};
new ResizeObserver(()=>{if(autoFit&&!stroke)fit();}).observe($('viewport'));
document.addEventListener('keydown',e=>{
  if(e.target.matches('input,textarea,select')||e.ctrlKey||e.metaKey||e.altKey||blocked())return;
  if(e.key>='1'&&e.key<='6'){e.preventDefault();switchMode(modes[Number(e.key)-1].id);}
  else if(e.key.toLowerCase()==='b')selectBrush('round');
  else if(e.key.toLowerCase()==='e')selectBrush('eraser');
  else if(e.key==='['||e.key===']'){$('size').value=Math.max(1,Math.min(200,Number($('size').value)+(e.key==='['?-2:2)));$('size').oninput();}
});
$('export').onclick=()=>{
  if(blocked())return;const c=makeCanvas(false);composite(c.getContext('2d'),layers);
  c.toBlob(blob=>{if(!blob){message('Nie udało się utworzyć PNG.');return;}const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='LayerStudioManyVariants.png';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);message('Zapisano PNG.');},'image/png');
};
setInterval(()=>{
  const avg=cpuCount?cpuTotal/cpuCount:0;
  $('metrics').textContent=`${mode==='worker'?'CPU workera':'Czas CPU'}: ${cpuCount?avg.toFixed(2)+' ms':'—'} · próbki: ${pointCount}`;
  $('metrics').title='Średni czas obsługi pakietu próbek. Pomiar CPU, bez czasu wyświetlenia przez GPU/monitor. rAF: kompozycja odbywa się osobno w klatce.';
},350);
window.addEventListener('pagehide',()=>{stopWorker();cancelAnimationFrame(frame);});
window.addEventListener('pageshow',e=>{if(e.persisted){if(mode==='worker')rebuildSurface();else if(mode!=='stack')composite(displayCtx,layers);}});
addLayer('Warstwa 1');rebuildSurface();renderLayers();updateTabs();selectBrush('round');fit();
if(!workerSupported) {
  const tab=$('tab-worker');tab.disabled=true;tab.title='Przeglądarka nie obsługuje wymaganych API. Wybierz inny renderer.';
  // Keyboard activation must follow the same fallback path as worker failures.
}
