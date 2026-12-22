function download(name,data,type='text/plain'){
 const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob([data],{type}))
 link.download='wiata-'+name;link.click()
 setTimeout(()=>URL.revokeObjectURL(link.href),3000)
}
function brief(){
 const rows=['# Wiata 4 × 3 m — rozmowa z wykonawcą','','Obrys dachu, wariant jednospadowy, własne drewno. Proszę o sprawdzenie założeń na miejscu, wycenę brutto z transportem oraz wskazanie wyłączeń, terminu, płatności i gwarancji.']
 groups.forEach((g,i)=>{
  const task=state.tasks[i]||{}
  if(!task.done)rows.push('','## '+g,questions[i],task.answer||'')
  for(const p of parts.filter(p=>p.g===i&&status(p.id)===1))
   rows.push('- '+p.id+' '+p.name+' ('+p.sizes+' mm) — '+(state.notes[p.id].memo||questions[i]))
 })
 download('pytania.md',rows.join('\n'))
}
function csv(){
 const rows=parts.map(p=>[p.id,p.name,mm(p.w),mm(p.h),mm(p.length),p.wood?'tak':'nie',statuses[status(p.id)]].join(';'))
 download('model.csv','\ufeffID;Element;A_mm;B_mm;Długość_mm;Drewno;Status\r\n'+rows.join('\r\n'),'text/csv')
}
function restore(){
 const input=$('#import')
 input.onchange=async()=>{
  try{
   const {version,data}=JSON.parse(await input.files[0].text())
   if(version!==1||!Array.isArray(data.offers)||!data.offers.every(o=>Array.isArray(o.scope))||
     !data.notes||!data.tasks||!data.panels||!Array.isArray(data.hidden)||
     !Object.keys(initial()).every(k=>Number.isFinite(data[k]))||
     (data.only&&!parts.some(p=>p.id===data.only))||
     (data.selected&&!parts.some(p=>p.id===data.selected)))throw Error()
   if(confirm('Zastąpić bieżące dane kopią?')){
    localStorage.setItem(key,JSON.stringify(data));location.reload()
   }
  }catch{toast('Nie można wczytać kopii. Sprawdź plik i pamięć.')}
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
   if(confirm('Usunąć ofertę?')){state.offers.splice(+arg,1);openPanel('offers')}return
  case 'brief':brief();return
  case 'csv':csv();return
  case 'backup':download('kopia.json',JSON.stringify({version:1,data:state}),'application/json');return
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
 }catch{toast('Przeglądarka nie obsługuje pełnego ekranu.')}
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
window.onresize=resize
window.onpagehide=save
const observer=new ResizeObserver(resize)
Object.values(panels).forEach(el=>observer.observe(el))
sync()

