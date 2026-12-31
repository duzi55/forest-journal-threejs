// Exterior wall is z = 0. The door sits on the pavement, the lantern pivots
// about the centre of its mounting plate. Dimensions are in metres.
import {Group} from 'three'
import {mason,TAU,V,tint} from './hamlet/mason.js'
import {housePaint,CHALK,OAK,IRON,ROCK,GLASS,FLAME} from '../../src/materials/house-paint.js'
import {lightGLSL} from '../../src/lighting/light.js'
import {emitter} from '../../src/lighting/local-lights.js'

const iron=0x202033,blue=0x34344a,black=0x151220
// Keep the hill town's brush field and vertex format. At hand distance the
// dry strokes run with the boards, and the iron picks up small broken glints.
function fixturePaint(power,atlas){
 const mat=housePaint(null,atlas)
 mat.uniforms.lightPower={value:power}
 mat.fragmentShader=`
  ${lightGLSL}
  uniform sampler2D paintAtlas;
  uniform float lightPower;
  varying vec3 p,n;
  varying vec4 dye;
  varying vec2 coord;
  varying float contact;
  void main(){
   float kind=floor(dye.w*255.+.5);
   bool wood=kind==${OAK}.;
   bool metal=kind==${IRON}.;
   bool glass=kind==${GLASS}.;
   vec2 q=coord*(wood?vec2(5.,3.2):vec2(5.6));
   vec3 washA=texture2D(paintAtlas,q).rgb-.5;
   vec3 washB=texture2D(paintAtlas,q*(wood?vec2(6.8,1.7):vec2(4.4))).rgb-.5;
   float dry=texture2D(paintAtlas,q*15.).r-.5;
   float grain=.73*washA.r+.37*washB.g+.35*dry;
   vec3 tint=dye.rgb*(1.+grain*(wood?.75:metal?.68:.21));
   tint+=vec3(.074,.026,-.049)*(washA.b+.52*washB.r);
   vec3 axis=normalize(n)*(gl_FrontFacing?1.:-1.);
   vec3 eye=normalize(cameraPosition-p);
   float f=dot(axis,beam);
   float lightness=.44*smoothstep(-.24,.12,f+grain*.19)+.56*smoothstep(.17,.86,f+grain*.18);
   float lit=lightness*(1.-shadowAt(p+axis*.012));
   vec3 diffuse=mix(vec3(.72,.74,.83),vec3(1.17,1.09,1.06),lit);
   if(wood)diffuse*=vec3(.82,.75,.72);
   vec3 pigment=tint*diffuse*contact;
   if(metal||glass){
    float lobe=pow(max(0.,dot(reflect(-beam,axis),eye)),metal?13.:48.);
    pigment+=vec3(.69,.8,.99)*lobe*lit*max(0.,.55+grain);
   }
   pigment=wash(clamp(pigment,0.,1.),lit,0.);
   float glow=(1.-sky.x)*lightPower;
   if(glass)pigment+=glow*vec3(.81,.59,.29);
   if(kind==${FLAME}.)pigment+=glow*vec3(1.,.83,.49);
   vec3 rgb=sRGBTransferEOTF(vec4(pigment,1.)).rgb;
   if(lampCount>0&&!glass)rgb+=nearby(p,axis)*(.018+.21*rgb)*(1.-.86*sky.x);
   float opacity=glass?.52+.14*grain+.21*(1.-abs(dot(eye,axis))):1.;
   gl_FragColor=vec4(rgb,opacity);
   #include <colorspace_fragment>
  }`
 return mat
}

function door(m){
 const {block,box,rod,brick,r,pick,level,face}=m
 // Seat the backs a few millimetres into the plaster at z=0. Leave
 // the front profiles of the tread, nosing and lintel in place.
 block(0,.051,.132,.984,.102,.276,0xc3b9ab,ROCK)
 brick(0,.126,.14,1.007,.049,.292,0xe5dbce,ROCK,.043)
 for(const side of [-1,1]){
  box(side*.437,1.17,.052,.128,2.052,.106,0xe6e0dd,CHALK,.008)
  block(side*.372,1.17,.036,.026,2.047,.085,0xc6bdba,ROCK)
  level(1,()=>box(side*.49,1.17,.108,.024,2.05,.017,0xe9e3dc,CHALK))
 }
 block(0,2.232,.051,1,.084,.114,0xf3f1ed,CHALK)
 block(0,2.286,.064,1.045,.031,.139,0xd7cfce,ROCK,1.025)
 brick(0,2.33,.072,1.082,.064,.156,0xfcfaf6,CHALK,.027)
 brick(0,2.376,.085,1.137,.044,.182,0x8d8283,ROCK,.048)
 // Recessed staves are let into the two stiles and three horizontal rails.
 block(0,1.17,.003,.73,2.046,.022,0x281315,OAK)
 for(const side of [-1,1])box(side*.324,1.17,.024,.071,2.038,.026,0x4b201c,OAK,.011)
 for(const [y,h] of [[.207,.11],[1.016,.104],[2.126,.118]]){
  block(0,y,.024,.575,h,.024,y>2?0x31181a:0x481e1c,OAK)
 }
 for(const [lo,hi] of [[.266,.96],[1.071,2.062]]){
  const unit=.57/5
  for(let i=0;i<5;i++){
   const x=(i-2)*unit,z=r(.024,.028)
   const color=tint(pick([0x63271d,0x632a23,0x582119,0x6a3021]),r(.89,1.08))
   block(x,(lo+hi)/2,z-.008,unit-.011,hi-lo,.016,color,OAK)
   // Tapered strokes occupy separate tracks so they never overlap
   // one another on the same depth plane.
   level(2,()=>{
    for(let k=0;k<9;k++){
     const a=x+(k-4)*.01+r(-.0007,.0007),b=r(lo+.019,hi-.048),dy=Math.min(hi-b,.017+r()**2*.29)
     face([V(a,b,z+.0014),V(a+r(.002,.005),b+dy*.37,z+.0014),
      V(a+r(-.0025,.0025),b+dy,z+.0014)],tint(color,r()<.64?.69:1.44),OAK)
    }
   })
  }
  level(1,()=>{
   // Step the frame out from the rails and lap its corners.
   for(const side of [-1,1])block(side*.278,(lo+hi)/2,.031,.013,hi-lo-.012,.018,0x391617,OAK)
   for(const y of [lo,hi])block(0,y,.033,.574,.015,.021,0x381319,OAK)
  })
 }
 // Wrought iron backplate, round spindle, hanging pull and a warded keyhole.
 const x=-.309
 block(x,1.112,.044,.054,.187,.015,iron,IRON)
 rod(V(x,1.142,.05),V(x,1.142,.079),.016,blue,.021,8,IRON)
 level(1,()=>{
  for(const y of [1.026,1.199])rod(V(x,y,.044),V(x,y,.054),.03,iron,.026,8,IRON)
  const ring=Array.from({length:12},(_,j)=>Array.from({length:5},(_,k)=>{
   const a=TAU*j/12,b=TAU*k/5,d=.005*Math.cos(b)
   return V(x+(.024+d)*Math.sin(a),1.11+(.035+d)*Math.cos(a),.081+.005*Math.sin(b))
  }))
  ring.forEach((section,i)=>m.strip(section,ring[(i+1)%ring.length],black,IRON))
  rod(V(x,1.047,.051),V(x,1.047,.058),.008,black,.008,7,IRON)
  block(x,1.036,.054,.009,.014,.004,black,IRON)
 })
 level(2,()=>{
  for(const y of [1.024,1.201])rod(V(x,y,.052),V(x,y,.061),.005,0x9e7247,.004,6,IRON)
  for(const y of [.21,1.016,2.126])for(const side of [-1,1]){
   rod(V(side*.318,y,.035),V(side*.318,y,.041),.007,0x56352d,.004,6,IRON)
  }
 })
}

function lantern(m,power,atlas,seed){
 const {rod,level,parent,r}=m
 const z=.185
 // A rosette tight to the wall and a bent arm supporting the socket.
 rod(V(),V(0,0,.018),.061,iron,.056,10,IRON)
 rod(V(0,0,.017),V(0,0,.031),.044,blue,.031,10,IRON)
 rod(V(0,0,.026),V(0,0,.167),.015,iron,.012,7,IRON)
 rod(V(0,0,.156),V(0,.032,z),.014,iron,.014,7,IRON)
 level(1,()=>{
  const scroll=t=>V(0,.003-.053*Math.sin(t*Math.PI),.021+t*.114)
  for(let i=0;i<8;i++)rod(scroll(i/8),scroll((i+1)/8),.006,blue,.006,5,IRON)
 })
 const turn=(a,b,d,e,c=iron,n=8,kind=IRON)=>rod(V(0,a,z),V(0,b,z),d,c,e,n,kind)
 turn(.019,.05,.024,.019)
 turn(.047,.064,.033,.068,black,6)
 turn(.064,.073,.069,.069,blue,6)
 // The bulb and the six panes are separate from the casting. The glass
 // transmits the daylight, so only the frame enters the shadow pass.
 turn(.069,.106,.016,.013,iron)
 turn(.106,.145,.01,.022,0xe1dad3,8,FLAME)
 turn(.145,.166,.022,.006,0xf4ede2,8,FLAME)
 const glass=fixturePaint(power,atlas)
 glass.transparent=true
 glass.depthWrite=false
 const panes=mason(parent,glass,seed,'玻璃灯罩')
 const pane=(i,t)=>{
  const a=TAU*i/6,radius=.06+t*.037
  return V(Math.sin(a)*radius,.07+t*.184,z+Math.cos(a)*radius)
 }
 panes.fine(()=>{
  for(let i=0;i<6;i++){
   panes.face([pane(i,0),pane(i+1,0),pane(i+1,1),pane(i,1)],tint(0xdad9e2,r(.91,1.07)),GLASS)
   rod(pane(i,0),pane(i,1),.0058,iron,.0072,5,IRON)
  }
 })
 panes.finish()
 turn(.248,.266,.101,.109,black,6)
 turn(.265,.278,.113,.118,blue,6)
 turn(.278,.331,.118,.04,iron,6)
 turn(.329,.348,.04,.016,blue)
 turn(.34,.361,.029,.032,black)
 turn(.359,.383,.018,.008,iron)
 turn(.381,.395,.012,.003,blue)
 level(1,()=>{
  turn(.073,.08,.069,.064,black,6)
  turn(.238,.246,.103,.101,iron,6)
  turn(.277,.282,.12,.119,iron,6)
  turn(.354,.361,.037,.039,blue)
 })
 level(2,()=>{
  for(let i=0;i<6;i++){
   const a=TAU*i/6,p=(t,h)=>V(t*Math.sin(a),h,z+t*Math.cos(a))
   rod(p(.117,.279),p(.039,.330),.0035,blue,.002,5,IRON)
  }
  for(const y of [-.047,.047])rod(V(0,y,.017),V(0,y,.024),.005,blue,.004,6,IRON)
 })
 emitter(parent,V(0,.158,z),0xffab58,1.39,1.51,{power})
}

export function laneFixture(id,{seed=234,lightPower=1}={}){
 const root=new Group()
 const material=fixturePaint(lightPower)
 const m=mason(root,material,seed,id)
 if(id==='house.wall-lantern')lantern(m,lightPower,material.uniforms.paintAtlas.value,seed)
 else if(id==='house.chestnut-door')door(m)
 else throw Error('未知街巷构件 '+id)
 m.finish()
 return root
}
