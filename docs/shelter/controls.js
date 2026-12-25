function download(name,data,type='text/plain'){
 const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob([data],{type}))
 link.download='shelter-'+variant+'-'+name;link.click()
 setTimeout(()=>URL.revokeObjectURL(link.href),3000)
}
function brief(){
 const rows=['# Shelter 4 × 3 m — contractor brief','','Roof footprint, design '+variants[variant][0]+' · '+variants[variant][1]+'. Please check assumptions on site and quote including tax and delivery. List exclusions, schedule, payment terms and warranty.']
 groups.forEach((g,i)=>{
  const task=state.tasks[i]||{}
  if(!task.done)rows.push('','## '+g,questions[i],task.answer||'')
  for(const p of parts.filter(p=>p.g===i&&status(p.id)===1))
   rows.push('- '+p.id+' '+p.name+' ('+p.sizes+' mm) — '+(state.notes[p.id].memo||questions[i]))
 })
 download('questions.md',rows.join('\n'))
}
function csv(){
 const rows=parts.map(p=>[p.id,p.name,mm(p.w),mm(p.h),mm(p.length),p.wood?'yes':'no',statuses[status(p.id)]].join(';'))
 download('model.csv','\ufeffID;Element;A_mm;B_mm;Length_mm;Timber;Status\r\n'+rows.join('\r\n'),'text/csv')
}
function restore(){
 const input=$('#import')
 input.onchange=async()=>{
  try{
   const {version,data}=JSON.parse(await input.files[0].text())
   if((data.variant||'mono')!==variant)return toast('Switch to the design matching this backup.')
   if(version!==1||!Array.isArray(data.offers)||!data.offers.every(o=>Array.isArray(o.scope))||
     !data.notes||!data.tasks||!data.panels||!Array.isArray(data.hidden)||
     !Object.keys(initial()).every(k=>Number.isFinite(data[k]))||
     (data.only&&!parts.some(p=>p.id===data.only))||
     (data.selected&&!parts.some(p=>p.id===data.selected)))throw Error()
   if(confirm('Replace current data with this backup?')){
    window.onpagehide=null
    localStorage.setItem(variantKey(variant),JSON.stringify(data));location.reload()
   }
  }catch{toast('Cannot restore backup. Check file and storage.')}
 }
 input.click()
}
function reveal(el){
 el.open=true
 place(Object.keys(panels).find(k=>panels[k].contains(el)))
 el.scrollIntoView({block:'nearest'});refresh()
}
stage.addEventListener('click',e=>{
 const btn=e.target.closest('[data-action]')
 if(!btn)return
 const {action,arg}=btn.dataset
 switch(action){
  case 'select':selectPart(arg);return
  case 'isolate':
   state.only=state.only?'':state.selected
   if(state.only){state.spread=false;state.x=state.y=0;state.zoom=1}
   break
  case 'similar':case 'group':{
   const arr=parts.filter(p=>action==='group'?p.g===+arg:p.code===chosen().code)
   openPanel('list')
   $('#results').innerHTML=arr.map(partRow).join('')
   place('list');return
  }
  case 'task':openPanel('tasks');reveal($('[data-task="'+arg+'"]'));return
  case 'all':case 'frame':
   state.hidden=action==='all'?[]:[0,6,7,8];state.only='';break
  case 'add':
   state.offers.push({scope:[]});openPanel('offers')
   reveal(panels.offers.querySelector('details:last-child'));return
  case 'remove':
   if(confirm('Delete quote?')){state.offers.splice(+arg,1);openPanel('offers')}return
  case 'brief':brief();return
  case 'csv':csv();return
  case 'backup':download('backup.json',JSON.stringify({version:1,data:state}),'application/json');return
  case 'restore':restore();return
 }
 updateOthers()
})
for(const k of ['full','measure','home','explode'])$('#'+k).innerHTML=icon(k==='explode'?'layers':k)
$('#measure').onclick=()=>{state.dims=!state.dims;sync()}
$('#explode').onclick=()=>{state.only='';state.spread=!state.spread;updateOthers()}
$('#full').onclick=async()=>{
 try{
  if(document.fullscreenElement)await document.exitFullscreen()
  else await stage.requestFullscreen()
 }catch{toast('Full screen unavailable.')}
}
$('#home').onclick=()=>{
 Object.assign(state,initial(),{spread:false,only:'',hidden:[],panels:{},selected:''})
 $('#view').selectedIndex=0
 for(const el of Object.values(panels))el.hidden=true
 sync()
}
$('#minus').onclick=()=>{zoom(.82);sync()}
$('#plus').onclick=()=>{zoom(1/.82);sync()}
$('#view').onchange=e=>{
 const [yaw,pitch]=[[.53,.39],[0,0],[Math.PI/2,0],[0,Math.PI/2]][e.target.selectedIndex]
 Object.assign(state,initial(),{yaw,pitch});sync()
}
$('#view').selectedIndex=state.pitch===Math.PI/2?3:state.pitch===0?(state.yaw===0?1:2):0
function resize(){
 for(const k in panels)if(opened(k))place(k)
 refresh()
}
const selector=$('#roof')
selector.innerHTML=['mono','hip','light','step','short'].map((v,i)=>'<option value="'+v+'">'+(i+1)+' · '+variants[v][0]+'</option>').join('')
selector.value=variant
selector.onchange=()=>{
 const camera=Object.fromEntries(Object.keys(initial()).map(k=>[k,state[k]]))
 save()
 loadVariant(selector.value)
 Object.assign(state,camera,{only:'',selected:'',hidden:[]})
 panels.part.hidden=true
 hover='';hits=null;$('#tip').textContent=''
 for(const k in panels)if(opened(k)){fill(k);place(k)}
 sync()
 toast(variants[variant][1])
}
window.onresize=resize
window.onpagehide=save
const observer=new ResizeObserver(resize)
Object.values(panels).forEach(el=>observer.observe(el))
sync()
