import * as T from 'three'
import {light,lightGLSL} from '../../src/lighting/light.js'
import {capture,r,resetSeed,choose,TAU} from '../../src/materials/batches.js'
import {paint} from '../../src/materials/brush.js'

const far=-11.2,near=9,width=3,length=near-far

// Paint once in the stonecutters' coordinates. The second sheet holds
// water coverage only. Neither sheet contains a reflection or a shadow.
function sheet(w,h,base){
 const paper=document.createElement('canvas')
 paper.width=w;paper.height=h
 const c=paper.getContext('2d',{alpha:false,willReadFrequently:true})
 c.fillStyle=base;c.fillRect(0,0,w,h)
 c.scale(w/width,h/length);c.translate(width/2,-far)
 const map=new T.CanvasTexture(paper)
 map.anisotropy=4
 return {c,map}
}

function paving(){
 const pigment=sheet(768,4096,'#5b615e'),c=pigment.c
 const rain=sheet(512,2048,'#393939'),water=rain.c
 const brush=paint(),inks=new Map()
 const grey=['#a1a6a6','#a6a7a3','#9da7a6','#9fa3a6','#a4a9aa','#a7a9a9','#9c9fa2']
 const flake=['#e1eced','#77726c','#c2bfb9','#565e63','#fafaf4','#5c6268']
 const lichen=['#17201c','#263526','#34451e','#4e6327','#788c30','#9fa853']
 function mark(g,tint,x,z,w,h,angle,alpha){
  g.save();g.translate(x,z);g.rotate(angle);g.globalAlpha=alpha
  if(w<.15){
   // The thin end runs out before the rest of the paint.
   g.fillStyle=tint;g.beginPath()
   g.moveTo(-w*.53,0);g.lineTo(-w*.32,-h*.42);g.lineTo(w*.34,-h*.3)
   g.lineTo(w*.52,h*.17);g.lineTo(-w*.08,h*.49);g.fill()
  }else{
   if(!inks.has(tint)){
    const mask=document.createElement('canvas')
    mask.width=mask.height=256
    const ctx=mask.getContext('2d')
    ctx.drawImage(brush.image,0,0,256,256);ctx.globalCompositeOperation='source-in'
    ctx.fillStyle=tint;ctx.fillRect(0,0,256,256);inks.set(tint,mask)
   }
   const k=Math.floor(r(0,16))
   g.drawImage(inks.get(tint),k%4*64,Math.floor(k/4)*64,64,64,-w/2,-h/2,w,h)
  }
  g.restore()
 }

 const vertices=[-1.5,-.017,far,1.5,-.017,far,1.5,-.017,near,-1.5,-.017,near]
 const indices=[0,2,1,0,3,2]
 // Skew a whole row, then split it into large flags and smaller end stones.
 function course(z){
  const a=r(-.031,.031),b=r(-.03,.03)
  return x=>[x,z===far||z===near?z:z+x*a+b*Math.sin(x*3)]
 }
 let lower=course(far)
 for(let z=far;z<near;){
  z+=r(.33,.61)
  if(z>near-.22)z=near
  const upper=course(z)
  let a=lower(-1.5),b=upper(-1.5)
  for(let x=r(-1.24,-.53);;x+=r(.71,1.31)){
   if(x>1.22)x=1.5
   const end=x===1.5,lo=lower(end?x:x+r(-.047,.047)),hi=upper(end?x:x+r(-.047,.047))
   const corners=[a,b,hi,lo],offset=vertices.length/3
   const cx=(a[0]+lo[0])*.5,cz=(a[1]+b[1])*.5,dy=r(-.005,0)
   const edges=[]
   c.beginPath()
   corners.forEach(([u,v],i)=>{
    const j=(i+1)%4,[U,V]=corners[j],dx=U-u,dz=V-v
    const inset=r(.005,.012),l=offset+2*i,m=offset+2*j
    vertices.push(u,-.009,v,u+Math.sign(cx-u)*inset,dy,v+Math.sign(cz-v)*inset)
    indices.push(l,m,m+1,l,m+1,l+1)
    edges.push([u,v,dx,dz,Math.atan2(dz,dx)])
    const d=Math.hypot(dx,dz)
    for(let f=r(.006,.035)/d;f<.96;f+=r(.045,.145)/d){
     c.lineTo(u+f*dx+Math.sign(cx-u)*r(.002,.012),v+f*dz+Math.sign(cz-v)*r(.002,.012))
    }
    c.lineTo(U-.021*dx+(cx-U)*.017,V-.021*dz+(cz-V)*.017)
   })
   indices.push(offset+1,offset+3,offset+5,offset+1,offset+5,offset+7)
   c.closePath();c.fillStyle=choose(grey);c.fill();c.lineWidth=.008;c.strokeStyle='#363f4563';c.stroke()
   const slope=r(-.33,.34)
   for(let k=0;k<36;k++){
    const x=r(a[0],lo[0]),y=r(a[1],b[1]),w=r(.08,.54)
    const tint=choose(flake)
    mark(c,tint,x,y,w,w*r(.07,.39),slope+r(-.35,.35),r(.115,.234))
    if(k%2)mark(c,tint,x+r(-.076,.076),y+r(-.06,.06),r(.02,.14),r(.005,.028),slope,r(.18,.48))
   }
   for(const [u,v,dx,dz,angle] of edges){
    for(let k=0;k<22;k++){
     const f=r(),x=u+dx*f+r(-.012,.012),y=v+dz*f+r(-.012,.012)
     mark(c,k%3?choose(flake):'#373c3b',x,y,r(.017,.14),r(.006,.032),angle+r(-.38,.38),r(.26,.87))
    }
   }
   if(end)break
   a=lo;b=hi
  }
  lower=upper
 }

 // A shallow pool spans several stones. A little impasto breaks up
 // its rim and the thin tongues of moisture extending along the lane.
 for(let i=0;i<56;i++){
  const x=r(-.94,.94),z=r(far,near),a=1.57+r(-.12,.12)
  const w=r(.22,.63),h=r(.45,1.62)
  water.save();water.translate(x,z);water.scale(w,h)
  const wash=water.createRadialGradient(0,0,.12,0,0,1)
  wash.addColorStop(0,'#969696');wash.addColorStop(1,'rgba(131,131,131,0)')
  water.fillStyle=wash;water.fillRect(-1,-1,2,2);water.restore()
  for(let k=0;k<20;k++){
   const p=x+r(-w,w)*.68,q=z+r(-h,h)*.72
   const axis=k%4?a+r(-.08,.08):r(-.2,.2)
   mark(water,k%4?'#a6a6a6':'#444',p,q,r(.12,.72),r(.033,.15),axis,r(.22,.71))
   for(let j=0;j<4;j++)mark(water,k%4?'#ccc':'#191919',p+r(-.14,.14),q+r(-.18,.18),r(.06,.34),r(.006,.04),axis,r(.18,.56))
  }
  if(i%2)continue
  const x0=x+w*r(-.36,.36)
  for(let k=0;k<38;k++){
   const q=z+h*r(-.64,.64),p=x0+(q-z)*(1.57-a)+r(-.081,.081)
   mark(water,k%4?'#fff':'#444',p,q,r(.08,.44),r(.011,.079),a,r(.21,.86))
   if(k%2)mark(water,'#fff',p,q,r(.07,.27),r(.017,.062),r(-.24,.24),r(.38,.93))
  }
 }
 // Let washes sink across the joints. Keep the wettest runnels narrow
 // and lay crosswise dabs where water pools in local depressions.
 for(let k=0;k<850;k++){
  const x=r(-1.4,1.4),z=r(far,near),a=r(-.33,.38)
  const tint=choose(flake)
  mark(c,tint,x,z,r(.21,.68),r(.05,.34),a,r(.08,.215))
  for(let j=0;j<8;j++)mark(c,tint,x+r(-.15,.15),z+r(-.079,.079),r(.01,.144),r(.006,.054),a+r(-.4,.4),r(.08,.4))
 }
 for(let z=far;z<near;z+=r(.42,1.22)){
  const x=r(-.68,.66),a=1.57+r(-.1,.1)
  for(let j=0;j<36;j++){
   const u=x+r(-.13,.13),v=z+r(-.75,.75)
   mark(water,j%4?'#ddd':'#2c2c2c',u,v,r(.17,.68),r(.034,.125),a,r(.23,.62))
   mark(water,'#fff',u,v,r(.024,.15),r(.006,.023),r(-.18,.18),r(.34,.85))
  }
 }
 function moss(x,z,w,a){
  mark(c,'#1b251f',x,z,w,w*.61,a,r(.64,.98))
  for(let j=0;j<19;j++){
   const u=x+r(-.34,.34)*w,v=z+r(-.39,.39)*w
   mark(c,choose(lichen),u,v,r(.013,.083),r(.009,.038),r(-1.5,1.5),r(.36,.82))
  }
 }
 for(const side of [-1,1]){
  for(let z=far;z<near;z+=r(.029,.114)){
   moss(side*(1.417-r(0,.164)),z,r(.115,.366),r(1.13,1.96))
  }
 }
 for(const side of [-1,1]){
  for(let k=0;k<205;k++){
   const x=side*r(1.11,1.48),z=r(far,near)
   mark(c,'#172421',x,z,r(.08,.44),r(.036,.18),r(.96,1.96),r(.19,.74))
   for(let j=0;j<7;j++)mark(c,choose(lichen),x+r(-.099,.095),z+r(-.21,.21),r(.01,.076),r(.007,.039),r(-.7,.7),r(.31,.8))
  }
 }
 for(let k=0;k<104;k++){
  const t=r(0,TAU),radius=r(.14,.54)
  moss(.91+radius*Math.cos(t),1.35*radius*Math.sin(t),r(.139,.36),t)
 }
 for(let k=0;k<46;k++){
  const t=r(0,TAU),radius=r(.39,.71)
  const x=.91+radius*Math.cos(t),z=radius*Math.sin(t)*1.45
  for(let i=0;i<4;i++)moss(x+r(-.07,.07),z+r(-.08,.08),r(.047,.171),t)
 }
 // Tiny gaps in the silver streaks expose darker stone underneath.
 for(let j=0;j<600;j++){
  const x=r(-1,1),z=r(far,near)
  for(let k=0;k<5;k++){
   mark(water,k%3?'#4a4a4a':'#c8c8c8',x+r(-.09,.09),z+r(-.17,.17),r(.045,.217),r(.01,.04),r(-.22,.27),r(.18,.6))
  }
 }
 brush.dispose()

 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
 geometry.setIndex(indices)
 const material=new T.ShaderMaterial({
  side:T.DoubleSide,defines:{WOODLAND_GROUND:1},
  uniforms:{...light,paintAtlas:{value:pigment.map},brush:{value:rain.map},
   courtSeasons:{value:new T.Vector4(1,0,0,0)}},
  vertexShader:`
   varying vec3 world;
   varying vec2 field;
   void main(){
    world=(modelMatrix*vec4(position,1.)).xyz;
    field=vec2(.5+position.x/3.,(9.-position.z)/20.2);
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
   }`,
  fragmentShader:`
   ${lightGLSL}
   uniform sampler2D paintAtlas,brush;
   uniform vec4 courtSeasons;
   varying vec3 world;
   varying vec2 field;
   // Reuse the pigment field for broad granulation and a much finer
   // edge. Offsets are local to the stone, independent of the screen.
   void main(){
    vec3 ink=texture2D(paintAtlas,field).rgb;
    float damp=texture2D(brush,field).r;
    vec2 fiber=vec2(texture2D(brush,field+vec2(.03,.021)).r,
                    texture2D(brush,vec2(1.)-field).r)-.42;
    float fine=ink.g-texture2D(paintAtlas,field+vec2(.004,.002)).g;
    vec2 brushUV=field+(.024*fiber+.045*fine)/vec2(3.,20.2);
    ink=mix(ink,texture2D(paintAtlas,brushUV).rgb,.62);
    damp=mix(damp,texture2D(brush,brushUV).r,.69);
    float moss=smoothstep(.018,.089,ink.g-ink.b)*smoothstep(.003,.049,ink.g-ink.r);
    ink=mix(ink,ink*vec3(.98,1.14,.895),moss);
    float winter=courtSeasons.w;
    ink=mix(ink,ink*vec3(.87,1.08,.78),moss*courtSeasons.y);
    ink=mix(ink,ink*vec3(1.19,.95,.77),moss*courtSeasons.z);
    vec3 n=normalize(cross(dFdx(world),dFdy(world)));
    float f=dot(n,beam);
    // Diffuse the real solar edge with two short strokes of varying
    // lengths. The projected silhouette still follows each occluder.
    vec2 d=.33*fiber+vec2(.28,-.12)*fine;
    vec3 offset=vec3(d.x,0.,d.y);
    vec2 slope=receiverSlope(n);
    float shade=.55*shadowAt(world+offset,0.,slope)
               +.45*shadowAt(world-.48*offset+vec3(.009,0.,0.),0.,slope);
    float sun=(1.-smoothstep(.18,.93,shade))*smoothstep(-.14,.79,f);
    float pool=smoothstep(.22,.62,damp)*(1.-moss);
    ink*=1.-.47*pool;
    ink=mix(ink,vec3(.85,.86,.86),winter*smoothstep(.6,.97,damp)*.67);
    vec3 stone=wash(ink,sun,0.)*mix(vec3(.539,.557,.576),vec3(1.27,1.265,1.258),sun);
    // A grazing view catches the pale sky. A rougher flag only reflects
    // a little diffuse light; narrow strips of water can catch the sun.
    vec3 eye=normalize(cameraPosition-world),ray=reflect(-eye,n);
    float shine=(.94*smoothstep(.47,.97,damp)+.17*damp)*(1.-moss)*(.98-.52*winter);
    float fresnel=pow(1.-clamp(dot(n,eye),0.,1.),3.);
    vec3 skyInk=wash(vec3(.984,1.,1.),sun,0.);
    stone=mix(stone,skyInk,min(1.,shine*(.45+.55*fresnel+.35*sun)));
    stone+=wash(vec3(.201,.194,.188),sun,0.)*sun*sky.x*(.8+damp);
    float glare=pow(max(0.,dot(beam,ray)),5.);
    stone+=sun*glare*(.07+.45*pool)*vec3(1.,.95,.84);
    vec3 color=sRGBTransferEOTF(vec4(stone,1.)).rgb;
    if(lampCount>0)color+=nearby(world,n)*(.09+.8*ink)*(1.-.56*sky.x);
    gl_FragColor=vec4(color,1.);
    #include <colorspace_fragment>
   }`
 })
 const mesh=new T.Mesh(geometry,material)
 mesh.userData.lod=[6,6,indices.length]
 mesh.userData.solidOccluder=true
 const bed=new T.BufferGeometry()
 bed.setAttribute('position',geometry.attributes.position)
 bed.setIndex(indices.slice(0,6))
 mesh.userData.draft=bed
 mesh.layers.enable(1)
 return mesh
}

export function wetAlley({seed=176}={}){
 const root=new T.Group()
 capture(root,()=>{resetSeed(seed);root.add(paving())})
 return root
}
