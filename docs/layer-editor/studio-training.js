'use strict';
const MODEL_KEY='PrivateWebs.LayerStudio.strokeModels.v1';
const BASE_MODEL_NAME='Meander',BASE_MODEL_REVISION='meander-v1';
let installedPresets=[BASE_MODEL_REVISION];
let studioModels=STROKE_PRESETS.map(StrokeModel.validate), modelIndex=Math.max(0,STROKE_PRESETS.findIndex(m=>m.name===BASE_MODEL_NAME)), pendingTraining=null, trainingGesture=null;
let trainingDrawing=document.createElement('canvas');trainingDrawing.width=800;trainingDrawing.height=360;
const trainCanvas=$('trainCanvas'),trainCtx=trainCanvas.getContext('2d'),trainingCtx=trainingDrawing.getContext('2d');
let storageNotice='';
try{
 const saved=JSON.parse(localStorage.getItem(MODEL_KEY));
 if(saved){
  if(!Array.isArray(saved.models)||saved.models.length<1||saved.models.length>32)throw Error();
  const restored=saved.models.map(StrokeModel.validate);
  studioModels=restored;modelIndex=Math.max(0,Math.min(studioModels.length-1,Number.isInteger(saved.active)?saved.active:0));
  installedPresets=Array.isArray(saved.installedPresets)?saved.installedPresets.filter(id=>typeof id==='string'):[];
  if(!installedPresets.includes(BASE_MODEL_REVISION)){
   const base=STROKE_PRESETS.find(m=>m.name===BASE_MODEL_NAME);
   const present=studioModels.some(m=>JSON.stringify(m)===JSON.stringify(base));
   if(present||studioModels.length<32){if(!present)studioModels.push(StrokeModel.validate(base));installedPresets.push(BASE_MODEL_REVISION);}
   else storageNotice='Biblioteka ma 32 modele. Model Meander można pobrać z repozytorium.';
  }
 }
}catch{storageNotice='Nie udało się odczytać modeli. Dostępne są modele startowe.';}
function currentModel(){return studioModels[modelIndex];}
function saveModels(){try{localStorage.setItem(MODEL_KEY,JSON.stringify({models:studioModels,active:modelIndex,installedPresets}));storageNotice='';}catch{storageNotice='Brak miejsca na zapis lokalny. Pobierz model jako JSON.';}}
function modelUI(){
 for(const id of ['trainModel','assistModel']){const el=$(id);el.replaceChildren();studioModels.forEach((m,i)=>{const o=document.createElement('option');o.value=i;o.textContent=m.name;el.append(o);});el.value=modelIndex;}
 $('modelName').value=currentModel().name;trainingStatus();
}
function trainingStatus(note=''){
 const m=currentModel(),p=pendingTraining?.prediction,attempt=pendingTraining?.attempt||0;
 const breadth=attempt<6?'blisko gestu':attempt<20?'szersze poszukiwanie':'duża różnorodność';
 $('trainStatus').textContent=[note,`${m.name} · przykłady: ${m.examples.length} · oceny +${m.accepted} / −${m.rejected}.`,p?`Gest: ${Math.round(p.length)} px · kontynuacja: ${Math.round(p.continuationLength)} px.`:'',pendingTraining?`Wariant ${attempt+1} · ${breadth}. Backspace = −1 i nowa propozycja, kolejny ślad = +1.`:'Narysuj kolejny ślad.',storageNotice].filter(Boolean).join(' ');
 $('acceptStroke').disabled=$('rejectStroke').disabled=!pendingTraining;
 $('cancelStroke').disabled=!pendingTraining&&!trainingGesture;
}
function paintTraining(points,color){
 if(!points.length)return;trainingCtx.strokeStyle=trainingCtx.fillStyle=color;trainingCtx.lineWidth=4;trainingCtx.lineCap='round';trainingCtx.lineJoin='round';
 trainingCtx.beginPath();trainingCtx.moveTo(points[0].x,points[0].y);for(const p of points.slice(1))trainingCtx.lineTo(p.x,p.y);if(points.length===1){trainingCtx.arc(points[0].x,points[0].y,2,0,Math.PI*2);trainingCtx.fill();}else trainingCtx.stroke();
}
function trainingPreview(){trainCtx.clearRect(0,0,800,360);trainCtx.drawImage(trainingDrawing,0,0);if(pendingTraining){const p=pendingTraining.prediction.points;trainCtx.strokeStyle='#8db6ff';trainCtx.lineWidth=4;trainCtx.lineCap='round';trainCtx.beginPath();trainCtx.moveTo(p[0].x,p[0].y);for(const q of p.slice(1))trainCtx.lineTo(q.x,q.y);trainCtx.stroke();}}
function settleTraining(value){
 if(!pendingTraining||trainingGesture)return;
 const session=pendingTraining,{model,prediction}=session;StrokeModel.reward(model,prediction,value);
 if(value>0){paintTraining(prediction.points,'#8db6ff');pendingTraining=null;}
 else{
  session.rejected.push(prediction.path);if(session.rejected.length>256)session.rejected.shift();session.attempt++;
  session.prediction=StrokeModel.predict(model,session.source,session);
 }
 saveModels();trainingPreview();trainingStatus(value>0?'Zaakceptowano +1.':'Odrzucono −1. Nowa kontynuacja tego samego śladu.');
}
function cancelTrainingGesture(){
 const session=pendingTraining,g=trainingGesture;if(!session&&!g)return;
 const model=session?.model||currentModel(),prediction=session?.prediction||StrokeModel.predict(model,g.points);
 // Remove the human gesture's auto-observed teaching example; retain feedback
 // from earlier rejections and all previously accepted ink.
 if(session?.observed){const i=model.examples.indexOf(session.observed);if(i!==-1)model.examples.splice(i,1);}
 if(prediction)StrokeModel.reward(model,prediction,-5);
 pendingTraining=null;trainingGesture=null;
 trainingCtx.putImageData((session||g).before,0,0);
 if(g&&trainCanvas.hasPointerCapture(g.id))trainCanvas.releasePointerCapture(g.id);
 saveModels();trainingPreview();trainingStatus(prediction?'Mocna ocena −5. Anulowano cały gest.':'Anulowano zbyt krótki gest.');
}
function changeModel(value){if(trainingGesture)return;settleTraining(1);modelIndex=Number(value);saveModels();modelUI();}
$('trainModel').onchange=e=>changeModel(e.target.value);$('assistModel').onchange=e=>changeModel(e.target.value);
$('train').onclick=()=>{if(busy||gesture)return;modelUI();$('trainDialog').showModal();trainingPreview();trainCanvas.focus();};
$('closeTrain').onclick=()=>{if(trainingGesture)return;settleTraining(1);$('trainDialog').close();};
$('trainDialog').addEventListener('cancel',e=>{if(trainingGesture){e.preventDefault();return;}settleTraining(1);});
$('acceptStroke').onclick=()=>settleTraining(1);$('rejectStroke').onclick=()=>settleTraining(-1);
$('cancelStroke').onclick=cancelTrainingGesture;
$('clearTraining').onclick=()=>{if(trainingGesture)return;settleTraining(1);trainingCtx.clearRect(0,0,800,360);trainingPreview();trainingStatus();};
$('newModel').onclick=()=>{if(trainingGesture)return;if(studioModels.length>=32){trainingStatus('Limit 32 modeli.');return;}settleTraining(1);studioModels.push(StrokeModel.create('Mój model '+(studioModels.length+1)));modelIndex=studioModels.length-1;saveModels();modelUI();};
$('renameModel').onclick=()=>{const name=$('modelName').value.trim();if(!name)return;currentModel().name=name.slice(0,60);saveModels();modelUI();};
$('exportModel').onclick=()=>{if(trainingGesture)return;settleTraining(1);download(new Blob([JSON.stringify(currentModel(),null,2)],{type:'application/json'}),'layer-studio-model.json');trainingStatus('Zapisano model JSON.');};
$('importModel').onclick=()=>{if(!trainingGesture)$('modelFile').click();};
$('modelFile').onchange=async e=>{const file=e.target.files[0];e.target.value='';if(!file)return;try{if(file.size>1024*1024)throw Error('Maksymalny rozmiar to 1 MB.');const model=StrokeModel.validate(JSON.parse(await file.text()));if(trainingGesture)throw Error('Zakończ pociągnięcie przed importem.');if(studioModels.length>=32)throw Error('Limit 32 modeli.');settleTraining(1);studioModels.push(model);modelIndex=studioModels.length-1;saveModels();modelUI();trainingStatus('Zaimportowano model JSON.');}catch(error){trainingStatus('Błąd importu: '+error.message);}};
function trainingPoint(e){const r=trainCanvas.getBoundingClientRect();return {x:Math.max(0,Math.min(800,(e.clientX-r.left)*800/r.width)),y:Math.max(0,Math.min(360,(e.clientY-r.top)*360/r.height))};}
trainCanvas.onpointerdown=e=>{
 if(e.button!==0||trainingGesture)return;e.preventDefault();settleTraining(1);trainCanvas.focus();const p=trainingPoint(e);
 trainingGesture={id:e.pointerId,points:[p],before:trainingCtx.getImageData(0,0,800,360)};trainCanvas.setPointerCapture(e.pointerId);paintTraining([p],'#f0ece4');trainingPreview();trainingStatus();
};
function trainingMove(e){
 if(trainingGesture?.id!==e.pointerId)return;
 const g=trainingGesture;for(const sample of [...(e.getCoalescedEvents?.()||[]),e]){const p=trainingPoint(sample),last=g.points.at(-1);if(Math.hypot(p.x-last.x,p.y-last.y)<.5)continue;paintTraining([last,p],'#f0ece4');g.points.push(p);if(g.points.length>2048)g.points=g.points.filter((_,i)=>i%2===0||i===g.points.length-1);}
 trainingPreview();
}
trainCanvas.onpointermove=trainingMove;
function finishTraining(e,cancel=false){
 if(trainingGesture?.id!==e.pointerId)return;
 if(!cancel)trainingMove(e);const g=trainingGesture;trainingGesture=null;
 if(cancel){trainingCtx.putImageData(g.before,0,0);trainingPreview();trainingStatus('Anulowano pociągnięcie.');return;}
 const model=currentModel(),prediction=StrokeModel.predict(model,g.points);
 const observed=StrokeModel.observe(model,g.points);if(prediction)pendingTraining={model,prediction,observed,before:g.before,source:g.points.map(p=>({...p})),attempt:0,anchor:[...prediction.path],rejected:[]};
 saveModels();trainingPreview();trainingStatus(prediction?'':'Ślad zbyt krótki — narysuj co najmniej 8 px.');
}
trainCanvas.onpointerup=e=>finishTraining(e);trainCanvas.onpointercancel=e=>finishTraining(e,true);trainCanvas.onlostpointercapture=e=>finishTraining(e,true);
window.addEventListener('blur',()=>{if(trainingGesture)finishTraining({pointerId:trainingGesture.id},true);});
$('trainDialog').addEventListener('keydown',e=>{
 if(/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)||e.target.isContentEditable)return;
 if(e.key==='\\'&&!e.ctrlKey&&!e.metaKey&&!e.altKey){e.preventDefault();cancelTrainingGesture();return;}
 if(e.key==='Backspace'){e.preventDefault();if(!trainingGesture)settleTraining(-1);}
});
// Use the editor's brush kernel and history transaction: one Undo removes both
// the human stroke and its continuation, respecting layer offsets and selection.
function applyModelStroke(g){
 const prediction=StrokeModel.predict(currentModel(),g.points);if(!prediction)return;
 let region=null;for(let i=1;i<prediction.points.length;i++){const a=prediction.points[i-1],b=prediction.points[i];const p={x:Math.round(b.x),y:Math.round(b.y)},q={x:Math.round(a.x),y:Math.round(a.y)};stroke(g.layer,q,p,g);region=union(region,paintRegion(g,q,p));}
 schedule(region);message('Dodano kontynuację: '+currentModel().name+'. Cofnij usuwa cały ślad.');
}
modelUI();

let fullscreenTooltips=true;
const tooltip=$('studioTooltip');
function collectTooltips(){for(const el of document.querySelectorAll('[title]')){el.dataset.studioTooltip=el.title;el.removeAttribute('title');}}
function hideTooltip(){tooltip.hidden=true;}
function showTooltip(e){
 collectTooltips();const el=e.target.closest('[data-studio-tooltip]');
 if(!el||(document.fullscreenElement&&!fullscreenTooltips)){hideTooltip();return;}
 const r=el.getBoundingClientRect();tooltip.textContent=el.dataset.studioTooltip;tooltip.hidden=false;
 tooltip.style.left=Math.max(4,Math.min(r.left,innerWidth-tooltip.offsetWidth-8))+'px';tooltip.style.top=Math.max(4,Math.min(r.bottom+6,innerHeight-tooltip.offsetHeight-8))+'px';
}
collectTooltips();document.addEventListener('pointerover',showTooltip);document.addEventListener('focusin',showTooltip);document.addEventListener('pointerout',hideTooltip);document.addEventListener('focusout',hideTooltip);document.addEventListener('pointerdown',hideTooltip);
$('fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();else throw Error('Ta przeglądarka nie obsługuje pełnego ekranu.');}catch(error){message('Pełny ekran: '+error.message);}};
document.addEventListener('fullscreenchange',()=>{const on=!!document.fullscreenElement;$('fullscreenTips').hidden=!on;$('fullscreen').textContent=on?'⛶ Opuść pełny ekran':'⛶ Pełny ekran';$('fullscreen').dataset.studioTooltip=on?'Opuść pełny ekran (Esc)':'Włącz pełny ekran';collectTooltips();hideTooltip();});
$('fullscreenTips').onclick=()=>{fullscreenTooltips=!fullscreenTooltips;$('fullscreenTips').setAttribute('aria-pressed',String(fullscreenTooltips));$('fullscreenTips').textContent='Tooltipy: '+(fullscreenTooltips?'włączone':'wyłączone');hideTooltip();};
window.addEventListener('pagehide',()=>{if(pendingTraining)settleTraining(1);else saveModels();});
