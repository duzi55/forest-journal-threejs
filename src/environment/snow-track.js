import {snowDrifts} from './snow-drifts.js'
import {snowCrust} from '../materials/snow-crust.js'
import * as T from 'three'
import {paintedTerrain} from './terrain.js'
import {groundPigment} from '../materials/terrain.js'
import {light,lightGLSL} from '../lighting/light.js'
import {trailNoise} from '../materials/trail-paint.js'
import {recipe} from '../../library/catalog.js'

const {exp,sin,cos,abs}=Math
const bell=u=>exp(-u*u)
const step=(x,a,b)=>T.MathUtils.smoothstep(x,a,b)
export function trackX(z){
 return .196*bell((z+1.81)/3.24)-.288*bell((z+8.5)/4.7)-.18*bell((z+16)/4.6)-
  1.98*step(-z,18,47)-.22*bell((z+32)/5.7)
}
// Read the broad woodland brush at a much larger scale in the open
// field. The mesh follows the filtered loads, not the fine bristle tips.
// groundPigment uses the default canvas-to-GL vertical flip.
function fieldRelief(brush){
 const n=128,sheet=document.createElement('canvas')
 sheet.width=sheet.height=n
 const ctx=sheet.getContext('2d')
 ctx.imageSmoothingQuality='high'
 ctx.drawImage(brush.image,0,0,n,n)
 const data=ctx.getImageData(0,0,n,n).data
 const at=(x,z)=>data[4*((z&127)*n+(x&127))+1]
 return (x,z)=>{
  const u=(x+.36*z)*.044*n-.5,v=-(z-.135*x)*.036*n-.5
  const i=Math.floor(u),j=Math.floor(v)
  const row=k=>T.MathUtils.lerp(at(i,k),at(i+1,k),u-i)
  return (T.MathUtils.lerp(row(j),row(j+1),v-j)-103)/48
 }
}
function profile(x,z,seed,drifts,crust,field){
 const p=z+.08*(seed%17),u=x-trackX(z)
 const side=u<0?-1:1
 const a=abs(u),f=step(-z,1,42)
 const drift=.064*sin(.35*x+.17*z)+.067*cos(.3*x-.19*z)+.046*sin(.78*x-.16*z)
 const yard=1-step(-z,39,47),road=yard*step(-z,-13,-7)
 // The undisturbed field meets the track at different heights on either
 // side. A windward shelf, a hollow and a deep drift by the old gate.
 const base=.61*f+.28*bell((z+33)/9)-.125*bell((z+12)/6.4)-.046*bell((z+6.6)/3.32)-.067*bell((z+.29)/2.91)+.041*bell((z+3.82)/1.46)+.059*step(-z,2.07,6.16)
 const hump=side<0?
  .286*bell((x+4.16)/2.83)*bell((z+15.96)/3.7)+.238*bell((z+21-x*.41)/3.64)+
  .263*bell((z+6.32-x*.32)/2.062):
  .267*bell((z+19.86-x*.51)/3.16)+.176*bell((x-3)/3.4)*bell((z+9.52+x*.42)/2.92)
 const pasture=step(a,1.08,1.91)*(.135+drift*.66+hump)*(1-step(-z,38,46))+
  .23*step(a,6,18)*cos(z*.17+x*.21)+.39*bell((x+5.44)/3)*bell((z+42)/3)
 // The compacted bed has a flat trough and two differently worn edges.
 // Keep the wheel tracks shallow. Snow pushed out of the rut gathers
 // in intermittent, sharply cut ledges on top of the old field.
 const track=.526+.023*sin(.54*p)+side*.019*cos(.75*p)
 const wheelWidth=.105+.015*sin(1.12*p+side)
 const near=1-step(abs(z),7,13)
 const scuff=near*trailNoise(a*.93,p*.38+side)
 const wheel=1-step(abs(a-track)+.014*scuff,.051,wheelWidth+.069)
 const bed=bell((a-track)/.225)
 const grain=near*trailNoise(a*1.27,p*.68+side)
 const flake=(.28+.72*near)*trailNoise(a*.38,p*.162+side)
 const sweep=trailNoise(side*.052,p*.033)
 const cut=.75+.047*sin(.267*p+1.9*side)+.036*sweep+.011*flake+.128*bell((z+2.66)/1.5)
 const bench=.18+.104*sin(.78*p-.7*side)+.087*sweep
 const foot=a-cut
 // Two planes meet at the cut. The lip shears away at the old gate
 // and melts into the pasture on the far side of the bend.
 const crest=side>0?.095+.215*bell((z+5.86)/3.32)+.089*bell((z+16)/7.96):
  .109+.167*bell((z+5.42)/2.176)+.117*bell((z+14.15)/6.36)
 const draped=side>0?.08*bell((z+9.86)/3.72)+.45*bell((z+23.1)/3.9):
  .76*bell((z+13)/3.68)+.57*bell((z+28)/2.82)
 const lip=crest*(1-draped)+.006*sweep+.001*flake
 const width=(side>0?.32:.41)+.059*sin(.84*p+side)+.044*sweep
 const apron=step(foot,width+.06+bench,width+1.03+bench)
 const bank=road&&foot>-.16&&apron<1?drifts(side,z,foot,width,lip,near)*(1-apron):0
 const split=bell((foot-width-.083)/.23)
 const powder=(.008*flake+.003*grain)*(.17+.16*bed+.09*wheel+.56*split)
 const tyre=-.016*bed-.014*wheel+.004*bell((abs(a-track)-wheelWidth-.06)/.049)
 const relief=trailNoise(x*.143,p*.082)*(.002+.003*split)
 // Give a steep wall extra swatch length, like unfolding a paper
 // model. The paint and the geometry sample this very same coordinate.
 const arc=u+side*.129*step(foot,-.021,width+.04)*road
 const wash=field(x,z)
 const shoulder=step(a+.25*wash+.14*flake,.96,2.61)
 const load=crust.height(arc,z)*(1-step(abs(arc)+.22*wash,1.35,2.89))
 const reliefScale=.007-.0048*bed+.013*split+.003*step(a,1.38,1.93)
 const sculpt=load*reliefScale*(.43+.57*near)
 const windward=side<0?.135*bell((z+7.65-.21*u)/1.961)*bell((a-1.74)/.71):
  .063*bell((z+8.-1.21*u)/2.83)*bell((a-1.957)/.54)
 const driftFloor=base+pasture+road*(bank+tyre+powder+relief+windward)
 // A wind-scoured saddle to the left opens out at the second rail.
 // Its far edge feathers into the field and the inner edge spills across
 // the old plough cut, interrupting the hard boundary.
 const shoal=side<0?(1-step(a,4.8,8))*step(a,.82,1.52)*bell((z+10)/6.4):0
 const driftTop=.213+.214*bell((z+6.47+.18*u)/2.22)+.134*bell((z+11.73-.32*u)/2.254)+.063*drift
 // Snow crossing the lane meets the compacted centre in short lips.
 // Allow the sides to carry a higher mass than the thin middle ridge.
 const scarp=step(foot,-.129,.08)*(1-step(foot,.13,.43))
 const spall=Math.max(0,crust.height(arc*1.17,z-.68)-.085)
 const chips=near*(scarp*.074+.005*(1-step(a,.31,.465)))*spall
 // Broad accumulations along the windbreak and under the low eaves.
 const verge=.175*step(-x,.93,2.32)*bell((z+16.92-.4*u)/2.45)
 const yardDrift=.17*bell((z+45.03-.29*sin(3*x))/1.17)*step(x,-.24,.97)*(.77+.29*cos(3.33*x))
  +.142*bell((z+46.94-.39*x)/.88)*bell((x+2.)/1.03)
 // Thin sweeps bridge the lip and the meadow. Break up the end of
 // the cut where blown snow has already buried the old bank.
 const blown=shoulder*(1-step(a,5.6,15))*(.015*wash+.014*sweep+.007*flake)
 const floor=T.MathUtils.lerp(driftFloor,driftTop,shoal)+road*(sculpt+chips)+verge+yardDrift+blown
 return [floor,road*(.74*wheel+.26*bed),road*split,road*(1-step(a,.77,1.15)),arc]
}
function snowSurface(brush,crust){
 return new T.ShaderMaterial({
  uniforms:{...light,brush:{value:brush},slopeInk:{value:crust.map},squall:{value:0}},defines:{WOODLAND_GROUND:1},
  vertexShader:`
   attribute vec4 rut;
   varying vec3 world,axis,local;
   varying vec4 load;
   void main(){
    local=position;
    world=(modelMatrix*vec4(position,1.)).xyz;
    axis=(vec4(normalMatrix*normal,0.)*viewMatrix).xyz;
    load=rut;
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
   }`,
  fragmentShader:`
   ${lightGLSL}
   uniform sampler2D brush,slopeInk;
   uniform float squall;
   varying vec3 world,axis,local;
   varying vec4 load;
   void main(){
    vec2 p=local.xz;
    float distanceToEye=distance(world,cameraPosition);
    // Short overlapping strokes, in metres. The colder compressed snow
    // holds small scuffs. Fresh drifts keep the wider, quieter strokes.
    vec2 u=vec2(p.x+.36*p.y,p.y-.135*p.x);
    float dust=texture2D(brush,u*vec2(.107,.084)).g-.41;
    float field=(texture2D(brush,u*vec2(.044,.036)).g-.404)*5.31;
    float shoulder=smoothstep(1.02,2.54,abs(load.w)+.25*field+.96*dust);
    // Keep the blue shadow one connected mass. Only the lip and the
    // uncompressed strip between wheels should break the low sun.
    float path=load.z;
    vec3 n=normalize(axis);
    float lip=smoothstep(.24,.65,abs(n.x));
    // Read the same brush loads that displaced this piece of ground.
    // Changes in the light turn a low stroke into a little ridge of light.
    float weight=(1.-smoothstep(1.35,2.89,abs(load.w)+.22*field))*(1.-smoothstep(39.,47.,-p.y));
    weight*=smoothstep(-13.,-7.,-p.y);
    vec3 stroke=(texture2D(slopeInk,vec2(.5+load.w/6.,p.y/12.)).rgb-.502)*weight;
    float tyre=load.x;
    float flakes=load.y;
    vec3 U=normalize(vec3(n.y,-n.x,0.));
    vec3 W=cross(U,n);
    float loose=flakes+path*(1.-tyre);
    float dry=stroke.b*(.04+.134*loose);
    vec3 normal=normalize(n+W*dry+U*(.032*stroke.r));
    float facing=dot(normal,beam);
    float blockSun=shadowAt(world+.038*n,0.,receiverSlope(n));
    float sun=1.-smoothstep(.106,.996,blockSun);
    float high=smoothstep(.15,.71,beam.y);
    float scatter=pow(max(0.,dot(normalize(world-cameraPosition),beam)),5.);
    float grazing=scatter*(1.-high);
    float micro=max(length(dFdx(n)),length(dFdy(n)));
    float spread=.074+.012*path+.155*min(micro,.5);
    // A steep drift receives diffuse light from the surrounding snow.
    // Keep the fine chisel cuts, but mute their forward-scattering spike.
    float cosine=facing+.019*dust+.072*lip-.01*path+stroke.g*(.091+.068*lip);
    float direct=smoothstep(.153-spread*.61,.153+spread,cosine);
    float soft=smoothstep(.013,.262,cosine);
    float glint=.31*grazing*smoothstep(.129,.206,cosine)*(1.-.42*lip)*(1.-.51*shoulder);
    // In the asset library the sun is higher than in the lane. Keep
    // modelling the slope at noon, after the grazing bands saturate.
    float diffuse=.08+.83*smoothstep(.19,1.,facing);
    float exposure=mix(min(1.,.39*direct+.31*soft+glint),diffuse,high)*sun;
    vec3 cool=mix(vec3(.418,.472,.551),vec3(.503,.575,.675),high);
    vec3 warm=mix(vec3(1.038,.85,.623),vec3(.993,.987,.954),high);
    cool+=.046*(n.y-.61)+.027*facing-.038*blockSun;
    cool+=vec3(.061,.056,.047)*soft*(1.-high);
    // Snow on the verge scatters more sky than compacted tracks. Keep the
    // cut face luminous at dawn, while small hollows stay cool in shade.
    cool+=vec3(.067,.06,.054)*(1.-.83*path)*(1.-.6*high);
    float rimGlow=lip*(1.-.76*high)*sun*smoothstep(-.48,.33,cosine);
    exposure=mix(exposure,.94,rimGlow*.72);
    exposure*=1.-.86*squall;
    cool+=vec3(.15,.14,.126)*squall;
    vec3 snow=mix(cool,warm,exposure);
    // The broken edge reads as one brush even in shade. Carry the
    // blue of skylight through the shadows rather than darkening them.
    float paint=stroke.g*2.;
    float body=smoothstep(.18,.43,abs(paint));
    float ink=paint*(.51+.49*body)*(1.-.45*tyre);
    vec3 tint=mix(vec3(.126,.135,.15),vec3(.077,.112,.147),exposure);
    snow+=tint*ink*(paint<0.?.58:1.-.45*exposure);
    snow+=stroke.r*.033+dust*.036;
    snow-=vec3(.066,.066,.06)*high*exposure;
    float drift=field*.41+dust*1.14;
    snow+=vec3(.083,.088,.095)*shoulder*drift;
    snow-=vec3(.052,.047,.041)*tyre*(1.-smoothstep(28.,79.,distanceToEye));
    snow=mix(snow,vec3(.706,.744,.778),smoothstep(62.,204.,distanceToEye));
    snow=mix(snow,vec3(.706,.771,.815),1.-exp(-.014*distanceToEye*squall));
    vec3 dark=snow*vec3(.22,.34,.51)+vec3(.024,.039,.112);
    gl_FragColor=vec4(mix(dark,snow,sky.x),1.);
   }`
 })
}
function grid(lo,hi,n){
 return Array.from({length:n+1},(_,i)=>lo+(hi-lo)*i/n)
}
export function snowGround(seed=852,sample=false){
 const x=sample?grid(-3.4,3.4,98):[...grid(-3.91,-2.04,33).slice(0,-1),...grid(-2.04,1.71,164)]
 const z=sample?grid(-10.8,-3,98):[...grid(-46,-13,217).slice(0,-1),...grid(-13,1,356)]
 if(!sample){
  for(let i=1;i<=42;i++){
   const d=183*(i/42)**3
   x.unshift(-3.91-.062*i-d);x.push(1.71+.036*i+d)
   z.unshift(-46-.174*i-d);z.push(1+.065*i+d)
  }
 }
 // Match the coordinates stored by the Float32 position attribute,
 // including the outermost samples of the snow field.
 for(const axis of [x,z])for(let i=0;i<axis.length;i++)axis[i]=Math.fround(axis[i])
 const brush=groundPigment(seed),field=fieldRelief(brush)
 const row=[],drifts=snowDrifts(seed),crust=snowCrust(seed)
 const ground=paintedTerrain({axes:{x,z},bounds:[x[0],z[0],x.at(-1),z.at(-1)],
  segments:[x.length-1,z.length-1],floorY:(x,z)=>{
   const [h,wheel,berm,road,arc]=profile(x,z,seed,drifts,crust,field)
   row.push(wheel,berm,road,arc)
   return h
  },surface:()=>snowSurface(brush,crust),seed,shortGrass:0})
 const {mesh}=ground,g=mesh.geometry
 g.setAttribute('rut',new T.Float32BufferAttribute(row,4))
 mesh.userData.recipe=recipe('nature.snow-track',{seed})
 mesh.name='积雪车辙'
 return ground
}
export function snowSample({seed}){return snowGround(seed,true).mesh}
