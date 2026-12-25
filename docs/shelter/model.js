// Metres. X along the eaves, Y up, Z towards the garden.
const groups=['Base','Anchors','Posts','Beams','Braces','Rafters','Decking','Roofing','Drainage']
const questions=[
 'Who checks the soil, threshold, drainage and foundations?',
 'Who specifies anchors and separates timber from concrete?',
 'Who checks moisture, cracks and timber grade? Are planing and end sealing included?',
 'Who checks sections, spans and joints for snow and wind?',
 'How is the frame braced in both directions? Who supplies fasteners?',
 'Are spacing, notches and pitch suitable for the covering?',
 'Does the quote include decking, gaps, separation layers and waste?',
 'Which roofing and flashing systems are included? Who warrants watertightness?',
 'Where does water go? Are brackets, downpipes, discharge and testing included?'
]
const variants={
 mono:['Mono-pitch','15% pitch',''],
 hip:['Hip roof','Four slopes · 40% · stock before trimming','How are hips, ridge and gutter corners detailed?'],
 light:['Butterfly skylights','Twin 60 cm skylights · 28% inward pitch','How will the valley be cleaned and drained if blocked?'],
 step:['Split gable','23% and 43% slopes · 47 cm clerestory','How are the clerestory windows flashed?'],
 experimental:['Split gable · Architectural','Asymmetric glazed step · enclosed gables','Verify all bearings, seat cuts, glazing and flashing with an engineer.'],
 short:['Split gable · 1 m stock','Short laminations · concept only','Can a qualified manufacturer grade and finger-joint this stock? Who verifies all joints and loads?']
}
const mm=n=>Math.round(n*1000)
let parts,timber,volume,bundles
const coverQuestion=questions[7]
const add=(a,b)=>a.map((v,i)=>v+b[i])
const mul=(a,s)=>a.map(v=>v*s)
const sub=(a,b)=>add(a,mul(b,-1))
const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a]
const unit=v=>mul(v,1/Math.hypot(...v))
const X=[1,0,0],Y=[0,1,0],Z=[0,0,1]
function build(variant){
 parts=[]
 questions[7]=coverQuestion+' '+variants[variant][2]
 const modular=variant==='short'
 function beam(g,code,name,a,b,w,h,axis,color){
 // Show the input pieces of a factory-laminated member. Joints are schematic.
 if(modular&&g>=2&&g<=5&&Math.hypot(...sub(b,a))>1){
  const vector=sub(b,a), span=Math.hypot(...vector), layers=Math.ceil(w/.04)
  for(let layer=0;layer<layers;layer++){
   const shift=mul(axis,w*((layer+.5)/layers-.5))
   const at=t=>add(add(a,shift),mul(vector,t))
   const count=Math.ceil(span/.96)
   const offset=(layer%2?.02:-.02)/span
   let start=0
   for(let j=1;j<=count;j++){
    const end=j===count?1:j/count+offset
    beam(g,code,name+' / lamella '+(layer+1),at(start),at(end),w/layers,h,axis)
    start=end
   }
  }
  return
 }
 const delta=sub(b,a),length=Math.hypot(...delta),normal=unit(cross(delta,axis))
 const id=code+'-'+String(1+parts.filter(p=>p.code===code).length).padStart(2,'0')
 const sizes=[w,h,length].map(v=>Math.round(v*1000)).join(' × ')
 parts.push({g,id,code,name,a,edges:[delta,mul(axis,w),mul(normal,h)],sizes,
  center:mul(add(a,b),.5),length,w,h,wood:g>=2&&g<=6,color:color||[207+parts.length%5*4,144+parts.length%5*3,84]})
}
const steel=[83,104,121],slope=.15,roof=z=>variant==='mono'?2.76-z*slope:
  2.65+.25*(variant==='hip'?.4:variant==='light'?-.28:z>0?.23:.43)
beam(0,'P','Reference slab',[-2,-.08,0],[2,-.08,0],3,.16,Z,[194,201,200])
for(const z of [-1.25,1.25]){
 const top=variant==='experimental'?2.65+(1.5-Math.abs(z))*(z>0?.23:.43)-.10:roof(z)-.20
 beam(3,'B','Longitudinal beam',[-1.95,top+.10,z],[1.95,top+.10,z],.14,.20,Z)
 for(const x of [-1.75,0,1.75]){
  beam(1,'A','Post base',[x,0,z],[x,.12,z],.17,.17,X,steel)
  beam(2,'S','Post',[x,.12,z],[x,top,z],.14,.14,X)
  for(const d of [-1,1])if(Math.abs(x+d)<2)
   beam(4,'M','Knee brace',[x+d*.07,top-.48,z],[x+d*.55,top,z],.09,.10,Z)
  if(x&&variant!=='experimental')beam(4,'T','Cross brace',[x,top-.56,z],[x,roof(z*.54),z*.54],.07,.10,X)
 }
}
function architecturalRoof(){
 const glass=[126,213,225], dark=[48,65,75], step=.25
 const slopes=[{z:-1.5,m:.43,d:1},{z:1.5,m:.23,d:-1}]
 const ridgeY=[]
 for(const {z,m,d} of slopes){
  const run=Math.abs(step-z), normal=unit([0,1,-d*m]), at=(x,t,h)=>add([x,2.65+m*t,z+d*t],mul(normal,h))
  const end=at(0,run,0)
  ridgeY.push(end[1])
  for(let i=0;i<9;i++){
   const x=-1.75+i*.4375
   beam(5,'K','Rafter',at(x,0,.08),at(x,run,.08),.08,.16,X)
   parts.at(-1).joinery='Concept: bearing seat at eave beam and high-edge header; verify notch depth and end cuts.'
  }
  for(let i=0;i<16;i++){
   const x=-1.875+i*.25
   beam(6,'D','Roof board',at(x,0,.172),at(x,run,.172),.25,.024,X)
  }
  for(let i=0;i<8;i++){
   const x=-1.75+i*.5
   beam(7,'R','Standing seam panel',at(x,0,.187),at(x,run,.187),.5,.006,X,dark)
  }
  beam(5,'H','High-edge header',[-1.79,end[1]-.10,step],[1.79,end[1]-.10,step],.14,.20,Z)
  beam(8,'O','Gutter',[-2,2.60,z+d*-.06],[2,2.60,z+d*-.06],.14,.11,Z,steel)
  beam(8,'U','Downpipe',[1.75,.1,z+d*-.06],[1.75,2.60,z+d*-.06],.085,.085,X,steel)
  for(const x of [-1.75,1.75]){
   const bottom=2.55
   for(let i=0;i<Math.ceil(run/.125);i++){
    const t0=i*.125,t1=Math.min(run,t0+.125),t=(t0+t1)/2, zz=z+d*t, top=2.65+m*t0
    beam(7,'G','Gable weather screen',[x,bottom,zz],[x,top,zz],t1-t0,.012,Z,glass)
    if(i%2===0)beam(5,'F','Gable fin',[x+d*.04,bottom,zz],[x+d*.04,top,zz],.035,.045,Z)
   }
   beam(5,'F','Gable sill',[x,bottom,z],[x,bottom,step],.06,.08,X)
  }
 }
 const lo=Math.min(...ridgeY)+.19,hi=Math.max(...ridgeY)+.19
 for(let i=0;i<8;i++){
  const x=-1.75+i*.5
  beam(7,'G','Clerestory glazing',[x,lo,step],[x,hi,step],.49,.014,X,glass)
 }
 for(let i=0;i<9;i++){
  const x=-2+i*.5
  beam(5,'V','Clerestory mullion',[x,lo-.19,step],[x,hi,step],.055,.075,X)
 }
 for(const y of [lo,hi])beam(7,'L','Clerestory flashing',[-2,y,step],[2,y,step],.16,.045,Z,dark)
 for(const x of [-1.75,0,1.75]){
  beam(3,'J','Cross tie',[x,2.45,-1.25],[x,2.45,1.25],.12,.20,X)
  beam(2,'S','Raised ridge support',[x,2.55,step],[x,Math.max(...ridgeY)-.20,step],.12,.12,X)
 }
}
function pitchedRoof(){
 const hip=variant==='hip', butterfly=variant==='light'
 const glass=[126,213,225], graphite=[56,82,99]
 const gutter=(z,y)=>{
  beam(8,'O','Gutter',[-2,y,z],[2,y,z],.14,.11,Z,steel)
  beam(8,'U','Downpipe',[1.91,.1,z],[1.91,y,z],.085,.085,X,steel)
 }
 // Each run starts at the eave. Hip stock is trimmed at the diagonal in render.js.
 for(const side of hip?[1,-1,2,-2]:[1,-1]){
  const end=Math.abs(side)===2, d=Math.sign(side), axis=end?Z:X
  const half=end?1.5:2, run=hip?1.5:butterfly?1.44:1.5-d*.25
  const gradient=hip?.4:butterfly?-.28:d>0?.23:.43
  const ratio=Math.hypot(1,gradient)
  const point=(x,t,h)=>end?[d*(2-t),2.65+gradient*t+h,x]:[x,2.65+gradient*t+h,d*(1.5-t)]
  function strip(g,code,name,x,width,start,stop,h,thickness,color){
   beam(g,code,name,point(x,start,h),point(x,stop,h),width,thickness,axis,color)
   if(hip&&g!==5)parts.at(-1).cut={end,half,side:d}
  }
  for(let i=0;i<half*2;i++){
   const x=i*.5
   for(const a of x?[x,-x]:[0]){
    strip(5,'K','Rafter',a,.08,0,hip?Math.min(run,half-x):run,.08*ratio,.16)
   }
  }
  const cover=butterfly?.84:run
  if(modular){
   // Transverse battens at the ends of each decking module.
   const count=Math.ceil(run*ratio)
   for(let j=0;j<=count;j++){
    const t=j*run/count
    beam(5,'Q','Deck batten',point(-2,t,.18*ratio),point(2,t,.18*ratio),.045,.04,unit(sub(point(0,1,0),point(0,0,0))))
   }
   for(let j=0;j<count;j++)for(let i=0;i<16;i++)
    strip(6,'D','Modular board',-1.875+i*.25,.248,j*run/count,(j+1)*run/count,.212*ratio,.024)
  }else for(let i=0;i<half*8;i++){
   const x=-half+.125+i*.25
   strip(6,'D',hip?'Board blank':'Roof board',x,.249,0,hip?Math.min(run,half-Math.abs(x)+.125):cover,.172*ratio,.024)
  }
  for(let i=0;i<half*4;i++){
   const x=-half+.25+i*.5
   strip(7,'R','Standing seam panel',x,.5,0,hip?Math.min(run,half-Math.abs(x)+.25):cover,(modular?.227:.187)*ratio,.006,[60+i%3*4,84+i%3*4,101+i%3*4])
   if(butterfly)strip(7,'G','Skylight pane',x,.5,cover,run,.19*ratio,.012,glass)
  }
  if(butterfly){
   for(let i=-4;i<=4;i++)strip(7,'F','Skylight frame',i*.5,.035,cover,run,.20*ratio,.035,graphite)
   for(const t of [cover,run])beam(7,'L','Skylight trim',point(-2,t,.208),point(2,t,.208),.045,.04,Z,graphite)
  }else if(end){
   beam(8,'O','Side gutter',[d*2.06,2.77,-1.56],[d*2.06,2.77,1.56],.14,.11,X,steel)
  }else gutter(d*1.56,modular?2.81:2.77)
 }
 if(hip){
  beam(5,'H','Ridge beam',[-.5,3.33,0],[.5,3.33,0],.1,.16,Z)
  beam(7,'C','Ridge cap',[-.55,3.445,0],[.55,3.445,0],.12,.06,Z,graphite)
  for(const x of [-1,1])for(const z of [-1,1]){
   const axis=unit([x,0,-z])
   beam(5,'N','Hip rafter',[2*x,2.73,1.5*z],[.5*x,3.33,0],.11,.16,axis)
   beam(7,'J','Hip flashing',[2*x,2.85,1.5*z],[.5*x,3.45,0],.10,.045,axis,graphite)
  }
 }else if(butterfly){
  gutter(0,2.38)
  beam(5,'H','Valley beam',[-2,2.21,0],[2,2.21,0],.14,.18,Z)
 }else{
  const lift=modular?.04:0,low=2.65+.23*1.25+.19+lift,high=2.65+.43*1.75+.20+lift
  for(let i=-4;i<=4;i++){
   const x=i*.5
   beam(5,'V','Clerestory post',[x,low-.19,.25],[x,high,.25],.055,.075,X)
   if(i<4)beam(7,'G','Clerestory pane',[x+.25,low,.25],[x+.25,high,.25],.49,.014,X,glass)
  }
  for(const y of [low,high])beam(7,'L','Step flashing',[-2,y,.25],[2,y,.25],.16,.045,Z,graphite)
 }
}
if(variant==='mono'){
const up=unit([0,1,slope])
function inclined(g,code,name,x,start,end,width,height,offset,color){
 const point=z=>add([x,roof(z),z],mul(up,offset+height/2))
 beam(g,code,name,point(start),point(end),width,height,X,color)
}
for(let i=0;i<9;i++)inclined(5,'K','Rafter',-1.75+i*.4375,-1.5,1.5,.08,.16,0)
for(let i=0;i<24;i++){
 const c=add([0,roof(0),0],mul(up,.172))
 const [x,y,z]=add(c,mul([0,-slope,1],(i-11.5)*.125))
 beam(6,'D','Roof board',[-2,y,z],[2,y,z],.024,.123,up)
}
for(let i=0;i<8;i++){
 const x=-1.75+.5*i
 inclined(7,'R','Standing seam panel',x,-1.5,1.5,.5,.006,.184,[68+i%3*3,91+i%3*3,110+i%3*3])
}
beam(8,'O','Gutter',[-2,2.685,1.59],[2,2.685,1.59],.12,.10,Z,steel)
beam(8,'U','Downpipe',[1.75,.10,1.59],[1.75,2.64,1.59],.085,.085,X,steel)
}else if(variant==='experimental') architecturalRoof()
else pitchedRoof()
timber=parts.filter(p=>p.wood)
volume=timber.reduce((v,p)=>v+p.length*p.w*p.h,0)
bundles=Object.values(timber.reduce((a,p)=>{(a[p.code+p.sizes]??=[]).push(p);return a},{}))
}
