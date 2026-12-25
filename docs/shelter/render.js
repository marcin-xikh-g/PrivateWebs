// Orthographic projection with depth and part ID buffers.
const $=s=>document.querySelector(s), canvas=$('canvas'), ctx=canvas.getContext('2d')
const stage=$('#stage'), mobile=()=>stage.clientWidth<=850
const key='privatewebs.shelter.v1'
const initial=()=>({yaw:.53,pitch:.39,zoom:1,x:0,y:0})
let state
let timer
function toast(s){
 $('output').textContent=s
 clearTimeout(timer)
 timer=setTimeout(()=>$('output').textContent='',3800)
}

const variantKey=v=>v==='mono'?key:key+'.'+v
let variant='mono'
try{
 const last=localStorage.getItem(key+'.active')
 if(Object.hasOwn(variants,last))variant=last
}catch{}
const defaults=()=>({ ...initial(),dims:true,spread:false,hidden:[],only:'',selected:'',notes:{},tasks:{},offers:[],panels:{},map:false })
function loadVariant(v){
 variant=v
 build(v)
 state=defaults()
 try{Object.assign(state,JSON.parse(localStorage.getItem(variantKey(v))??(v==='mono'?localStorage.getItem('privatewebs.wiata.v1'):null)))}catch{toast('Cannot read local data')}
 state.variant=v
}
loadVariant(variant)
function save(){
 try{localStorage.setItem(variantKey(variant),JSON.stringify(state));localStorage.setItem(key+'.active',variant)}
 catch{toast('Save failed. Download a backup.')}
}
const statuses=['Open','Follow up','Agreed'],palette=[[145,162,183],[240,143,39],[15,172,140]]
const status=id=>state.notes[id]?.status||0
const rgb=c=>'rgb('+c.join(',')+')'
let hits,W,H,dpr,scale,request,settle,hover=''
function refresh(moving=false){
 clearTimeout(settle)
 cancelAnimationFrame(request)
 request=requestAnimationFrame(()=>draw(moving))
 if(moving)settle=setTimeout(()=>refresh(),120)
}
function draw(moving){
 const w=stage.clientWidth,h=stage.clientHeight
 const panel=[...document.querySelectorAll('.panel:not([hidden])')].at(-1)
 let left=0,right=w,top=mobile()?148:104,bottom=h-(mobile()?62:102)
 if(panel){
  if(mobile())bottom=Math.max(top+130,panel.offsetTop)
  else if(panel.offsetLeft>w*.6)right=panel.offsetLeft
  else if(panel.offsetLeft+panel.offsetWidth<w*.4)left=panel.offsetLeft+panel.offsetWidth
 }
 const spread=state.spread?1:0
 dpr=Math.min(devicePixelRatio,2,Math.sqrt((moving?430000:2200000)/(w*h)))
 W=canvas.width=Math.round(w*dpr); H=canvas.height=Math.round(h*dpr)
 const a=state.yaw,b=state.pitch,C=Math.cos(a),S=Math.sin(a),c=Math.cos(b),s=Math.sin(b)
 scale=Math.max(15,Math.min((right-left)/5.95,(bottom-top)/(5.35+spread*1.6)))*state.zoom
 const k=scale*dpr,ox=((left+right)/2+state.x*w)*dpr,oy=((top+bottom)/2+state.y*h)*dpr
 const focus=state.only?parts.find(p=>p.id===state.only).center:[0,1.46+spread*.77,0]
 function project([x,y,z]){
  x-=focus[0];y-=focus[1];z-=focus[2]
  const t=x*S+z*C

  return [ox+k*(x*C-z*S),oy+k*(t*s-y*c),k*(t*c+y*s)]
 }
 function path(points){
  ctx.beginPath()
  for(const p of points){const [x,y]=project(p);ctx.lineTo(x,y)}
 }
 ctx.lineWidth=dpr
 for(let i=-20;i<=20;i++){
  ctx.strokeStyle=i%2?'#7295a112':'#7295a120'
  path([[i/2,0,-10],[i/2,0,10]]);ctx.stroke()
  path([[-10,0,i/2],[10,0,i/2]]);ctx.stroke()
 }
 const visible=p=>state.only?state.only===p.id:!state.hidden.includes(p.g)
 const center=p=>add(p.center,[0,spread*[0,.12,.24,.55,.42,.87,1.25,1.65,1.65][p.g],0])
 if(!state.only&&b>0){
  ctx.save();ctx.shadowBlur=22*dpr;ctx.shadowColor='#23394e55';ctx.fillStyle='#213c5026'
  path([[-2,0,-1.5],[2.25,0,-1.5],[2.25,0,1.7],[-2,0,1.7]]);ctx.fill();ctx.restore()
 }
 const frame=ctx.getImageData(0,0,W,H),pixels=frame.data
 hits=new Uint16Array(W*H)
 const depth=new Float32Array(W*H).fill(-Infinity)
 // Rasterise parallelograms in local u,v coordinates.
 function face(p,index,origin,A,B,shade,grain){
  const [x,y,z]=project(origin),[ax,ay,az]=sub(project(add(origin,A)),[x,y,z])
  const [bx,by,bz]=sub(project(add(origin,B)),[x,y,z]),det=ax*by-ay*bx
  if(Math.abs(det)<.01)return
  const i0=Math.max(0,Math.floor(x+Math.min(0,ax)+Math.min(0,bx)))
  const i1=Math.min(W,Math.ceil(x+Math.max(0,ax)+Math.max(0,bx)))
  const j0=Math.max(0,Math.floor(y+Math.min(0,ay)+Math.min(0,by)))
  const j1=Math.min(H,Math.ceil(y+Math.max(0,ay)+Math.max(0,by)))
  const color=p.id===state.selected?[17,207,181]:state.map?palette[status(p.id)]:p.color
  const glass=p.code==='G'&&!state.map&&p.id!==state.selected
   const cut=p.cut
   const base=cut?sub(origin,sub(center(p),p.center)):null
   const al=Math.hypot(ax,ay),bl=Math.hypot(bx,by)
  for(let j=j0;j<j1;j++)for(let i=i0;i<i1;i++){
   const u=((i-x)*by-(j-y)*bx)/det,v=((j-y)*ax-(i-x)*ay)/det
   if(u<0||u>1||v<0||v>1)continue
   if(cut){
    const px=base[0]+A[0]*u+B[0]*v,pz=base[2]+A[2]*u+B[2]*v
    if(cut.end?Math.abs(pz)>cut.side*px-.5:Math.abs(px)>cut.side*pz+.5)continue
   }
   const t=i+j*W,d=z+az*u+bz*v
   if(d<depth[t])continue
   depth[t]=d;hits[t]=index+1
   let f=shade*(hover===p.id?1.13:1)
   if(p.wood&&grain){
    const l=v*70+Math.sin(11*u+index+v*5)*.8
    f+=.035*Math.sin(l)+.022*Math.sin(l*2.7+u*5)+.016*Math.sin(l*4)
   }
   if(p.g===7&&grain)f*=v<.016?1.38:v<.035?.64:1+.055*u
   if(p.g===1&&grain&&Math.hypot(u-.5,v-.5)<.088)f*=1.8
   if(Math.min(u,1-u)*al<.72*dpr||Math.min(v,1-v)*bl<.72*dpr)f*=.79
   const alpha=glass?(hover===p.id?.79:.41+.15*Math.sin(5*u+v)**8):1
   for(let n=0;n<3;n++)pixels[4*t+n]=color[n]*f*alpha+pixels[4*t+n]*(1-alpha)
   pixels[4*t+3]=255
  }
 }
 // Draw translucent panes after opaque parts while retaining the original picking indices.
 for(const transparent of [false,true])parts.forEach((p,index)=>{
  if((p.code==='G')!==transparent)return
  if(!visible(p))return
  const E=p.edges
  for(let i=0;i<3;i++){
   const [A,B]=E.filter((_,j)=>j!==i),n=unit(E[i])
   const sign=(n[0]*S*c+n[1]*s+n[2]*C*c)>=0?1:-1
   const origin=add(center(p),mul(sub(mul(E[i],sign),add(A,B)),.5))
   face(p,index,origin,A,B,.84+sign*(-.17*n[0]+.26*n[1]+.09*n[2]),i!==0)
  }
 })
 ctx.putImageData(frame,0,0)
 if(state.dims&&!state.only){
  function dim(a,b,label){
   const [x,y]=project(a),[u,v]=project(b)
   if(Math.hypot(u-x,v-y)<75*dpr)return
   ctx.save();ctx.strokeStyle='#396574';ctx.lineWidth=dpr
   path([a,b]);ctx.stroke()
   for(const [i,j] of [[x,y],[u,v]]){
    ctx.beginPath();ctx.moveTo(i-4*dpr,j+4*dpr);ctx.lineTo(i+4*dpr,j-4*dpr);ctx.stroke()
   }
   ctx.translate((x+u)/2,(y+v)/2);ctx.scale(dpr,dpr)
   ctx.fillStyle='#f9fcfb';ctx.fillRect(-32,-11,64,22);ctx.fillStyle='#244e5e'
   ctx.font='600 12px system-ui';ctx.textAlign='center';ctx.fillText(label,0,4);ctx.restore()
  }
  const x=C>=0?1:-1,z=S>=0?1:-1
  dim([-2,0,1.86*x],[2,0,1.86*x],'4.00 m')
  dim([2.35*z,0,-1.5],[2.35*z,0,1.5],'3.00 m')
 }
}
function hit(x,y){return parts[hits?.[Math.floor(x*dpr)+Math.floor(y*dpr)*W]-1]}
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v))
function zoom(f){state.zoom=clamp(state.zoom*f,.25,8);refresh(true)}
const pointers=new Map()
let clickStart,saveTimer
canvas.oncontextmenu=e=>e.preventDefault()
canvas.onpointerdown=e=>{
 canvas.setPointerCapture(e.pointerId)
 pointers.set(e.pointerId,[e.clientX,e.clientY])
 clickStart=pointers.size===1&&e.button===0?[e.clientX,e.clientY]:null
 $('#tip').textContent='';hover=''
}
canvas.onpointermove=e=>{
 const x=e.clientX,y=e.clientY,old=pointers.get(e.pointerId)
 if(!old){
  if(e.pointerType==='touch')return
  const p=hit(x,y),tip=$('#tip')
  tip.textContent=p?p.id+' · '+p.name:''
  tip.style.left=Math.min(x+15,innerWidth-tip.offsetWidth-6)+'px'
  tip.style.top=Math.max(6,y-42)+'px'
  canvas.style.cursor=p?'pointer':'grab'
  if(hover!==(p?.id||'')){hover=p?.id||'';refresh()}
  return
 }
 const dx=x-old[0],dy=y-old[1]
 if(clickStart&&Math.hypot(x-clickStart[0],y-clickStart[1])>4)clickStart=null
 pointers.set(e.pointerId,[x,y])
 if(clickStart)return
 if(pointers.size===2||e.buttons&6||e.shiftKey){
  if(pointers.size===2){
   const [,q]=[...pointers].find(([id])=>id!==e.pointerId)
   zoom(Math.hypot(x-q[0],y-q[1])/Math.max(1,Math.hypot(...sub(old,q))))
  }
  state.x+=dx/innerWidth/pointers.size;state.y+=dy/innerHeight/pointers.size
 }else{
  state.yaw-=dx*.008;state.pitch=clamp(state.pitch+dy*.007,-1.5,Math.PI/2)
  $('#view').selectedIndex=0
 }
 refresh(true)
}
canvas.onpointerleave=()=>{hover='';$('#tip').textContent='';refresh()}
canvas.onpointerup=canvas.onpointercancel=e=>{
 pointers.delete(e.pointerId)
 if(clickStart&&e.type==='pointerup'){
  const p=hit(e.clientX,e.clientY)
  if(p)selectPart(p.id)
  else if(!state.only){state.selected='';closePanel('part')}
 }
 clickStart=null;refresh();save()
}
canvas.onwheel=e=>{
 e.preventDefault();zoom(Math.exp(-e.deltaY*(e.deltaMode ? .04 : .0014)))
 clearTimeout(saveTimer);saveTimer=setTimeout(save,180)
}
