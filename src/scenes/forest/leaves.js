import * as T from 'three'
import {air,scene,depthTint,V,r,choose,TAU,sin,cos,min,exp} from '../../materials/batches.js'
import {light,paletteRow,dyeGLSL} from '../../lighting/light.js'
import {brushEdges,coverageGLSL} from '../../materials/coverage.js'
import {palettes} from '../../materials/tree-colours.js'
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
export function woodland(floorY,inBounds){
 const keys=grove.map(row=>row[5].foliage)
 const species=[...new Set(keys)]
 const columns=Math.ceil(Math.sqrt(species.length)),rows=Math.ceil(species.length/columns)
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
 const atlas=new T.CanvasTexture(canvas)
 atlas.premultiplyAlpha=true
 atlas.userData.grid=[columns*4,rows*4]
 const cell=(key,tile)=>slots.get(key)+tile%4+Math.floor(tile/4)*4*columns
 const crown=forestTrees(floorY,grove,false,atlas)
 dressLeaves(crown,keys,cell)
 finishLeaves(crown)
 crown.customDepthMaterial=canopyDepth(atlas)
 crown.material.addEventListener('dispose',()=>crown.customDepthMaterial.dispose())
 // On the walking path air is the strength of the warm paper wash, not
 // a per-metre extinction coefficient. Give the crowns the same haze as bark.
 crown.material.defines.WOODLAND_AIR=1
 crown.userData.species=species
 return litter(atlas,cell,floorY,inBounds)
}

// Fallen, falling and live leaves sample the same drawings and colour
// ramps. The moving instances come first, so a breeze only updates 42
// matrices and never uploads the static forest floor again.
function litter(atlas,cell,floorY,inBounds){
 const sources=grove.filter(([name])=>['红枫','栎树','白桦','银杏','落叶松','山樱'].includes(name))
 const ground=[]
 function drop(row,p,w,h,angle,tone,tile){
  if(!row){
   // Leaves on the trail come from the nearest deciduous crown.
   let best=Infinity
   for(const tree of sources){
    const d=((tree[1]-p.x)**2+(tree[2]-p.z)**2)/tree[4]
    if(d<best){best=d;row=tree}
   }
  }
  ground.push({row,p,w,h,angle,tone,tile})
 }
 function finish(){
  const moving=42,count=moving+ground.length,leaves=[]
  const shape=new T.PlaneGeometry(1,1)
  const dab=new T.InstancedBufferAttribute(new Float32Array(count*4),4)
  const [cols,rows]=atlas.userData.grid
  const pigment=(i,row,tile,tone)=>{
   const slot=cell(row[5].foliage,tile)
   dab.setXYZW(i,slot%cols,Math.floor(slot/cols),paletteRow(palettes[row[0]]),tone)
  }
  shape.setAttribute('dab',dab)
  const mat=new T.ShaderMaterial({
   ...brushEdges,side:T.DoubleSide,
   uniforms:{...light,air,brushSamples:{value:0},brush:{value:atlas},grid:{value:new T.Vector2(cols,rows)}},
   vertexShader:`
    uniform vec2 grid;
    attribute vec4 dab;
    varying vec2 coord,tone;
    varying vec3 world,axis;
    void main(){
     mat4 m=modelMatrix*instanceMatrix;
     axis=normalize(m[2].xyz+vec3(0.,.000001,0.));
     world=(m*vec4(position,1.)).xyz;
     coord=(dab.xy+uv)/grid;tone=dab.zw;
     gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
    }`,
   fragmentShader:`
    ${depthTint}
    ${dyeGLSL}
    ${coverageGLSL}
    uniform sampler2D brush;
    varying vec2 coord,tone;
    varying vec3 world,axis;
    void main(){
     vec4 mark=texture2D(brush,coord);
     float area=brushCoverage(mark.a,.36);
     float face=dot(axis,beam);
     float grain=clamp(mark.r/mark.a,.18,.84)-.5;
     vec3 base=dye(tone.x,tone.y+.12*face+.16*grain);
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
  for(let i=0;i<moving;i++){
   const row=choose(sources),[name,x,z,h,w]=row
   const a=r(0,TAU),u=x+cos(a)*w*.87,v=z+sin(a)*w
   const tone=name==='山樱'?.82:name==='红枫'?.67:r(.54,.88)
   pigment(i,row,(i*7)%16,tone)
   leaves.push({u,v,h:h*r(.48,.77),a,phase:r(),speed:r(.08,.184),size:r(.047,.096)})
  }
  const o=new T.Object3D(),normal=V(),axis=V(0,0,1)
  for(const [i,{row,p,w,h,angle,tone,tile}] of ground.entries()){
   const {x,z}=p
   normal.set(floorY(x-.06,z)-floorY(x+.06,z),.12,floorY(x,z-.06)-floorY(x,z+.06)).normalize()
   o.position.copy(p)
   o.quaternion.setFromUnitVectors(axis,normal)
   o.rotateZ(angle)
   o.scale.set(w*1.24,h*1.45,1)
   o.updateMatrix()
   mesh.setMatrixAt(moving+i,o.matrix)
   pigment(moving+i,row,tile,tone)
  }
  let time=0,last=0
  return t=>{
   time+=min(.24,Math.max(0,t-last))*wind.value*2.3;last=t
   for(let i=0;i<leaves.length;i++){
    const {u,v,h,a,phase,speed,size}=leaves[i]
    const k=(phase+time*speed)%1,theta=k*TAU
    const x=u+.43*sin(theta*1.72+a)+.8*k,z=v+.39*sin(theta*1.28-a)
    const y=floorY(x,z)+(1-k)*h+.07
    const distance=(x-gust.value[0])**2+(z-gust.value[2])**2
    const puff=gust.value[3]*exp(-distance*.37)
    o.position.set(x+.36*puff,y+.13*puff,z)
    o.rotation.set(a+theta*2.4,theta*3,theta*.45+.43*sin(theta*4.25))
    o.scale.setScalar(2.17*size*min(1,k*6,(1-k)*7)*(inBounds(x,z)?1:0))
    o.updateMatrix();mesh.setMatrixAt(i,o.matrix)
   }
   mesh.instanceMatrix.clearUpdateRanges()
   mesh.instanceMatrix.addUpdateRange(0,moving*16)
   mesh.instanceMatrix.needsUpdate=true
  }
 }
 return {drop,finish,sheds:row=>sources.includes(row)}
}
