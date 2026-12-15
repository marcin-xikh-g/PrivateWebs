'use strict';
let sigilModels=[SigilModel.create()],sigilModelIndex=0,sigilModelsReady=false;
let sigilDraft=[],sigilDrawing=null,sigilSession=null,sigilNotice='',sigilTrial=null;
let sigilSessions=[];
// The two trainers share portable models, but keep independent working canvases.
let sigilTrainerMode='sigil',sigilSide=0;
const sigilRegions=[{draft:[],reference:null},{draft:[],reference:null}];
const sigilTrainerStates={sigil:{side:0,trial:null},wiggle:{draft:[],trial:null}};
sigilDraft=sigilRegions[0].draft;
function setSigilDraft(points){sigilDraft=points;if(sigilTrainerMode==='sigil')sigilRegions[sigilSide].draft=points;}
function selectSigilRegion(side){if(sigilDrawing)return;sigilSide=side;sigilDraft=sigilRegions[side].draft;sigilPreview();sigilStatus();}
let sigilSavePromise=Promise.resolve(),sigilDirty=false,sigilWriting=false;
const sigilCanvas=$('sigilCanvas'),sigilCtx=sigilCanvas.getContext('2d');
function currentSigilModel(){return sigilModels[sigilModelIndex];}
function resetSigilSession(){sigilSession=null;sigilSessions=[];}
function sigilStatus(note=''){
 const group=SigilModel.cluster(sigilDraft),m=currentSigilModel();
 const draftReady=group.strokes.length>=2,split=sigilTrainerMode==='sigil',trial=sigilTrial;
 $('sigilStatus').textContent=[note,`${m.name} · nauczone sigile: ${m.statistics.sigilsTrained} · gesty: ${m.statistics.gesturesTrained}.`,split?`Rysujesz: ${sigilSide?'prawy':'lewy'} region.`:'Wiggle Train.',trial?`${split?'Próba w '+(trial.side?'prawym':'lewym')+' regionie. ':''}Próba ${trial.attempt+1}: 1 gest wejściowy + ${trial.paths.length-1} dorysowanych = ${trial.count} linii. Oceny +${trial.model.ratings?.accepted||0} / −${trial.model.ratings?.rejected||0}.`:'',sigilDraft.length?`Bieżąca grupa: ${group.strokes.length} linii · pomijane odległe: ${group.excluded.length}.`:!trial?'Narysuj co najmniej dwie pobliskie linie i zaakceptuj całość.':'',sigilNotice].filter(Boolean).join(' ');
 $('acceptSigil').disabled=!sigilModelsReady||!!sigilDrawing||!sigilTrial&&group.strokes.length<2;
 $('acceptSigil').textContent=draftReady&&split?'Akceptuj '+(sigilSide?'prawy → lewy':'lewy → prawy'):trial?'Akceptuj próbę +1':'Akceptuj sigil i ucz';
 $('undoSigil').textContent=sigilTrial?'Inny wariant −1 (Backspace)':'Cofnij linię (Backspace)';
 $('cancelSigilTrial').hidden=!sigilTrial;
 $('undoSigil').disabled=!!sigilDrawing||!sigilDraft.length&&!trial;
 $('clearSigil').disabled=!!sigilDrawing||!sigilDraft.length&&!(split?sigilRegions[sigilSide].reference||trial?.side===sigilSide:trial);
 $('clearSigil').textContent=split?'Wyczyść region':'Wyczyść płótno';
 $('sigilLeftRegion').setAttribute('aria-pressed',String(sigilSide===0));$('sigilRightRegion').setAttribute('aria-pressed',String(sigilSide===1));
}
function sigilUI(){
 for(const id of ['sigilTrainModel','sigilBrushModel']){const el=$(id);el.replaceChildren();sigilModels.forEach((m,i)=>{const o=document.createElement('option');o.value=i;o.textContent=m.name;el.append(o);});el.value=sigilModelIndex;el.disabled=!sigilModelsReady;}
 $('sigilModelName').value=currentSigilModel().name;
 for(const id of ['sigilTrainStrategy','sigilBrushStrategy']){const el=$(id);el.replaceChildren();for(const s of SigilModel.strategies){const o=document.createElement('option');o.value=s.id;o.textContent=s.label;el.append(o);}el.value=currentSigilModel().strategy||'sequence';el.disabled=!sigilModelsReady;}
 $('sigilStrategyHelp').textContent=SigilModel.strategies.find(s=>s.id===(currentSigilModel().strategy||'sequence')).description;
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
 sigilCtx.clearRect(0,0,800,360);
 if(sigilTrainerMode==='sigil'){
  for(let side=0;side<2;side++){
   sigilCtx.save();sigilCtx.beginPath();sigilCtx.rect(side*400,27,400,333);sigilCtx.clip();sigilCtx.translate(side*400,0);
   const r=sigilRegions[side],trial=sigilTrial?.side===side?sigilTrial:null;
   if(trial)trial.paths.forEach((s,i)=>drawSigilLine(s,i?'#8db6ff':'#f0ece4'));
   else if(r.draft.length){const included=new Set(SigilModel.cluster(r.draft).strokes);for(const s of r.draft)drawSigilLine(s,included.has(s)?'#f0ece4':'#687386');}
   else if(r.reference){const ref=r.reference,included=new Set(SigilModel.cluster(ref.paths).strokes);ref.paths.forEach((s,i)=>drawSigilLine(s,ref.generated?(i?'#8db6ff':'#f0ece4'):included.has(s)?'#f0ece4':'#687386'));}
   if(sigilDrawing?.side===side)drawSigilLine(sigilDrawing.points,'#8db6ff');sigilCtx.restore();
  }
  sigilCtx.strokeStyle='#49566b';sigilCtx.lineWidth=1;sigilCtx.beginPath();sigilCtx.moveTo(400,0);sigilCtx.lineTo(400,360);sigilCtx.stroke();
  sigilCtx.font='12px system-ui';sigilCtx.fillStyle=sigilSide===0?'#8db6ff':'#a0a9b8';sigilCtx.fillText('LEWY'+(sigilTrial?.side===0?' · próba':'')+(sigilSide===0?' · rysujesz':''),12,18);sigilCtx.fillStyle=sigilSide===1?'#8db6ff':'#a0a9b8';sigilCtx.fillText('PRAWY'+(sigilTrial?.side===1?' · próba':'')+(sigilSide===1?' · rysujesz':''),412,18);return;
 }
 const group=SigilModel.cluster(sigilDraft),included=new Set(group.strokes);
 if(sigilTrial){sigilTrial.paths.forEach((s,i)=>drawSigilLine(s,i?'#8db6ff':'#f0ece4'));return;}
 for(const s of sigilDraft)drawSigilLine(s,included.has(s)?'#f0ece4':'#687386');
 if(sigilDrawing)drawSigilLine(sigilDrawing.points,'#8db6ff');
}
function settleSigilTrial(value){if(!sigilTrial)return;const t=sigilTrial;SigilModel.rate(t.model,t.session,value);if(sigilTrainerMode==='sigil'&&value>0)sigilRegions[t.side].reference={paths:t.paths,generated:true};sigilTrial=null;saveSigilModels();}
function generateSigilTrial(){
 const t=sigilTrial;if(!t)return;
 const session=SigilModel.start(t.model,t.seed,Math.random,{strategy:t.model.strategy||'sequence',sampleIndex:t.model.strategy==='style'?undefined:t.sampleIndex,anchor:t.anchor,count:t.count,attempt:t.attempt});
 if(!session)throw Error('Nie udało się dopasować gestu próby.');
 const paths=[t.seed.map(p=>({...p}))];for(let i=1;i<t.count;i++){const path=SigilModel.next(t.model,session);if(!path)throw Error('Niepełny sigil próbny.');paths.push(path);}
 const split=sigilTrainerMode==='sigil',width=split?400:800,b=SigilModel.bounds(paths),scale=Math.min(1,(width-40)/Math.max(1,b.r-b.x),(split?290:320)/Math.max(1,b.b-b.y)),dx=b.x<20||b.r>width-20||scale<1?width/2-(b.x+b.r)*scale/2:0,dy=b.y<(split?40:20)||b.b>340||scale<1?(split?190:180)-(b.y+b.b)*scale/2:0;
 t.paths=paths.map(s=>s.map(p=>({x:p.x*scale+dx,y:p.y*scale+dy})));t.session=session;sigilPreview();sigilStatus();
}
function rejectSigilTrial(){if(!sigilTrial||sigilDrawing)return;SigilModel.rate(sigilTrial.model,sigilTrial.session,-1);sigilTrial.attempt++;generateSigilTrial();saveSigilModels();sigilStatus();}
function refreshTrainingMode(){
 const mode=$('trainMode').value,sigil=mode!=='gesture';$('gestureTrainingPane').hidden=sigil;$('sigilTrainingPane').hidden=!sigil;
 if(sigil&&mode!==sigilTrainerMode){const previous=sigilTrainerStates[sigilTrainerMode];previous.trial=sigilTrial;if(sigilTrainerMode==='sigil')previous.side=sigilSide;else previous.draft=sigilDraft;sigilTrainerMode=mode;const next=sigilTrainerStates[mode];sigilTrial=next.trial;if(mode==='sigil'){sigilSide=next.side;sigilDraft=sigilRegions[sigilSide].draft;}else sigilDraft=next.draft;if(sigilTrial&&sigilTrial.model!==currentSigilModel()){const owner=sigilModels.indexOf(sigilTrial.model);if(owner>=0){sigilModelIndex=owner;resetSigilSession();sigilUI();saveSigilModels();}}}
 const split=sigilTrainerMode==='sigil';$('sigilRegionControls').hidden=!split;
 $('sigilTrainIntro').textContent=split?'Narysuj sigil w lewym lub prawym regionie i zaakceptuj. Rysunek zostaje po swojej stronie, a po przeciwnej pojawia się jeden skopiowany gest i dorysowana reszta. Odległe, szare linie są pomijane w treningu.':'Wiggle Train: narysuj sigil i zaakceptuj całość. Model uczy się grupy i zastępuje rysunek próbą na tym samym płótnie. Odległe, szare linie są pomijane.';
 $('sigilTrainInstructions').textContent=split?'Lewy → prawy, prawy → lewy. Backspace rolluje próbę po drugiej stronie (−1), zachowując rysunek źródłowy. Biały gest jest skopiowany, reszta jest niebieska; liczba linii pozostaje taka sama. \\ anuluje próbę (−5). Zacznij rysować w dowolnym regionie, aby zrobić tam nowy sigil.':'Po akceptacji biały gest pochodzi z Twojego sigila, niebieskie linie dorysowuje model. Backspace daje −1 i tworzy inny wariant; \\ daje −5 i usuwa próbę. Akceptacja próby lub nowy rysunek daje +1. Nowy rysunek zastępuje cały podgląd.';
 sigilCanvas.setAttribute('aria-label',split?'Sigil Train. Lewy i prawy region do rysowania sigili.':'Wiggle Train. Narysuj wiele pobliskich linii tworzących jeden sigil.');
 if($('trainDialog').open){(sigil?sigilCanvas:trainCanvas).focus();if(sigil){sigilPreview();sigilStatus();}}
}
$('trainMode').onchange=()=>{
 if(trainingGesture||sigilDrawing){$('trainMode').value=trainingGesture?'gesture':sigilTrainerMode;return;}
 settleTraining(1);refreshTrainingMode();
};
for(const id of ['sigilTrainModel','sigilBrushModel'])$(id).onchange=e=>{
 if(sigilDrawing){e.target.value=sigilModelIndex;return;}
 settleSigilTrial(1);sigilModelIndex=Number(e.target.value);resetSigilSession();saveSigilModels();sigilUI();sigilPreview();
};
for(const id of ['sigilTrainStrategy','sigilBrushStrategy'])$(id).onchange=e=>{
 if(sigilDrawing){e.target.value=currentSigilModel().strategy||'sequence';return;}
 currentSigilModel().strategy=e.target.value;resetSigilSession();if(sigilTrial){sigilTrial.attempt=0;generateSigilTrial();}saveSigilModels();sigilUI();
};
$('sigilAssist').addEventListener('change',()=>{if($('sigilAssist').checked)$('assist').checked=false;resetSigilSession();queuePrefs();});
$('assist').addEventListener('change',()=>{if($('assist').checked)$('sigilAssist').checked=false;resetSigilSession();queuePrefs();});
if($('sigilAssist').checked)$('assist').checked=false;
$('newSigilModel').onclick=()=>{if(sigilDrawing||!sigilModelsReady)return;if(sigilModels.length>=32){sigilStatus('Limit 32 modeli.');return;}settleSigilTrial(1);sigilModels.push(SigilModel.create('Mój sigil '+(sigilModels.length+1)));sigilModelIndex=sigilModels.length-1;resetSigilSession();saveSigilModels();sigilUI();sigilPreview();};
$('renameSigilModel').onclick=()=>{const name=$('sigilModelName').value.trim();if(!name)return;currentSigilModel().name=name.slice(0,60);saveSigilModels();sigilUI();};
$('acceptSigil').onclick=()=>{
 if(sigilDrawing||!sigilModelsReady)return;
 if(sigilTrial&&!(sigilTrainerMode==='sigil'&&SigilModel.cluster(sigilDraft).strokes.length>=2)){settleSigilTrial(1);sigilPreview();sigilStatus('Zaakceptowano próbę +1.');return;}
 try{const original=sigilDraft,group=SigilModel.cluster(original).strokes,result=SigilModel.learn(currentSigilModel(),original),anchor=Math.floor(Math.random()*group.length),side=1-sigilSide;
  if(sigilTrainerMode==='sigil'){sigilRegions[sigilSide].reference={paths:original,generated:false};sigilRegions[side].draft=[];sigilRegions[side].reference=null;}
  setSigilDraft([]);resetSigilSession();sigilTrial={model:currentSigilModel(),seed:group[anchor].map(p=>({...p})),anchor,count:group.length,sampleIndex:currentSigilModel().sigils.length-1,attempt:0,paths:[],side};generateSigilTrial();saveSigilModels();sigilStatus(`Nauczono sigil z ${result.included} linii. Pominięto odległe: ${result.excluded}.`);}
 catch(error){sigilStatus(error.message);}
};
$('undoSigil').onclick=()=>{if(sigilDrawing)return;if(sigilTrial){rejectSigilTrial();return;}sigilDraft.pop();sigilPreview();sigilStatus();};
$('cancelSigilTrial').onclick=()=>{if(sigilDrawing||!sigilTrial)return;settleSigilTrial(-5);sigilPreview();sigilStatus('Anulowano próbę −5.');};
$('clearSigil').onclick=()=>{if(sigilDrawing)return;if(sigilTrainerMode==='wiggle'||sigilTrial?.side===sigilSide)sigilTrial=null;if(sigilTrainerMode==='sigil')sigilRegions[sigilSide].reference=null;setSigilDraft([]);sigilPreview();sigilStatus();};
$('sigilLeftRegion').onclick=()=>selectSigilRegion(0);$('sigilRightRegion').onclick=()=>selectSigilRegion(1);
$('closeSigilTrain').onclick=()=>{if(!sigilDrawing)$('trainDialog').close();};
$('trainDialog').addEventListener('cancel',e=>{if(sigilDrawing)e.preventDefault();});
$('trainDialog').addEventListener('keydown',e=>{if(!['sigil','wiggle'].includes($('trainMode').value)||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)||e.target.isContentEditable||e.ctrlKey||e.metaKey||e.altKey)return;if(e.key==='Backspace'){e.preventDefault();$('undoSigil').click();}else if(e.key==='\\'){e.preventDefault();$('cancelSigilTrial').click();}});
function sigilPoint(e){const r=sigilCanvas.getBoundingClientRect(),split=sigilTrainerMode==='sigil',side=sigilDrawing?.side??sigilSide;return {x:Math.max(split?4:0,Math.min(split?396:800,(e.clientX-r.left)*800/r.width-(split?side*400:0))),y:Math.max(split?30:0,Math.min(split?356:360,(e.clientY-r.top)*360/r.height))};}
sigilCanvas.onpointerdown=e=>{if(e.button!==0||sigilDrawing||!sigilModelsReady)return;e.preventDefault();const split=sigilTrainerMode==='sigil';if(sigilTrial){settleSigilTrial(1);if(!split)setSigilDraft([]);}if(split){const r=sigilCanvas.getBoundingClientRect();sigilSide=e.clientX-r.left<r.width/2?0:1;sigilDraft=sigilRegions[sigilSide].draft;if(sigilRegions[sigilSide].reference){sigilRegions[sigilSide].reference=null;setSigilDraft([]);}}sigilCanvas.focus();sigilDrawing={id:e.pointerId,side:sigilSide,points:[sigilPoint(e)]};sigilCanvas.setPointerCapture(e.pointerId);sigilPreview();sigilStatus();};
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
 try{if(file.size>32*1024*1024)throw Error('Maksymalny rozmiar to 32 MB.');const model=SigilModel.validate(JSON.parse(await file.text()));if(sigilDrawing)throw Error('Zakończ pociągnięcie przed importem.');if(sigilModels.length>=32)throw Error('Limit 32 modeli.');settleSigilTrial(1);sigilModels.push(model);sigilModelIndex=sigilModels.length-1;resetSigilSession();await saveSigilModels();sigilUI();sigilPreview();sigilStatus('Zaimportowano model Sigil .siglj.');}
 catch(error){sigilStatus('Błąd importu: '+error.message);}
};
// Reuse the brush kernel and its single history transaction, including clipping.
// Restoring history resets the sequence; canvas identity also detects other edits.
function sigilInkSeed(g,before){
 if(!before||!SigilModel.isTap(g.points))return null;
 const p=g.points[0],x=Math.round(p.x-g.layer.x),y=Math.round(p.y-g.layer.y),left=Math.max(0,x-32),top=Math.max(0,y-32),w=Math.min(before.c.width,left+65)-left,h=Math.min(before.c.height,top+65)-top;
 if(w<=0||h<=0)return null;const data=before.c.getContext('2d').getImageData(left,top,w,h).data;let seed=-1,best=10;
 for(let yy=Math.max(0,y-top-3);yy<Math.min(h,y-top+4);yy++)for(let xx=Math.max(0,x-left-3);xx<Math.min(w,x-left+4);xx++){const d=(xx+left-x)**2+(yy+top-y)**2;if(d<best&&data[(yy*w+xx)*4+3]){best=d;seed=yy*w+xx;}}
 if(seed<0)return null;
 // Recover a local line from existing ink too (e.g. after opening a project).
 // Only its connected component participates in the principal-axis estimate.
 const seen=new Set([seed]),queue=[seed],pixels=[];
 for(let k=0;k<queue.length;k++){const i=queue[k],xx=i%w,yy=Math.floor(i/w);pixels.push({x:xx+left+g.layer.x,y:yy+top+g.layer.y});for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const a=xx+dx,b=yy+dy,j=b*w+a;if(a>=0&&a<w&&b>=0&&b<h&&!seen.has(j)&&data[j*4+3]){seen.add(j);queue.push(j);}}}
 const center=pixels.reduce((a,p)=>({x:a.x+p.x/pixels.length,y:a.y+p.y/pixels.length}),{x:0,y:0});let xx=0,xy=0,yy=0;for(const q of pixels){const dx=q.x-center.x,dy=q.y-center.y;xx+=dx*dx;xy+=dx*dy;yy+=dy*dy;}
 const angle=.5*Math.atan2(2*xy,xx-yy),c=Math.cos(angle),s=Math.sin(angle),positions=pixels.map(q=>(q.x-center.x)*c+(q.y-center.y)*s),a=Math.min(-2,...positions),b=Math.max(2,...positions);
 return [{x:center.x+a*c,y:center.y+a*s},{x:center.x+b*c,y:center.y+b*s}];
}
function applySigilStroke(g){
 if(!sigilModelsReady)return;const model=currentSigilModel(),before=g.before.layers.find(l=>l.id===g.layer.id);
 const valid=s=>s&&s.model===model&&s.layer===g.layer.id&&s.canvas===before?.c&&s.width===W&&s.height===H&&s.x===g.layer.x&&s.y===g.layer.y;
 const inkSeed=sigilInkSeed(g,before);
 if(inkSeed){
  const c=g.layer.c.getContext('2d');c.save();c.setTransform(1,0,0,1,0,0);c.globalAlpha=1;c.globalCompositeOperation='source-over';c.clearRect(0,0,W,H);c.drawImage(before.c,0,0);c.restore();schedule();
  sigilSession=[...sigilSessions].reverse().find(s=>valid(s)&&SigilModel.onLine(g.points[0],s.sequence.strokes,Math.max(4,g.size/2+2)))||null;
 }
 if(!valid(sigilSession)||!inkSeed&&!sigilSession.sequence.strokes.some(s=>SigilModel.near(s,g.points))){
  const sequence=SigilModel.start(model,inkSeed||g.points);sigilSession=sequence?{model,sequence,layer:g.layer.id,width:W,height:H,x:g.layer.x,y:g.layer.y}:null;
  if(!sequence){for(const s of sigilSessions)if(valid(s))s.canvas=g.layer.c;message(model.sigils.length?'Sigil: narysuj dłuższy gest początkowy.':'Sigil: najpierw naucz model w Sigil Train.');return inkSeed?false:undefined;}
  sigilSessions.push(sigilSession);if(sigilSessions.length>16)sigilSessions.shift();
 }
 const fresh=sigilSession.sequence.used.length===1&&sigilSession.sequence.strokes.length===1;
 const points=SigilModel.next(model,sigilSession.sequence,fresh||inkSeed?undefined:g.points);paintNextSigil(g,points);
 for(const s of sigilSessions)if(valid(s)||s===sigilSession)s.canvas=g.layer.c;
 if(inkSeed&&!points)return false;
}
function paintNextSigil(g,points){
 if(!points){message('Sigil ukończony. Odległy gest rozpocznie nowy wzór.');return;}
 let region=null;for(let i=1;i<points.length;i++){const a={x:Math.round(points[i-1].x),y:Math.round(points[i-1].y)},b={x:Math.round(points[i].x),y:Math.round(points[i].y)};stroke(g.layer,a,b,g);region=union(region,paintRegion(g,a,b));}
 schedule(region);message('Sigil: dodano kolejny element. Cofnij usuwa gest i propozycję.');
}
sigilUI();
