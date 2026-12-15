'use strict';
let sigilModels=[SigilModel.create()],sigilModelIndex=0,sigilModelsReady=false;
let sigilDraft=[],sigilDrawing=null,sigilSession=null,sigilNotice='';
let sigilSavePromise=Promise.resolve(),sigilDirty=false,sigilWriting=false;
const sigilCanvas=$('sigilCanvas'),sigilCtx=sigilCanvas.getContext('2d');
function currentSigilModel(){return sigilModels[sigilModelIndex];}
function resetSigilSession(){sigilSession=null;}
function sigilStatus(note=''){
 const group=SigilModel.cluster(sigilDraft),m=currentSigilModel();
 $('sigilStatus').textContent=[note,`${m.name} · nauczone sigile: ${m.statistics.sigilsTrained} · gesty: ${m.statistics.gesturesTrained}.`,sigilDraft.length?`Bieżąca grupa: ${group.strokes.length} linii · pomijane odległe: ${group.excluded.length}.`:'Narysuj co najmniej dwie pobliskie linie i zaakceptuj całość.',sigilNotice].filter(Boolean).join(' ');
 $('acceptSigil').disabled=!sigilModelsReady||!!sigilDrawing||group.strokes.length<2;
 $('undoSigil').disabled=$('clearSigil').disabled=!!sigilDrawing||!sigilDraft.length;
}
function sigilUI(){
 for(const id of ['sigilTrainModel','sigilBrushModel']){const el=$(id);el.replaceChildren();sigilModels.forEach((m,i)=>{const o=document.createElement('option');o.value=i;o.textContent=m.name;el.append(o);});el.value=sigilModelIndex;el.disabled=!sigilModelsReady;}
 $('sigilModelName').value=currentSigilModel().name;
 for(const id of ['sigilAssist','newSigilModel','renameSigilModel','exportSigilModel','importSigilModel'])$(id).disabled=!sigilModelsReady;
 sigilStatus();
}
function saveSigilModels(){
 if(!sigilModelsReady)return sigilSavePromise;
 sigilDirty=true;if(sigilWriting)return sigilSavePromise;sigilWriting=true;
 sigilSavePromise=(async()=>{try{do{sigilDirty=false;await GestureStorage.write({models:sigilModels,active:sigilModelIndex},'sigils');}while(sigilDirty);sigilNotice='';}catch{sigilNotice='Nie udało się zapisać modeli w przeglądarce. Pobierz kopię .siglj.';}finally{sigilWriting=false;sigilStatus();}})();return sigilSavePromise;
}
const sigilModelsLoaded=(async()=>{
 try{const saved=await GestureStorage.read('sigils');if(saved){if(!Array.isArray(saved.models)||!saved.models.length||saved.models.length>32)throw Error('Nieprawidłowa biblioteka.');sigilModels=saved.models.map(SigilModel.validate);sigilModelIndex=Number.isInteger(saved.active)?Math.max(0,Math.min(saved.active,sigilModels.length-1)):0;}}
 catch(error){sigilNotice='Błąd odczytu modeli: '+error.message;}
 finally{sigilModelsReady=true;sigilUI();}
})();
function drawSigilLine(points,color){
 if(!points.length)return;sigilCtx.strokeStyle=sigilCtx.fillStyle=color;sigilCtx.lineWidth=4;sigilCtx.lineCap=sigilCtx.lineJoin='round';sigilCtx.beginPath();sigilCtx.moveTo(points[0].x,points[0].y);for(const p of points.slice(1))sigilCtx.lineTo(p.x,p.y);if(points.length===1){sigilCtx.arc(points[0].x,points[0].y,2,0,Math.PI*2);sigilCtx.fill();}else sigilCtx.stroke();
}
function sigilPreview(){
 sigilCtx.clearRect(0,0,800,360);const group=SigilModel.cluster(sigilDraft),included=new Set(group.strokes);
 for(const s of sigilDraft)drawSigilLine(s,included.has(s)?'#f0ece4':'#687386');
 if(sigilDrawing)drawSigilLine(sigilDrawing.points,'#8db6ff');
}
function refreshTrainingMode(){
 const sigil=$('trainMode').value==='sigil';$('gestureTrainingPane').hidden=sigil;$('sigilTrainingPane').hidden=!sigil;
 if($('trainDialog').open){(sigil?sigilCanvas:trainCanvas).focus();if(sigil){sigilPreview();sigilStatus();}}
}
$('trainMode').onchange=()=>{
 if(trainingGesture||sigilDrawing){$('trainMode').value=trainingGesture?'gesture':'sigil';return;}
 settleTraining(1);refreshTrainingMode();
};
for(const id of ['sigilTrainModel','sigilBrushModel'])$(id).onchange=e=>{
 if(sigilDrawing){e.target.value=sigilModelIndex;return;}
 sigilModelIndex=Number(e.target.value);sigilSession=null;saveSigilModels();sigilUI();
};
$('sigilAssist').addEventListener('change',()=>{if($('sigilAssist').checked)$('assist').checked=false;sigilSession=null;queuePrefs();});
$('assist').addEventListener('change',()=>{if($('assist').checked)$('sigilAssist').checked=false;sigilSession=null;queuePrefs();});
if($('sigilAssist').checked)$('assist').checked=false;
$('newSigilModel').onclick=()=>{if(sigilDrawing||!sigilModelsReady)return;if(sigilModels.length>=32){sigilStatus('Limit 32 modeli.');return;}sigilModels.push(SigilModel.create('Mój sigil '+(sigilModels.length+1)));sigilModelIndex=sigilModels.length-1;sigilSession=null;saveSigilModels();sigilUI();};
$('renameSigilModel').onclick=()=>{const name=$('sigilModelName').value.trim();if(!name)return;currentSigilModel().name=name.slice(0,60);saveSigilModels();sigilUI();};
$('acceptSigil').onclick=()=>{
 if(sigilDrawing||!sigilModelsReady)return;
 try{const result=SigilModel.learn(currentSigilModel(),sigilDraft);sigilDraft=[];sigilSession=null;saveSigilModels();sigilPreview();sigilStatus(`Nauczono sigil z ${result.included} linii. Pominięto odległe: ${result.excluded}.`);}
 catch(error){sigilStatus(error.message);}
};
$('undoSigil').onclick=()=>{if(sigilDrawing)return;sigilDraft.pop();sigilPreview();sigilStatus();};
$('clearSigil').onclick=()=>{if(sigilDrawing)return;sigilDraft=[];sigilPreview();sigilStatus();};
$('closeSigilTrain').onclick=()=>{if(!sigilDrawing)$('trainDialog').close();};
$('trainDialog').addEventListener('cancel',e=>{if(sigilDrawing)e.preventDefault();});
$('trainDialog').addEventListener('keydown',e=>{if($('trainMode').value!=='sigil'||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)||e.target.isContentEditable)return;if(e.key==='Backspace'){e.preventDefault();$('undoSigil').click();}});
function sigilPoint(e){const r=sigilCanvas.getBoundingClientRect();return {x:Math.max(0,Math.min(800,(e.clientX-r.left)*800/r.width)),y:Math.max(0,Math.min(360,(e.clientY-r.top)*360/r.height))};}
sigilCanvas.onpointerdown=e=>{if(e.button!==0||sigilDrawing||!sigilModelsReady)return;e.preventDefault();sigilCanvas.focus();sigilDrawing={id:e.pointerId,points:[sigilPoint(e)]};sigilCanvas.setPointerCapture(e.pointerId);sigilPreview();sigilStatus();};
function moveSigil(e){if(sigilDrawing?.id!==e.pointerId)return;for(const sample of [...(e.getCoalescedEvents?.()||[]),e]){const p=sigilPoint(sample);if(Math.hypot(p.x-sigilDrawing.points.at(-1).x,p.y-sigilDrawing.points.at(-1).y)<.5)continue;sigilDrawing.points.push(p);if(sigilDrawing.points.length>2048)sigilDrawing.points=sigilDrawing.points.filter((_,i)=>i%2===0||i===sigilDrawing.points.length-1);}sigilPreview();}
function finishSigil(e,cancel=false){
 if(sigilDrawing?.id!==e.pointerId)return;if(!cancel)moveSigil(e);const g=sigilDrawing;sigilDrawing=null;let note='';
 const sampled=GestureNetwork.resample(g.points);if(!cancel&&sampled?.length>=4){if(sigilDraft.length<64)sigilDraft.push(g.points);else note='Limit 64 linii na płótnie.';}
 sigilPreview();sigilStatus(note);
}
sigilCanvas.onpointermove=moveSigil;sigilCanvas.onpointerup=e=>finishSigil(e);sigilCanvas.onpointercancel=e=>finishSigil(e,true);sigilCanvas.onlostpointercapture=e=>finishSigil(e,true);
window.addEventListener('blur',()=>{if(sigilDrawing)finishSigil({pointerId:sigilDrawing.id},true);});
$('exportSigilModel').onclick=async()=>{
 if(sigilDrawing||!sigilModelsReady)return;const model=SigilModel.validate(currentSigilModel());
 await saveSigilModels();download(new Blob([JSON.stringify(model)],{type:'application/json'}),'layer-studio-sigil.siglj');sigilStatus('Zapisano model .siglj. Niezatwierdzony szkic pozostaje na płótnie.');
};
$('importSigilModel').onclick=()=>{if(!sigilDrawing)$('sigilModelFile').click();};
$('sigilModelFile').onchange=async e=>{
 const file=e.target.files[0];e.target.value='';if(!file)return;
 try{if(file.size>32*1024*1024)throw Error('Maksymalny rozmiar to 32 MB.');const model=SigilModel.validate(JSON.parse(await file.text()));if(sigilDrawing)throw Error('Zakończ pociągnięcie przed importem.');if(sigilModels.length>=32)throw Error('Limit 32 modeli.');sigilModels.push(model);sigilModelIndex=sigilModels.length-1;sigilSession=null;await saveSigilModels();sigilUI();sigilStatus('Zaimportowano model Sigil .siglj.');}
 catch(error){sigilStatus('Błąd importu: '+error.message);}
};
// Reuse the brush kernel and its single history transaction, including clipping.
// Restoring history resets the sequence; canvas identity also detects other edits.
function applySigilStroke(g){
 if(!sigilModelsReady)return;const model=currentSigilModel(),before=g.before.layers.find(l=>l.id===g.layer.id);
 const valid=sigilSession&&sigilSession.model===model&&sigilSession.layer===g.layer.id&&sigilSession.canvas===before?.c&&sigilSession.width===W&&sigilSession.height===H&&sigilSession.x===g.layer.x&&sigilSession.y===g.layer.y;
 if(!valid||!sigilSession.sequence.strokes.some(s=>SigilModel.near(s,g.points))){
  const sequence=SigilModel.start(model,g.points);sigilSession=sequence?{model,sequence,layer:g.layer.id,width:W,height:H,x:g.layer.x,y:g.layer.y}:null;
  if(!sequence){message(model.sigils.length?'Sigil: narysuj dłuższy gest początkowy.':'Sigil: najpierw naucz model w Sigil Train.');return;}
  sigilSession.canvas=g.layer.c;
  paintNextSigil(g,SigilModel.next(model,sequence));
 }else{paintNextSigil(g,SigilModel.next(model,sigilSession.sequence,g.points));sigilSession.canvas=g.layer.c;}
}
function paintNextSigil(g,points){
 if(!points){message('Sigil ukończony. Odległy gest rozpocznie nowy wzór.');return;}
 let region=null;for(let i=1;i<points.length;i++){const a={x:Math.round(points[i-1].x),y:Math.round(points[i-1].y)},b={x:Math.round(points[i].x),y:Math.round(points[i].y)};stroke(g.layer,a,b,g);region=union(region,paintRegion(g,a,b));}
 schedule(region);message('Sigil: dodano kolejny element. Cofnij usuwa gest i propozycję.');
}
sigilUI();
