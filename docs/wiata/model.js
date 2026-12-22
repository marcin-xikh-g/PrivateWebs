// Metry. X wzdłuż okapu, Y do góry, Z w stronę ogrodu.
const groups=['Podłoże','Kotwy','Słupy','Belki','Zastrzały','Krokwie','Deskowanie','Pokrycie','Odwodnienie']
const questions=[
 'Jakie posadowienie przewidziano pod słupami? Kto sprawdzi grunt, poziom progu i odpływ z podłoża?',
 'Kto dobiera kotwy i sprawdza ich podłoże? Jak drewno zostanie odizolowane od betonu?',
 'Kto oceni wilgotność, pęknięcia i przydatność mojego drewna? Ile kosztują struganie i zabezpieczenie końców?',
 'Kto potwierdzi przekroje, rozpiętości i połączenia po uwzględnieniu śniegu i wiatru?',
 'Jak będzie zapewniona sztywność w obu kierunkach? Kto dostarcza łączniki?',
 'Czy rozstaw i spadek pasują do pokrycia? Kto sprawdzi obciążenia i podcięcia?',
 'Czy potrzebne jest pełne deskowanie? Jakie szczeliny, warstwy rozdzielające i odpady obejmuje cena?',
 'Jaki system dachu, obróbki i rozwiązanie przy elewacji obejmuje oferta? Kto odpowiada za szczelność?',
 'Dokąd trafi woda? Czy cena obejmuje haki, spust, odbiór wody i próbę szczelności?'
]
const parts=[]
const add=(a,b)=>a.map((v,i)=>v+b[i])
const mul=(a,s)=>a.map(v=>v*s)
const sub=(a,b)=>add(a,mul(b,-1))
const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a]
const unit=v=>mul(v,1/Math.hypot(...v))
const X=[1,0,0],Y=[0,1,0],Z=[0,0,1]
function beam(g,code,name,a,b,w,h,axis,color){
 const delta=sub(b,a),length=Math.hypot(...delta),normal=unit(cross(delta,axis))
 const id=code+'-'+String(1+parts.filter(p=>p.code===code).length).padStart(2,'0')
 const sizes=[w,h,length].map(v=>Math.round(v*1000)).join(' × ')
 parts.push({g,id,code,name,a,edges:[delta,mul(axis,w),mul(normal,h)],sizes,
  center:mul(add(a,b),.5),length,w,h,wood:g>=2&&g<=6,color:color||[207+parts.length%5*4,144+parts.length%5*3,84]})
}
const steel=[83,104,121],slope=.15,roof=z=>2.76-z*slope
beam(0,'P','Płyta poglądowa',[-2,-.08,0],[2,-.08,0],3,.16,Z,[194,201,200])
for(const z of [-1.25,1.25]){
 const top=roof(z)-.20
 beam(3,'B','Belka podłużna',[-1.95,top+.10,z],[1.95,top+.10,z],.14,.20,Z)
 for(const x of [-1.75,0,1.75]){
  beam(1,'A','Podstawa słupa',[x,0,z],[x,.12,z],.17,.17,X,steel)
  beam(2,'S','Słup',[x,.12,z],[x,top,z],.14,.14,X)
  for(const d of [-1,1])if(Math.abs(x+d)<2)
   beam(4,'M','Miecz pod belką',[x+d*.07,top-.48,z],[x+d*.55,top,z],.09,.10,Z)
  if(x)beam(4,'T','Miecz poprzeczny',[x,top-.56,z],[x,roof(z*.54),z*.54],.07,.10,X)
 }
}
const up=unit([0,1,slope])
function inclined(g,code,name,x,start,end,width,height,offset,color){
 const point=z=>add([x,roof(z),z],mul(up,offset+height/2))
 beam(g,code,name,point(start),point(end),width,height,X,color)
}
for(let i=0;i<9;i++)inclined(5,'K','Krokiew',-1.75+i*.4375,-1.5,1.5,.08,.16,0)
for(let i=0;i<24;i++){
 const c=add([0,roof(0),0],mul(up,.172))
 const [x,y,z]=add(c,mul([0,-slope,1],(i-11.5)*.125))
 beam(6,'D','Deska dachu',[-2,y,z],[2,y,z],.024,.123,up)
}
for(let i=0;i<8;i++){
 const x=-1.75+.5*i
 inclined(7,'R','Panel z rąbkiem',x,-1.5,1.5,.5,.006,.184,[68+i%3*3,91+i%3*3,110+i%3*3])
}
beam(8,'O','Rynna',[-2,2.685,1.59],[2,2.685,1.59],.12,.10,Z,steel)
beam(8,'U','Spust',[1.75,.10,1.59],[1.75,2.64,1.59],.085,.085,X,steel)
const timber=parts.filter(p=>p.wood)
const mm=n=>Math.round(n*1000)
const volume=timber.reduce((v,p)=>v+p.length*p.w*p.h,0)
const bundles=Object.values(timber.reduce((a,p)=>{(a[p.code+p.sizes]??=[]).push(p);return a},{}))

