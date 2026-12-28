import * as T from 'three'
import {deposits,drifts,paintDrifts} from './forest-floor.js'
import {forestYear} from './year.js'
import {crownYear,rank} from './crown-year.js'
import {descent,evergreenTree} from '../../../library/growth/phenology.js'
import {air,scene,depthTint,V,TAU,sin,cos,exp} from '../../materials/batches.js'
import {light,dyeGLSL} from '../../lighting/light.js'
import {brushEdges,coverageGLSL} from '../../materials/coverage.js'
import {larchNeedle} from './species.js'
import {wind,gust} from '../../environment/wind.js'
import {leafBrush,finishLeaves} from '../../../library/models/leaf-brushes.js'
import {dressLeaves} from '../../../library/models/tree-foliage.js'
import {forestTrees,grove} from '../../../presets/风格化的树/forest.js'

// Use the same species, tile and resting pose as the coloured pass. Only
// the sun's view determines which gaps between sprays reach the ground.
function canopyDepth(atlas){
 return new T.ShaderMaterial({
  colorWrite:false,
  uniforms:{brush:{value:atlas},grid:{value:new T.Vector2(...atlas.userData.grid)}},
  vertexShader:`
   uniform vec2 grid;
   attribute vec3 anchor;
   attribute vec4 shape,direction,leafNormal;
   varying vec2 coord;
   void main(){
    coord=(vec2(mod(shape.w,grid.x),floor(shape.w/grid.x))+uv)/grid;
    vec4 p=modelViewMatrix*vec4(anchor,1.);
    vec2 span=shape.xy*vec2(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz));
    float a=shape.z;
    if(direction.w>.5){
     vec2 d=(mat3(modelViewMatrix)*direction.xyz).xy/length(modelMatrix[0].xyz);
     span.x*=.65+.35*length(d);
     if(dot(d,d)>1.e-8)a+=atan(d.y,d.x);
    }
    vec2 offset=mat2(cos(a),sin(a),-sin(a),cos(a))*(position.xy*span);
    // Foreshorten along the projected normal by .18 + .82*abs(n.z).
    // A spray contains several leaves and retains some thickness at
    // grazing incidence. This form is also well-defined when n.xy is 0.
    vec3 n=normalize(normalMatrix*leafNormal.xyz);
    p.xy+=offset-.82*n.xy*dot(n.xy,offset)/(1.+abs(n.z));
    gl_Position=projectionMatrix*p;
   }`,
  fragmentShader:`
   uniform sampler2D brush;
   varying vec2 coord;
   void main(){
    if(texture2D(brush,coord).a<.45)discard;
    gl_FragColor=vec4(1.);
   }`
 })
}

// Keep the original 32 tree owners for depth, picking, collisions and
// wolf visibility. The atlas is indexed independently of the tree index.
// At 128 texels per tile this woodland uses one 2048 x 1536 sheet.
export function woodland(floorY,inBounds,trail,bank){
 const keys=grove.map(row=>row[5].foliage)
 const species=[...new Set(keys)]
 const columns=Math.ceil(Math.sqrt(species.length)),rows=Math.ceil((species.length+1)/columns)
 const side=512,canvas=document.createElement('canvas')
 canvas.width=columns*side;canvas.height=rows*side
 const c=canvas.getContext('2d')
 c.imageSmoothingQuality='high'
 const slots=new Map()
 for(const [i,key] of species.entries()){
  const x=i%columns,y=Math.floor(i/columns)
  const source=leafBrush(key)
  c.drawImage(source.image,x*side,y*side,side,side)
  // Canvas rows run down, texture coordinates run up.
  slots.set(key,4*x+16*columns*(rows-y-1))
  // No reference keeps this per-species canvas alive. Release its backing
  // store before the next species to cap memory on smaller devices.
  source.dispose()
  source.image.width=0
 }
 const column=species.length%columns,row=Math.floor(species.length/columns)
 const cell=(key,tile)=>slots.get(key)+tile%4+Math.floor(tile/4)*4*columns
 paintDrifts(c,column*side,row*side,cell)
 slots.set('floor',4*column+16*columns*(rows-row-1))
 const atlas=new T.CanvasTexture(canvas)
 atlas.premultiplyAlpha=true
 atlas.userData.grid=[columns*4,rows*4]
 const crown=forestTrees(floorY,grove,false,atlas)
 dressLeaves(crown,keys,cell)
 finishLeaves(crown)
 crown.customDepthMaterial=canopyDepth(atlas)
 crown.material.addEventListener('dispose',()=>crown.customDepthMaterial.dispose())
 // On the walking path air is the strength of the warm paper wash, not
 // a per-metre extinction coefficient. Give the crowns the same haze as bark.
 crown.material.defines.WOODLAND_AIR=1
 crown.userData.species=species
 return litter(atlas,cell,floorY,inBounds,crownYear(crown,grove,floorY),trail,bank)
}

// Fallen, falling and live leaves sample the same drawings and colour
// ramps. The moving instances come first, so a breeze only updates 42
// matrices and never uploads the static forest floor again.
function smooth(lo,hi,x){
 const t=Math.max(0,Math.min(1,(x-lo)/(hi-lo)))
 return t*t*(3-2*t)
}
function litter(atlas,cell,floorY,inBounds,canopy,trail,bank){
 const {fallers,seeds}=canopy
 const sample=deposits(seeds,grove,floorY,inBounds,bank)
 const ground=[]
 const single=s=>s.needle?cell('floor',larchNeedle):s.tile
 function drop(p,w,h,angle,tone,roll){
  const s=sample(p.x,p.z,roll,true)
  if(s)ground.push({s,p,w,h,angle,tone})
 }
 function finish(initial,updateFloor,herbs){
  const patches=drifts(seeds,sample,herbs,floorY,inBounds,trail,bank)
  const ambient=42,moving=ambient+fallers.length,count=moving+ground.length+patches.length
  const shape=new T.PlaneGeometry(1,1)
  const dab=new T.InstancedBufferAttribute(new Float32Array(count*4),4)
  const [cols,rows]=atlas.userData.grid
  const arrival=new T.InstancedBufferAttribute(new Float32Array(count),1)
  shape.setAttribute('arrival',arrival)
  shape.setAttribute('dab',dab)
  const mat=new T.ShaderMaterial({
   ...brushEdges,side:T.DoubleSide,
   uniforms:{...light,air,layers:{value:V()},carpet:{value:1},dry:{value:0},brushSamples:{value:0},brush:{value:atlas},grid:{value:new T.Vector2(cols,rows)}},
   vertexShader:`
    uniform vec2 grid;
    uniform float carpet;
    uniform vec3 layers;
    attribute vec4 dab;
    attribute float arrival;
    varying vec2 coord,tone;
    varying vec3 world,axis;
    void main(){
     mat4 m=modelMatrix*instanceMatrix;
     axis=normalize(m[2].xyz+vec3(0.,.000001,0.));
     float rank=fract(float(gl_InstanceID)*.618034);
     float layer=floor(dab.w);
     float density=layer<1.?carpet:layer<2.?layers.x:layer<3.?layers.y:layers.z;
     // Late-shedding oak drifts build up after birch, not all at once.
     if(arrival>0.)density+=1.35*(.61-arrival)*density*(1.-density);
     float span=gl_InstanceID<${moving}?1.:smoothstep(rank*.74,rank*.74+.26,density);
     world=(m*vec4(position*span,1.)).xyz;
     coord=(dab.xy+uv)/grid;tone=dab.zw;
     gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
    }`,
   fragmentShader:`
    ${depthTint}
    ${dyeGLSL}
    ${coverageGLSL}
    uniform sampler2D brush;
    uniform float dry;
    varying vec2 coord,tone;
    varying vec3 world,axis;
    void main(){
     vec4 mark=texture2D(brush,coord);
     float area=brushCoverage(mark.a,.36);
     float face=dot(axis,beam);
     float grain=clamp(mark.r/mark.a,.18,.84)-.5;
     bool patchMark=tone.y>=1.;
     vec3 base=dye(tone.x,fract(tone.y)+.09*face+(patchMark?.71:.22)*grain);
     float value=dot(base,vec3(.33,.56,.11));
     base=mix(base,value*vec3(1.12,.71,.45),dry*(patchMark?.50:.54));
     gl_FragColor=vec4(illuminate(base,world,0.,face,axis),area);
     #include <colorspace_fragment>
     gl_FragColor.rgb=aerial(gl_FragColor.rgb);
    }`
  })
  const mesh=new T.InstancedMesh(shape,mat,count)
  mesh.name='枝叶与落叶'
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.frustumCulled=false
  scene.add(mesh)
  // Each tracked mark starts at a known crown socket, with the same
  // atlas tile and release time as its parent spray. Use stable landing
  // points so changing wind cannot move litter already on the ground.
  const o=new T.Object3D(),normal=V(),axis=V(0,0,1)
  const settle=(x,z)=>normal.set(floorY(x-.06,z)-floorY(x+.06,z),.12,
    floorY(x,z-.06)-floorY(x,z+.06)).normalize()
  const down=new T.Quaternion()
  const flights=Array.from({length:moving},(_,i)=>{
   const source=fallers[i<ambient?Math.floor(rank(i+850)*fallers.length):i-ambient]
   const {x,z,dx,dz,row,needle}=source,tile=single(source)
   const seed=rank(i*17+60),phase=rank(i+6000)
   const bearing=TAU*seed
   const width=(needle?.083:.177)*(.72+.62*phase)
   dab.setXYZW(i,tile%cols,Math.floor(tile/cols),row,.41+.43*rank(i+579))
   down.setFromUnitVectors(axis,settle(x+dx,z+dz))
   o.quaternion.copy(down);o.rotateZ(bearing)
   return {...source,seed,phase,bearing,width,flat:o.quaternion.clone()}
  })
  for(const [i,{s,p,w,h,angle,tone}] of ground.entries()){
   o.position.copy(p)
   o.quaternion.setFromUnitVectors(axis,settle(p.x,p.z))
   o.rotateZ(angle)
   const tile=single(s)
   o.scale.set(w*(s.needle?.66:1.34),h*(s.needle?.27:1.65),1)
   o.updateMatrix()
   mesh.setMatrixAt(moving+i,o.matrix)
   dab.setXYZW(moving+i,tile%cols,Math.floor(tile/cols),s.row,tone)
   arrival.setX(moving+i,s.release+s.duration)
  }
  for(const [j,{x,y,z,w,h,angle,slot,row,tone,layer}] of patches.entries()){
   const i=moving+ground.length+j,tile=cell('floor',slot)
   o.position.set(x,y,z)
   o.quaternion.setFromUnitVectors(axis,settle(x,z));o.rotateZ(angle)
   o.scale.set(w,h,1);o.updateMatrix()
   mesh.setMatrixAt(i,o.matrix)
   dab.setXYZW(i,tile%cols,Math.floor(tile/cols),row,layer+tone)
   arrival.setX(i,patches[j].arrival)
  }
  mesh.userData.drifts=patches.length
  mesh.userData.airborne=ambient
  mesh.userData.tracked=fallers.length
  const batches=mesh.instanceMatrix
  const hide=i=>{
   o.position.set(0,0,0);o.quaternion.identity()
   o.scale.set(0,0,1);o.updateMatrix()
   mesh.setMatrixAt(i,o.matrix)
  }
  function flight(i,u,strength){
   if(strength<=0){hide(i);return}
   const {x,y,z,dx,dz,land,seed,bearing,width,needle,flat}=flights[i]
   const q=descent(u),arc=sin(u*Math.PI),phase=bearing+u*(11+6*seed)
   const distance=(x-gust.value[0])**2+(z-gust.value[2])**2
   const breeze=wind.value*(.61+.42*sin(y+9*u-.9*x))+.6*gust.value[3]*exp(-distance*.37)
   const sway=(needle?.118:.234)*arc
   const px=x+q*dx+sway*(sin(phase)+3*breeze)
   const pz=z+q*dz+sway*(cos(.83*phase)+1.2*breeze)
   const py=y+(land-y)*q+sway*.44*sin(phase*1.35)
   o.position.set(px,Math.max(py,floorY(px,pz)+.028),pz)
   o.rotation.set(phase*.89,phase*1.27,bearing+u*4+.7*sin(phase))
   o.quaternion.slerp(flat,smooth(.78,1,u))
   const scale=width*strength*(1-.23*smooth(.77,1,u))
   o.scale.set(scale,scale*(needle?.24:.74),1)
   o.updateMatrix()
   mesh.setMatrixAt(i,o.matrix)
  }
  let airWeight=1,changed=true
  const floorCover={spring:.12,summer:.07,autumn:.73,winter:1}
  const layers={spring:[.29,.56,.23],summer:[.10,.43,.035],autumn:[.54,.68,.36],winter:[1,.98,1]}
  const old={spring:.99,summer:.89,autumn:.18,winter:.96}
  const target=V()
  const paint=(from,to,t)=>{
   canopy.set(from,to,t)
   updateFloor(from,to,t)
   const q=smooth(.03,.97,t)
   const buildup=to==='winter'?smooth(.24,.93,t):q
   mat.uniforms.layers.value.fromArray(layers[from]).lerp(target.fromArray(layers[to]),buildup)
   mat.uniforms.carpet.value=floorCover[from]+q*(floorCover[to]-floorCover[from])
   mat.uniforms.dry.value=old[from]+q*(old[to]-old[from])
   airWeight=from==='autumn'&&to==='autumn'?1:
    from==='autumn'?1-smooth(0,.32,t):to==='autumn'?smooth(.65,1,t):0
   for(let i=ambient;i<moving;i++){
    const {release,duration}=flights[i]
    if(from==='winter'){
     flight(i,1,to==='winter'?1:1-smooth(.01,.64,t))
    }else if(to==='winter'){
     const u=Math.min(1,(t-release)/duration)
     flight(i,u,smooth(0,.075,u))
    }else hide(i)
   }
   changed=true
  }
  const seasonPaint=forestYear(initial,paint)
  const animate=time=>{
   // A few loose leaves keep moving at peak autumn while the calendar
   // is held. The larger release, including gravity in still air, follows
   // only the season clock. Static soil marks never need a matrix upload.
   if(airWeight>0||changed){
    for(let i=0;i<ambient;i++){
     const {phase,seed}=flights[i]
     const u=(phase+time*(.085+.073*seed))%1
     flight(i,u,airWeight*smooth(0,.06,u)*(1-smooth(.90,1,u)))
    }
    batches.clearUpdateRanges()
    batches.addUpdateRange(0,(changed?moving:ambient)*16)
    batches.needsUpdate=true
    changed=false
   }
  }
  animate(0)
  return {animate,seasonPaint}
 }
 return {drop,finish,sheds:row=>!evergreenTree(row[5].foliage)}
}
