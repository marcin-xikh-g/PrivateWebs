// Rebuild the offline bundle and portable JSON from deterministic teaching strokes.
const fs=require('node:fs');
const path=require('node:path');
require('../docs/layer-editor/stroke-model.js');
const target=path.resolve(__dirname,'../docs/layer-editor');
const models=[['Prosty',0],['Łuk',.75],['Gest',-.9]].map(([name,bend])=>{
 const m=StrokeModel.create(name);
 for(const length of [60,120,240])for(const offset of [-.12,0,.12]){
  const points=[];let x=0,y=0;
  for(let i=0;i<=64;i++){const a=(bend+offset)*i/64;x+=Math.cos(a)*length/64;y+=Math.sin(a)*length/64;points.push({x,y});}
  StrokeModel.observe(m,points);
 }
 return StrokeModel.validate(m);
});
fs.mkdirSync(path.join(target,'models'),{recursive:true});
models.forEach((m,i)=>fs.writeFileSync(path.join(target,'models',`${['straight','arc','gesture'][i]}.json`),JSON.stringify(m,null,2)+'\n'));
// Meander is a user-trained source model. Rebuild only its offline bundle;
// keep the portable JSON and all its learned examples and feedback intact.
models.push(StrokeModel.validate(JSON.parse(fs.readFileSync(path.join(target,'models/meander.json'),'utf8'))));
fs.writeFileSync(path.join(target,'stroke-models.js'),'// Bundled trained whole-stroke examples; rebuild with scripts/build-stroke-presets.cjs.\nglobalThis.STROKE_PRESETS = '+JSON.stringify(models,null,2)+';\n');
