import {courtLitter} from './court-litter.js'
import {MathUtils,Vector4,Vector3} from 'three'
import {mapleWash} from '../materials/court-brush.js'
import {scene,palette} from '../materials/batches.js'
import {autumn} from '../materials/brush.js'
import {wind} from './wind.js'
import {forestYear} from './year.js'
import {crownYear,canopyDepth,rank} from './crown-year.js'
import {treeRow} from '../../library/scenes.js'

const newLeaf=palette('152d21 193d27 25502e 35663a 53884d 82ab5d a6cc70 c5de96 dce9c2')
const names=['spring','summer','autumn','winter']
export function courtYear(initial,{wet=false,ground,companion}={}){
 const trees=[],surfaces=[],fallers=[],weights=new Vector4()
 for(const root of scene.children){
  const ref=root.userData.recipe
  root.traverse(mesh=>{
   const u=mesh.material?.uniforms
   if(u?.courtSeasons)surfaces.push(u.courtSeasons)
   if(u?.windPower&&ref?.id==='tree.maple-ink')u.windPower=wind
   if(mesh.userData.treePart!=='crown')return
   const atlas=mapleWash(u.brush.value)
   const {shape,anchor}=mesh.geometry.attributes
   for(let i=0;i<shape.count;i++){
    const x=anchor.getX(i),y=anchor.getY(i),z=anchor.getZ(i)
    const patch=Math.sin(x*4.1+z+1.2*y)*.45+Math.sin(z*3.51+y*5.3+.7*x)*.55
    const lightTip=MathUtils.smoothstep(y,5.04,6.35)
    const fleck=rank(i+511)
    const width=wet?(ref.params.courtyard?
     (.86+.78*MathUtils.smoothstep(patch,-.62,.72))*(.57+fleck*.91)*(1+.2*lightTip):.68):1.05
    shape.setXY(i,width*shape.getX(i),width*shape.getY(i))
   }
   mesh.customDepthMaterial=canopyDepth(atlas)
   mesh.material.addEventListener('dispose',()=>mesh.customDepthMaterial.dispose())
   const row=treeRow({id:ref.id,...ref.params})
   const cycle=crownYear(mesh,[row],()=>0,{maple:autumn},newLeaf)
   if(wet)mesh.material.vertexShader=mesh.material.vertexShader.replace('col=seasonDye(paint+ink.z);',`
    col=seasonDye(paint+ink.z-.056);
    float dilute=.72*smoothstep(5.41,6.68,anchor.y+.19*anchor.z);
    dilute+=.09*(1.-smoothstep(.03,.12,shape.x));
    col=mix(col,vec3(.74,.80,.65),dilute);
   `)
   if(wet)mesh.material.fragmentShader=mesh.material.fragmentShader.replace('vec3 c=col;',`
    // Thin the paint at the torn edges of each impression, retaining
    // the richer, denser overlap of the central lobes.
    float edge=1.-smoothstep(.23,.85,mark.a);
    vec3 c=col*(1.+.12*edge);
   `)
   mesh.updateWorldMatrix(true,false)
   for(const source of cycle.fallers){
    const p=new Vector3(source.x,source.y,source.z).applyMatrix4(mesh.matrixWorld)
    fallers.push({...source,x:p.x,y:p.y,z:p.z})
   }
   trees.push(cycle)
  })
 }
 const litter=courtLitter(fallers,wet,ground)
 return forestYear(initial,(a,b,t)=>{
  for(const tree of trees)tree.set(a,b,t)
  litter(a,b,t)
  companion?.sample({from:a,to:b,mix:t})
  weights.set(0,0,0,0)
  const f=t*t*(3-2*t)
  if(a!==b)weights.setComponent(names.indexOf(a),1-f)
  weights.setComponent(names.indexOf(b),a===b?1:f)
  for(const u of surfaces)u.value.copy(weights)
 })
}
