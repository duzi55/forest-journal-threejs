import {BufferAttribute,InstancedBufferAttribute,Vector3} from 'three'

// Local temperate illustration. Keep the same rooted strips, flower heads
// and dry-brush edges, including the greener hollows between dry patches.
const mix=(a,b,f)=>f===0?a:f===1?b:a+(b-a)*f
function smooth(t){
 const f=Math.min(1,Math.max(0,t))
 return f*f*(3-2*f)
}

// Width, rise, horizontal reach and arch of the existing 3D blade.
// The four atlas ranges in environment/understory.js correspond to turf,
// sorrel, broad rosettes and ferns. Old fronds lie lower than grass stubble.
const blades={
 spring:[[.84,.71,.68,.7],[.86,.81,.75,.8],[.79,.8,.69,.74],[.68,.84,.52,.76]],
 summer:[[1.06,1.18,1.09,1.1],[1.1,1.15,1.1,1.12],[1.09,1.16,1.06,1.13],[1.1,1.14,1.11,1.13]],
 autumn:[[1,1,1,1],[1,1,1,1],[1,1,1,1],[1,1,1,1]],
 winter:[[.76,.48,.91,.43],[.61,.38,.64,.4],[.76,.51,.85,.54],[.76,.24,.96,.28]]
}
const bushSize={spring:.91,summer:1.08,autumn:1,winter:.8}
const stemLength={spring:.32,summer:.85,autumn:1,winter:.56}
const bloom={spring:0,summer:.42,autumn:1,winter:0}

// A single uniform changes the linear base pigments before the shared
// solar pass. No per-frame colour uploads or changes to the light itself.
function pigments(material,weights,output){
 material.uniforms.floorSeason=weights
 material.vertexShader=`
  uniform vec3 floorSeason;
  vec3 understoryTint(vec3 c,float dry,vec2 foot){
   float value=dot(c,vec3(.3,.62,.08));
   float autumn=max(0.,1.-dot(floorSeason,vec3(1.)));
   float bank=.50+.24*sin(foot.x*1.2+foot.y*.77)+.24*cos(foot.y*1.66-foot.x*.57);
   vec3 sage=c*vec3(.68,.85,1.18);
   vec3 gold=vec3(1.25,.89,.39)*value;
   vec3 fall=mix(sage,gold,dry*(.24+.72*bank));
   return c+(fall-c)*autumn+vec3(.19*c.g,.23*c.g,-.10*c.b)*floorSeason.x
    +c*vec3(-.26,-.035,.31)*floorSeason.y
    +(vec3(1.14,.87,.56)*value-c)*floorSeason.z*dry;
  }
 `+material.vertexShader.replace(/}\s*$/,output+'}')
}

function patch(mesh){
 const {dims,facing}=mesh.geometry.attributes
 const original=dims.array.slice()
 const kinds=Uint8Array.from({length:dims.count},(_,i)=>{
  const tile=facing.getW(i)
  return tile<6?0:tile<8?1:tile<12?2:3
 })
 return profiles=>{
  for(let i=0;i<dims.count;i++){
   const s=profiles[kinds[i]],j=4*i
   dims.setXYZW(i,original[j]*s[0],original[j+1]*s[1],original[j+2]*s[2],original[j+3]*s[3])
  }
  dims.needsUpdate=true
 }
}

// The short grass, shrub foliage and fringe mix with untouched earth and
// paper in one batch. Mirror renderMarks' one-in-six draft while dragging.
const stride=6
function inkMask(mesh,weights){
 const full=mesh.geometry,draft=mesh.userData.draft
 const mask=new InstancedBufferAttribute(new Float32Array(full.instanceCount*2),2)
 const small=new InstancedBufferAttribute(new Float32Array(draft.instanceCount*2),2)
 full.setAttribute('growthMask',mask)
 draft.setAttribute('growthMask',small)
 mesh.material.vertexShader='attribute vec2 growthMask;\n'+mesh.material.vertexShader
 pigments(mesh.material,weights,'col=mix(col,understoryTint(col,growthMask.y,anchor.xz),growthMask.x);')
 return {mask,finish(){
  for(let i=0;i<small.count;i++)small.copyAt(i,mask,i*stride)
 }}
}

function upload(attr,first,end=attr.count){
 attr.clearUpdateRanges()
 attr.addUpdateRange(first*attr.itemSize,(end-first)*attr.itemSize)
 attr.needsUpdate=true
}

export function understorySeasons({herbs,soil,cover,marks,grassMarks,shrubStart,flowers,fringe,bank}){
 const patches=herbs.map(patch)
 const weights={value:new Vector3()}
 pigments(herbs[0].material,weights,`
  float dry=facing.w<6. ? .94 : facing.w<8. ? .48 : facing.w<12. ? .57 : .90;
  base=understoryTint(base,.66*dry,anchor.xz);
  glow=understoryTint(glow,dry,anchor.xz);
 `)
 const {position,flex}=soil.geometry.attributes,first=cover.length
 const green=new Float32Array(position.count).fill(1,first)
 green.set(cover)
 const groundMask=new BufferAttribute(green,1)
 soil.geometry.setAttribute('grassCover',groundMask)
 soil.userData.draft.setAttribute('grassCover',groundMask)
 soil.material.vertexShader='attribute float grassCover;\n'+soil.material.vertexShader
 pigments(soil.material,weights,'ink=mix(ink,understoryTint(ink,.8,position.xz),grassCover);')
 const stalk=position.array.slice(3*first),bend=flex.array.slice(first)
 const edge=inkMask(fringe,weights),dabs=inkMask(marks,weights)
 const {anchor,direction,shape}=marks.geometry.attributes
 const draft=marks.userData.draft.attributes
 const original=shape.array.slice()
 // Preserve the paper and the off-map extension of the ochre path.
 for(let i=0;i<edge.mask.count;i++){
  const {anchor,ink}=fringe.geometry.attributes
  if(bank(anchor.getX(i),anchor.getZ(i))>0&&ink.getY(i)>ink.getX(i))
   edge.mask.setXY(i,Math.min(1,(ink.getY(i)-ink.getZ(i))*3),.8)
 }
 edge.finish()
 for(const i of grassMarks)dabs.mask.setXY(i,1,.82)
 const shrubs=[]
 for(let i=shrubStart;i<shape.count;i++)if(direction.getW(i)===0){
  shrubs.push(i)
  dabs.mask.setXY(i,1,.32)
 }
 dabs.finish()
 const start=flowers[0].mark,end=flowers.at(-1).mark+2
 const centres=anchor.array.slice(3*start,3*end),height=direction.array.slice(4*start,4*end)
 return (from,to,progress)=>{
  const f=smooth(progress)
  const weight=s=>mix(+(from===s),+(to===s),f)
  weights.value.set(weight('spring'),weight('summer'),weight('winter'))
  const profiles=blades[from].map((row,i)=>row.map((v,k)=>mix(v,blades[to][i][k],f)))
  for(const paint of patches)paint(profiles)
  // Persistent shrub foliage thins at the tips, without moving the wood.
  const spread=mix(bushSize[from],bushSize[to],f)
  for(const i of shrubs)shape.setXY(i,original[4*i]*spread,original[4*i+1]*spread)
  // Each flower has a crossed stem (four triangles), petals and a centre.
  // Move all three about the same foot and vary bloom timing by patch.
  const rise=mix(stemLength[from],stemLength[to],f)
  for(let i=0;i<flowers.length;i++){
   const {root,mark}=flowers[i]
   const lag=.22*(.5+.5*Math.sin(root.x+root.z*2))+.05*(i%6)/5
   const open=smooth((progress-lag)/.73)
   const width=mix(bloom[from],bloom[to],open)
   for(let j=12*i;j<12*i+12;j++){
    position.setY(first+j,mix(root.y,stalk[3*j+1],rise))
    flex.setX(first+j,bend[j]*rise)
   }
   for(let n=mark;n<mark+2;n++){
    anchor.setY(n,mix(root.y,centres[3*(n-start)+1],rise))
    direction.setY(n,height[4*(n-start)+1]*rise)
    shape.setXY(n,original[4*n]*width,original[4*n+1]*width)
   }
  }
  upload(position,first);upload(flex,first)
  upload(anchor,start,end);upload(direction,start,end);upload(shape,start)
  const a=Math.ceil(start/stride),b=Math.ceil(end/stride)
  for(let i=a;i<draft.shape.count;i++){
   const j=i*stride
   if(i<b){draft.anchor.copyAt(i,anchor,j);draft.direction.copyAt(i,direction,j)}
   draft.shape.setXY(i,shape.getX(j)*1.62,shape.getY(j)*1.57)
  }
  upload(draft.anchor,a,b);upload(draft.direction,a,b);upload(draft.shape,a)
 }
}
