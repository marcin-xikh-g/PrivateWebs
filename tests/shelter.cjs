const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const script=['model','render','app','controls'].map(n=>fs.readFileSync(__dirname+'/../docs/shelter/'+n+'.js','utf8')).join('\n')
const ctx=new Proxy({
 getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
 putImageData:frame=>{if(process.env.RAW)fs.writeFileSync(process.env.RAW,frame.data)}
},{get:(obj,key)=>obj[key]||(()=>{})})
const node=()=>({clientWidth:1024,clientHeight:720,style:{},firstChild:{firstElementChild:{}},lastChild:{},
 classList:{toggle(){}},getContext:()=>ctx,append(){},addEventListener(){}})
const elements={}
const env={assert,console,devicePixelRatio:1,window:{},localStorage:{getItem(k){return this[k]??null},setItem(k,v){this[k]=v}},
 document:{querySelector:s=>elements[s]??=node(),createElement:node,querySelectorAll:()=>[]},
 ResizeObserver:class{observe(){}},setTimeout(){},clearTimeout(){},cancelAnimationFrame(){},requestAnimationFrame(){}}
vm.runInNewContext(script+`
assert.equal(parts.length,70)
assert.equal(new Set(parts.map(p=>p.id)).size,70)
assert.equal(timber.length,53)
assert.equal(parts.filter(p=>p.code==='D').length,24)
assert.ok(Math.abs(volume-1.214)<.001)
for(const p of parts){
 assert.ok(p.length>0)
 for(const edge of p.edges)assert.ok(edge.every(Number.isFinite))
 state.selected=p.id
 assert.ok(content('part').includes(p.id))
}
state.selected=''
state.offers.push({scope:[],name:'<test>'})
assert.ok(content('offers').includes('&lt;test&gt;'))
for(const k in panels)if(k!=='part')assert.ok(content(k).length)
state.hidden=[7]
draw(false)
assert.ok(parts.filter(p=>p.code==='D').every(p=>hits.includes(parts.indexOf(p)+1)))
state.hidden=[]
draw(false)
assert.ok(hit(512,200))
assert.ok(!hit(0,0))
state.notes['S-01']={memo:'original'}
state.yaw=.6
for(const v of ['hip','light','step','short','experimental','mono']){
 selector.value=v
 selector.onchange()
 assert.equal(variant,v)
 assert.equal(state.yaw,.6)
 assert.equal(state.notes['S-01']?.memo,v==='mono'?'original':undefined)
 assert.equal(new Set(parts.map(p=>p.id)).size,parts.length)
 assert.ok(parts.every(p=>p.edges.flat().every(Number.isFinite)))
 assert.ok(content('files').includes(variants[v][0]))
 if(v==='short')assert.ok(timber.every(p=>p.length<=1))
 draw(false)
 const visible=new Set(hits)
 if(['light','step','short'].includes(v))assert.ok(parts.some((p,i)=>p.code==='G'&&visible.has(i+1)))
 if(v==='short')assert.ok(Math.max(...visible)>255)
}
console.log('OK: model, panels, picking and rendering')
`,env)

