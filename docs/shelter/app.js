const icons={
 list:'M4 5h16M4 12h16M4 19h16',
 layers:'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
 tasks:'M3 6l2 2 4-5M12 6h9M3 16l2 2 4-5M12 16h9',
 offers:'M3 7h18v14H3zM8 7V3h8v4M3 12h18M12 11v3',
 files:'M5 3h10l4 4v14H5zM9 10h6M9 15h6',
 full:'M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6',
 home:'M2 12h5m10 0h5M12 2v5m0 10v5M5 12a7 7 0 1 1 14 0 7 7 0 1 1-14 0',
 measure:'M3 16 16 3l5 5L8 21zM7 12l2 2m2-6 2 2m2-6 2 2'
}
const icon=k=>'<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[k]+'"/></svg>'
const titles={list:'Parts',layers:'Layers',tasks:'Decisions',offers:'Quotes',files:'Materials',part:'Part details'}
const panels={},opened=k=>!panels[k].hidden
let layer=10
for(const [k,title] of Object.entries(titles)){
 if(k!=='part'){
  const btn=document.createElement('button')
  btn.innerHTML=icon(k)+title
  btn.onclick=()=>opened(k)?closePanel(k):openPanel(k)
  btn.id='tab-'+k;$('#tabs').append(btn)
 }
 const el=panels[k]=document.createElement('section')
 el.hidden=true;el.className='panel'
 el.innerHTML='<div class="handle">'+title+'<button aria-label="Close">×</button></div><div class="content"></div>'
 stage.append(el)
 el.onpointerdown=()=>el.style.zIndex=++layer
 const handle=el.firstChild
 handle.firstElementChild.onclick=()=>closePanel(k)
 handle.onpointerdown=e=>{
  if(e.target!==handle)return
  handle.setPointerCapture(e.pointerId)
  const dx=e.clientX-el.offsetLeft,dy=e.clientY-el.offsetTop
  handle.onpointermove=m=>{
   state.panels[positionKey(k)]=[m.clientX-dx,m.clientY-dy]
   place(k)
  }
  handle.onlostpointercapture=()=>{handle.onpointermove=null;save();refresh()}
 }
}
const positionKey=k=>k+(mobile()?'Mobile':'Desktop')
function place(k){
 const el=panels[k],pad=mobile()?8:18
 const [x,y]=state.panels[positionKey(k)]||[mobile()?(innerWidth-el.offsetWidth)/2:innerWidth-el.offsetWidth-pad,mobile()?innerHeight-68-el.offsetHeight:94]
 el.style.left=clamp(x,4,innerWidth-el.offsetWidth-4)+'px'
 el.style.top=clamp(y,mobile()?108:82,innerHeight-el.offsetHeight-5)+'px'
}
function openPanel(k){
 for(const j in panels)if(j!==k&&(mobile()||!state.panels[positionKey(j)]))panels[j].hidden=true
 const el=panels[k]
 el.hidden=false;el.style.zIndex=++layer
 fill(k);place(k);sync()
}
function closePanel(k){
 panels[k].hidden=true;sync()
}
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const button=(action,label,arg='',cls='')=>'<button class="'+cls+'" data-action="'+action+'" data-arg="'+esc(arg)+'">'+label+'</button>'
const dot=n=>'<span class="dot" style="background:'+rgb(palette[n])+'"></span>'
const chosen=()=>parts.find(p=>p.id===state.selected)
const partRow=p=>button('select',dot(status(p.id))+p.id+' · '+p.name+'<small>'+mm(p.length)+' mm</small>',p.id,'item'+(p===chosen()?' active':''))
const checks=(items,checked,attr)=>items.map((s,i)=>'<label><input type="checkbox" '+attr+'="'+i+'" '+(checked(i)?'checked':'')+'> '+s+'</label>').join('')
function selectPart(id){
 const p=parts.find(p=>p.id===id)
 state.selected=id
 state.hidden=state.hidden.filter(g=>g!==p.g)
 if(state.only)state.only=id
 else if(p.g===6&&!state.hidden.includes(7))state.hidden.push(7)
 if(opened('layers'))fill('layers')
 if(opened('list'))panels.list.hidden=true
 openPanel('part')
}
function sync(){
 const done=groups.filter((_,i)=>state.tasks[i]?.done).length
 const follow=parts.filter(p=>status(p.id)===1).length
 $('#info').innerHTML='<b>'+parts.length+' parts</b>　·　'+done+'/'+groups.length+' decisions'+(follow?'　·　'+follow+' flagged':'')+(state.only?'　·　'+button('isolate','Show all'):'')
 $('#info').style.pointerEvents=state.only?'auto':'none'
 for(const k in panels)$('#tab-'+k)?.classList.toggle('active',opened(k))
 $('#measure').classList.toggle('active',state.dims)
 $('#explode').classList.toggle('active',state.spread)
 save();refresh()
}
const note=(attr,value,placeholder)=>'<textarea '+attr+' placeholder="'+placeholder+'">'+esc(value)+'</textarea>'
const checklist=['Owner timber and milling','Base and anchors','Frame and fasteners','Roof and flashing','Drainage','Delivery and cleanup','Written warranty','References checked']
function offerSummary(){
 const sorted=state.offers.map((o,i)=>({...o,i})).sort((a,b)=>(+a.price||Infinity)-(+b.price||Infinity))
 return sorted.map(o=>'<div class="callout"><b>'+esc(o.name||'Quote '+(o.i+1))+'</b> · '+(Number(o.price)>0?Number(o.price).toLocaleString('en-GB')+' PLN':'no price')+'<br>'+o.scope.filter(Boolean).length+'/8 confirmed · '+esc(o.date||'no date')+'<br><small>'+esc(checklist.filter((_,i)=>!o.scope[i]).join(', ')||'All items confirmed')+'</small></div>').join('')
}
function offer(o,i){
 const input=(key,title,type='text')=>'<label>'+title+'<input type="'+type+'" '+(type==='number'?'min="0" step="0.01"':'')+' data-field="'+key+'" value="'+esc(o[key])+'"></label>'
 return '<details data-offer="'+i+'"><summary>Quote '+(i+1)+' · '+esc(o.name||'Enter details')+'</summary>'+
 input('name','Contractor')+input('price','Total incl. tax and travel (PLN)','number')+input('date','Date','date')+
 checks(checklist,j=>o.scope[j],'data-check')+note('data-field="comment"',o.comment,'Contact, exclusions, deposit, warranty…')+
 button('remove','Delete quote',i)+'</details>'
}
function content(k){
 if(k==='list')return '<input id="search" type="search" placeholder="Search by name or ID…"><div id="results">'+parts.map(partRow).join('')+'</div>'
 if(k==='layers')return '<div class="row">'+button('all','Show all')+button('frame','Frame only')+'</div>'+
 checks(groups,i=>!state.hidden.includes(i),'data-group')+
 '<div class="callout">'+checks(['Colour by status'],()=>state.map,'data-map')+statuses.map((s,i)=>dot(i)+s).join('<br>')+'</div>'
 if(k==='part'){
  const p=chosen(),n=state.notes[p.id]||{}
  return '<h3>'+p.id+' · '+p.name+'</h3><b>'+p.sizes+' mm</b><p class="muted">Section × model length'+(p.wood?' · timber':'')+'</p>'+
   '<div class="row">'+button('isolate',state.only?'Full model':'Isolate')+button('similar','Similar ('+parts.filter(q=>q.code===p.code).length+')')+'</div>'+
   '<label>Status<select id="status">'+statuses.map((s,i)=>'<option '+(i===status(p.id)?'selected':'')+'>'+s+'</option>').join('')+'</select></label>'+
   (p.joinery?'<div class="callout">'+esc(p.joinery)+'</div>':'')+note('id="memo"',n.memo,'Note for '+p.id+'…')+
   '<div class="callout">'+questions[p.g]+'</div>'+button('task','Decisions · '+groups[p.g],p.g,'primary')
 }
 if(k==='tasks'){
  const follow=parts.filter(p=>status(p.id)===1)
  return '<h3>Contractor questions</h3>'+button('brief','Download questions (.md)','','primary')+
   (follow.length?'<p>Flagged for follow-up</p>'+follow.map(partRow).join(''):'')+
   groups.map((g,i)=>'<details data-task="'+i+'"><summary>'+dot(state.tasks[i]?.done?2:1)+g+'</summary><p>'+questions[i]+'</p>'+
    note('data-answer="'+i+'"',state.tasks[i]?.answer,'Answer, contact, date…')+
    checks(['Agreed'],()=>state.tasks[i]?.done,'data-done')+button('group','Show parts',i)+'</details>').join('')+
    '<p class="muted">Group and part statuses are independent.</p>'
 }
 if(k==='offers')return button('add','+ Add contractor','','primary')+
  '<p class="muted">Compare tax-inclusive quotes for the same scope. Unconfirmed items appear below the price.</p><div id="comparison">'+offerSummary()+'</div>'+state.offers.map(offer).join('')
 if(k==='files')return '<h3>'+variants[variant][0]+'</h3>'+(variant==='short'?'<p>Longest stock piece '+mm(Math.max(...timber.map(p=>p.length)))+' mm. Factory lamination concept only. Joints are schematic. Do not assemble from this drawing.</p>':'')+'<h3>'+timber.length+' timber pieces · '+volume.toFixed(3)+' m³</h3><p class="muted">Dimensions in mm before waste. For estimates only. An engineer must verify sections, joints and foundations.</p>'+
 bundles.map(arr=>'<div class="row"><span>'+arr[0].name+'<br><small>'+arr[0].sizes+'</small></span><b>'+arr.length+' pcs</b></div>').join('')+
 button('csv','All parts · CSV','','primary')+
 '<div class="callout">Roof footprint 4 × 3 m · '+variants[variant][1]+'. Notes, quotes and backups are specific to this design.</div>'+
 '<div class="row">'+button('backup','Download backup')+button('restore','Restore backup')+'</div><input hidden type="file" id="import" accept=".json">'
}
function fill(k){panels[k].lastChild.innerHTML=content(k)}
function updateOthers(except){
 for(const k of ['part','layers','tasks','list'])if(k!==except&&opened(k))fill(k)
 sync()
}
stage.addEventListener('input',e=>{
 const t=e.target,d=t.dataset,offerEl=t.closest('[data-offer]'),task=t.closest('[data-task]')
 if(t.id==='search'){
  const s=t.value.toLocaleLowerCase('en').trim()
  $('#results').innerHTML=parts.filter(p=>(p.id+' '+p.name).toLocaleLowerCase('en').includes(s)).map(partRow).join('')||'No results'
 }else if(t.id==='status'||t.id==='memo'){
  const n=state.notes[state.selected]??={}
  if(t.id==='status'){n.status=t.selectedIndex;updateOthers('part')}
  else n.memo=t.value
 }else if(d.group!==undefined){
  state.only=''
  state.hidden=groups.map((_,i)=>i).filter(i=>!$('[data-group="'+i+'"]').checked)
  if(opened('part'))fill('part')
 }else if(d.map!==undefined)state.map=t.checked
 else if(task){
  const q=state.tasks[task.dataset.task]??={}
  if(d.done!==undefined){q.done=t.checked;task.querySelector('.dot').style.background=rgb(palette[q.done?2:1])}
  else q.answer=t.value
 }else if(offerEl){
  const o=state.offers[offerEl.dataset.offer]
  if(d.field)o[d.field]=t.value
  else o.scope[d.check]=t.checked
  offerEl.querySelector('summary').textContent='Quote '+(+offerEl.dataset.offer+1)+' · '+(o.name||'Enter details')
  $('#comparison').innerHTML=offerSummary()
 }
 sync()
})
