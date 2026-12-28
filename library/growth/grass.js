// Read every pose from the original near mesh. The sample plots have static
// instance buffers, even where their landscape counterparts stream tiles.
const phase=i=>(i*.618033989)%1
function grow(t,start,end){
 const u=Math.min(1,Math.max(0,(t-start)/(end-start)))
 return u*u*(3-2*u)
}
function patch(x,z){
 return .5+.27*Math.sin(5*x+3*z)+.23*Math.cos(7*z-1.7*x)
}

// Keep standing cover separate from greenness, as in APSIM AgPasture.
// These are visual responses for a temperate meadow, not dates or yields.
const neutral={height:1,width:1,cover:1,lean:1,heads:1,tint:[1,1,1]}
const meadow={
 spring:{height:.61,width:.72,cover:.65,lean:.63,heads:.13,tint:[.91,1.08,.87],ripe:.04},
 summer:{height:1,width:1,cover:1,lean:1,heads:1,tint:[.76,.94,.93],ripe:.56},
 autumn:{height:.92,width:.86,cover:.84,lean:1.12,heads:.91,tint:[1.26,.83,.69],ripe:.97},
 winter:{height:.46,width:.53,cover:.44,lean:1.43,heads:.26,tint:[1.04,.73,1.09],ripe:.83}
}

// Eastern Gansu winter wheat is sown in autumn and ripens the following
// summer. A season caps the visible stage, so winter tillers cannot head.
const winterWheat={
 autumn:{limit:.26,height:1,width:.83,ripe:.04},
 winter:{limit:.37,height:.73,width:1.12,ripe:.22},
 spring:{limit:.74,height:.98,width:.95,ripe:0},
 summer:{limit:1,height:1,width:1}
}

// Evaluate automatic colour at the current age before blending it with
// a selected season. No frame depends on the previous slider position.
function grainColour(age,s,crop){
 const ripe=grow(age,crop?.79:.62,1)
 return crop?s.ripe??ripe:s===neutral?ripe:s.ripe*(.66+.34*ripe)
}
const mix=(a,b,t)=>t===1?b:a+(b-a)*t
const straw=[1.01,.68,.87]
function pose(age,from,to,t,decline,crop){
 if(t===0)to=from
 if(t===1)from=to
 if(!decline&&from===to)return to
 const value=k=>mix(mix(from[k]??1,to[k]??1,t),1,fall)
 // Senescence precedes lodging. Dead leaves still cover the ground,
 // even where the green fraction has already fallen to zero.
 const dry=grow(decline,0,.69),fall=grow(decline,.18,1)
 const tint=straw.map((v,i)=>mix(mix(from.tint?.[i]??1,to.tint?.[i]??1,t),v,dry))
 // Keep the reproductive stage capped by the season, even while dying.
 // Existing ears weather away. A winter tiller has no ear to expose.
 const limit=mix(from.limit??1,to.limit??1,t)
 return {
  dry,fall,tint,limit,
  stubble:crop?fall:0,
  earScale:crop?1-grow(decline,.26,.89):1,
  age,
  height:value('height')*(1-.62*fall),
  width:value('width')*(1-.33*dry),
  cover:value('cover')*(1-.49*fall),
  lean:value('lean')*(1+1.12*fall),heads:value('heads')*(1-.57*fall),
  colour:mix(mix(grainColour(age,from,crop),grainColour(age,to,crop),t),1,dry)
 }
}

// Young plants leave the soil visible between tufts. Reuse the existing
// ground paint and its bare-soil mask, never move the underlying terrain.
function soil({position,color,pigments},save){
 const paint=save(pigments||color),delay=new Float32Array(position.count)
 for(let i=0;i<delay.length;i++)delay[i]=.43*patch(position.getX(i),position.getZ(i))
 return (age,s)=>{
  const [r,g,b]=s.tint
  for(let i=0;i<delay.length;i++){
   const k=3*i,cover=grow(age+.05,delay[i],.93)*s.cover
   if(pigments)pigments.setZ(i,paint[k+2]*(.14+.86*cover))
   else{
    const bare=1-cover,l=paint[k+1]
    const green=s===neutral?.69+.31*cover:.69*bare+g*g*cover
    color.setXYZ(i,paint[k]*r*r*cover+l*.93*bare,l*green,paint[k+2]*b*b*cover+l*.32*bare)
   }
  }
 }
}

// In grassland.js the root offsets and the blade angle live in position.
// patchData and blades share one buffer. Open the blade after it lengthens,
// then reveal neighbouring blades via the renderer's fractional draw count.
function field(a,washed,save){
 const {profile,patchData,blades,anchor,color}=a
 const shape=save(profile),field=save(patchData)
 const delay=new Float32Array(anchor.count)
 for(let i=0;i<delay.length;i++){
  const local=patch(anchor.getX(i),anchor.getZ(i))
  delay[i]=washed?.56*local:.17*phase(i)
 }
 return (age,s)=>{
  const [r,g,b]=s.tint
  for(let i=0;i<delay.length;i++){
   const d=delay[i],k=i*patchData.data.stride
   // The heel sits 8 mm below the sod. Give the earliest shoots enough
   // length to clear it even on the uphill side of a tilted patch.
   const sprout=.34-.21*d
   const h=sprout+(1-sprout)*grow(age+.09,d,.83+.24*d)
   // Keep enough blade length to bend outwards rather than sink into
   // the sod when the shader lays the stems over.
   patchData.setZ(i,field[k+patchData.offset+2]*h*s.height*(1+1.05*(s.fall||0)))
   const c=k+color.offset
   color.setXYZ(i,field[c]*r*r,field[c+1]*g*g,field[c+2]*b*b)
   const tillers=grow(age+.04,d,.95+.14*d)
   blades.setX(i,field[k+blades.offset]*(.16+.84*tillers)*s.cover)
  }
  const opening=(.52+.48*grow(age,.13,.86))*s.width
  for(let i=0;i<profile.count;i++){
   const k=i*4
   profile.setY(i,shape[k+1]*opening)
   if(shape[k+3]>.3)profile.setW(i,shape[k+3]*grow(age,.62,.97))
  }
 }
}

// The valley shader uses pen.x for both the root offset and the blade
// length. Change only profile.z so the roots stay on their original slope.
function valley({profile,pen},save){
 const shape=save(profile),ink=save(pen)
 return (age,s)=>{
  for(let i=0;i<profile.count;i++){
   const d=.35*phase(Math.floor(i/7))
   const h=.14+.86*grow(age+.08,d,.78+.73*d)
   profile.setZ(i,shape[4*i+2]*h*s.height)
   profile.setY(i,shape[4*i+1]*(.49+.51*grow(age,d,.94))*s.width)
  }
  for(let i=0;i<pen.count;i++){
   const lean=ink[4*i+2]*(.16+.84*grow(age,.11*phase(i),.93))*s.lean
   pen.setZ(i,lean+(s.fall||0)*(.48+.54*phase(i)))
  }
 }
}

function swath({root,foot,swath},save){
 const plants=save(root),span=save(foot),sweep=save(swath)
 return (age,s)=>{
  for(let i=0;i<root.count;i++){
   const k=4*i,d=.23*phase(i)+.08*(1-sweep[k+3])
   const width=(.16+.84*grow(age,d,.96))*s.width
   root.setW(i,plants[k+3]*(.13+.87*grow(age+.08,d,.72+d))*s.height)
   foot.setXY(i,span[k]*width,span[k+1]*width)
   const lean=sweep[k]*(.2+.8*grow(age,.28,.98))*s.lean
   swath.setX(i,lean+(s.fall||0)*(.65+phase(i)))
  }
 }
}

// One crossed culm carries three successive leaves, a central ear and
// individual spikelets. Keep the spikelets on the elongating culm tip.
function wild({part,position,habit},save){
 const p=save(position),tufts=save(habit)
 return (age,s)=>{
  for(let i=0;i<habit.count;i++){
   const d=.21*phase(i)
   habit.setZ(i,tufts[i*4+2]*(.22+.78*grow(age+.04,d,.67+d))*s.height)
  }
  const stem=.31+.69*grow(age,.15,.66)
  const head=grow(age,.51,.77)*s.heads,grain=grow(age,.6,.85)*s.heads
  let leaf=0,base=0,opened=0
  for(let i=0;i<part.count;i++){
   const k=3*i,kind=part.getX(i),y=p[k+1]
   // The painted fan's local coordinates double as atlas UVs. Let
   // habit.z grow it as a unit to keep the transparent tips intact.
   if(kind>2.5)continue
   let height=y*stem,width=.42+.58*stem
   if(kind===2){
    if(i===0||part.getX(i-1)!==2||y<p[k-2]){
     base=y
     opened=leaf===0?.61+.39*grow(age,0,.32):grow(age,.08*leaf,.43+.09*leaf)
     leaf++
    }
    height=base*stem+(y-base)*opened
    width=opened*(.31+.69*grow(age,.03,.69))*s.width
   }else if(kind>.5){
    height=.82*stem+(y-.82)*head
    width=kind>1?grain:head
   }
   position.setXYZ(i,p[k]*width,height,p[k+2]*width)
  }
 }
}

// earForms writes one connected, consecutively indexed strip per folded
// leaf, crossed stalk, grain or awn. paint.z tags the parts of an ear.
// Bind each of those strips to the preceding stalk's top before animating.
function wheat(g,save){
 const {position,paint}=g.attributes,p=save(position),mark=save(paint)
 const indices=g.index.array,strips=[]
 let x,z,tipX,tipY,tipZ,delay,base
 for(let first=0,j=0;first<position.count;){
  let end=first
  while(j<indices.length&&indices[j]<=end){
   end=Math.max(end,indices[j],indices[j+1],indices[j+2]);j+=3
  }
  const head=paint.getZ(first)>0
  const grain=head&&paint.getZ(first)!==Math.fround(.48)
  if(!head){
   const edge=first+1+(paint.getX(first+2)===0?1:0)
   x=(p[3*first]+p[3*edge])*.5
   z=(p[3*first+2]+p[3*edge+2])*.5
   tipX=(p[end*3]+p[end*3-3])*.5
   tipY=p[end*3+1]
   tipZ=(p[end*3+2]+p[end*3-1])*.5
   // The two crossed ribbons of each stem share the same planting point.
   delay=.24*patch(x*12,z*12)
  }
  // Fine awns grow from a grain. Both follow that grain's attachment
  // point even when the whole spike is still inside the flag leaf.
  if(grain&&paint.getZ(first)!==Math.fround(.63))base=3*first
  strips.push({first,end,x,z,tipX,tipY,tipZ,delay,head,grain,base})
  first=end+1
 }
 return (age,season)=>{
  // APSIM Next Generation, Models/Resources/Wheat.json, distinguishes
  // heading, grain expansion, filling and ripening. These are relative
  // animation windows, with no assumption about accumulated thermal time.
  for(const s of strips){
   const {x,z,tipX,tipY,tipZ,delay:d}=s
   // Blend culm dimensions directly into short, lodged straw. Advancing
   // development to a shared adult age here would sprout ears in winter.
   const stubble=season.stubble||0,earScale=season.earScale??1
   const length=mix(.13+.3*grow(age+.13,d,.39+d)+.57*grow(age,.34+.65*d,.79+.51*d),
    .13+.35*(season.age??age),stubble)*season.height
   const opening=mix(.31+.69*grow(age,.09+d,.85+.51*d),.31+.11*(season.age??age),stubble)*season.width
   // The two ribbons, ear and grain bend together about the same foot.
   // Exposed patches lodge early while some dry stems remain upright.
   const lodge=(season.fall||0)*(.68+4.1*d)
   const ear=s.head?grow(age,.53+.37*d,.685+.28*d)*earScale:0
   const expansion=s.grain?grow(age,.67+.28*d,.8+.26*d)*earScale:ear
   const width=s.grain?.27*expansion+.73*grow(age,.8+.26*d,.975+.1*d)*earScale:ear
   // The grain lengthens along the spike before filling out sideways.
   const dx=s.grain?(p[s.base]-tipX)*(ear-width):0
   const dy=s.grain?(p[s.base+1]-tipY)*(ear-expansion):0
   const dz=s.grain?(p[s.base+2]-tipZ)*(ear-width):0
   for(let i=s.first;i<=s.end;i++){
    const k=3*i
    if(s.head){
     position.setXYZ(i,x+(tipX-x)*opening+dx+(p[k]-tipX)*width,
      tipY*length+dy+(p[k+1]-tipY)*expansion,z+(tipZ-z)*opening+dz+(p[k+2]-tipZ)*width)
    }else position.setXYZ(i,x+(p[k]-x)*opening,p[k+1]*length,z+(p[k+2]-z)*opening)
    if(lodge){
     const y=position.getY(i)
     position.setX(i,position.getX(i)-lodge*y)
     position.setY(i,y*(1+(.97-lodge)*season.fall))
    }
    paint.setX(i,mark[i*4]*length)
   }
  }
 }
}

// Both grain samples have a continuous low canopy, also used for shadows.
function canopy({position,extent,paint},save){
 const p=save(position),weight=save(extent||paint)
 return (age,s)=>{
  const h=mix(.045+.955*grow(age,.14,.92),.045+.16*(s.age??age),s.stubble||0)*s.height
  for(let i=0;i<position.count;i++){
   if(extent){
    const height=weight[2*i+1]
    position.setY(i,p[3*i+1]-height*(1-h))
    extent.setY(i,height*h)
   }else{
    position.setY(i,p[3*i+1]*h)
    paint.setX(i,weight[4*i]*h)
   }
  }
 }
}

// The grain shaders author the ripe straw colour procedurally. Shift the
// pigment before the shared time-of-day wash, retaining all its lighting.
function greenGrain(material,restore,wheat){
 const original=material.fragmentShader,ripe={value:1},dry={value:0}
 material.uniforms.grainRipeness=ripe
 material.uniforms.strawDry=dry
 material.fragmentShader='uniform float grainRipeness,strawDry;\n'+original.replace(
  'vec3 wash(vec3 ink,float sun,float leaf){',`$&
    vec3 green=vec3(.75*ink.g,.76*ink.r+.115*ink.g,.49*ink.g);
    ink=mix(green,ink,grainRipeness);
    vec3 straw=vec3(.92,.73,.49)*(.063+dot(ink,vec3(.43,.46,.11)));
    ink=mix(ink,straw,strawDry);`)
 material.needsUpdate=true
 restore.push(()=>{
  material.fragmentShader=original
  delete material.uniforms.grainRipeness
  delete material.uniforms.strawDry
  material.needsUpdate=true
 })
 return (age,s)=>{
  ripe.value=s.colour??grainColour(age,s,wheat)
  dry.value=s.dry||0
 }
}

// The field and painted awn fans calculate their final bends in the
// vertex shader. Change only that bend so UVs and roots remain fixed.
function lodging(material,awn,restore){
 const original=material.vertexShader,fall={value:0}
 material.uniforms.strawFall=fall
 material.vertexShader='uniform float strawFall;\n'+(awn
  ? original.replace('vec3 p=anchor+habit.z',`
     ofs.x-=strawFall*h*(.68+1.1*phase);
     $&`)
  : original.replace('vec2 lateral=side',`
     bend=mix(bend,1.22+.16*sin(phi+t),strawFall);
     $&`))
 material.needsUpdate=true
 restore.push(()=>{
  material.vertexShader=original
  delete material.uniforms.strawFall
  material.needsUpdate=true
 })
 return (_,s)=>{fall.value=s.fall||0}
}

// The two valley samples look up their greens procedurally. Tint meadowInk
// before it is mixed with stone or sand, on this specimen's materials only.
function valleyTint(material,stage){
 const original=material[stage]
 let active=false
 return (_,s)=>{
  if(s!==neutral){
   if(!active){
    material[stage]=original.replace('vec3 meadowInk(', 'vec3 summerInk(').replace('vec3 meadowLight(',`
     uniform vec3 grassTint;
     vec3 meadowInk(float level){return summerInk(level)*grassTint;}
     vec3 meadowLight(`)
    material.uniforms.grassTint={value:s.tint}
    material.needsUpdate=true
    active=true
   }else material.uniforms.grassTint.value=s.tint
  }else if(active){
   material[stage]=original
   delete material.uniforms.grassTint
   material.needsUpdate=true
   active=false
  }
 }
}

// Hidden solar meshes contain one independent triangle per tuft. In
// grassland.js both lower endpoints already sit above the planted slope.
function shadows(position,raised,save){
 const p=save(position)
 return (age,s)=>{
  const h=(.12+.88*grow(age,0,.93))*s.height
  for(let k=0;k<p.length;k+=9){
   const x=(p[k]+p[k+3])*.5,y=(p[k+1]+p[k+4])*.5,z=(p[k+2]+p[k+5])*.5
   const height=(p[k+7]-y)/(raised?.805:1)
   const lean=(s.fall||0)*height*.42
   position.setXYZ(k/3+2,x+(p[k+6]-x)*h+lean,p[k+7]-height*(raised?1.07:1)*(1-h),z+(p[k+8]-z)*h)
   if(raised){
    position.setY(k/3,p[k+1]-.18*height*(1-h))
    position.setY(k/3+1,p[k+4]-.35*height*(1-h))
   }
  }
 }
}

export function grassGrowth(model,asset){
 const buffers=[],updates=[],restore=[],materials=new Set()
 const save=attr=>{
  const buffer=attr.data||attr,rest=buffer.array.slice()
  buffers.push({buffer,rest})
  return rest
 }
 const crop=asset.id==='plant.golden-ears'
 const grain=crop||asset.id==='plant.golden-awns'
 model.root.traverse(mesh=>{
  if(!mesh.isMesh)return
  const g=mesh.geometry,a=g.attributes
  if(a.patchData||a.part)updates.push(lodging(mesh.material,!!a.part,restore))
  if(a.pen||a.swath||a.pigments)updates.push(valleyTint(mesh.material,a.pigments?'fragmentShader':'vertexShader'))
  if(grain){
   if(!materials.has(mesh.material)){
    updates.push(greenGrain(mesh.material,restore,crop))
    materials.add(mesh.material)
   }
   if(a.part)updates.push(wild(a,save))
   else if(mesh.userData.solidOccluder)updates.push(canopy(a,save))
   else updates.push(wheat(g,save))
  }else if(a.patchData)updates.push(field(a,asset.id==='plant.meadow-wash',save))
  else if(a.pen)updates.push(valley(a,save))
  else if(a.swath)updates.push(swath(a,save))
  else if(a.color||a.pigments)updates.push(soil(a,save))
  else if(!mesh.visible&&mesh.userData.solidOccluder){
   updates.push(shadows(a.position,asset.id==='plant.wind-grass'||asset.id==='plant.meadow-wash',save))
  }
 })
 const seasons=crop?winterWheat:meadow
 let current=1,last=neutral,origin=neutral,blend=1,loss=0
 function set(value,season='auto',decline=0,transition){
  const age=Math.max(0,Math.min(1,value))
  const to=seasons[season]||neutral
  const from=transition?(seasons[transition.from]||neutral):to
  const t=grow(transition?.progress??1,0,1)
  if(current===age&&last===to&&origin===from&&blend===t&&loss===decline)return
  current=age;last=to;origin=from;blend=t;loss=decline
  const s=pose(age,from,to,t,decline,crop)
  const development=age*(s.limit??1)
  for(const update of updates)update(development,s)
  for(const {buffer,rest} of buffers){
   if(age===1&&s===neutral)buffer.array.set(rest)
   buffer.needsUpdate=true
  }
 }
 return {set,dispose(){
  set(1)
  for(const reset of restore)reset()
  updates.length=buffers.length=restore.length=0
  materials.clear()
 }}
}
