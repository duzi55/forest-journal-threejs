import * as T from 'three'
import {light,lightGLSL} from '../lighting/light.js'
import {fir} from './brush.js'
import {air} from './batches.js'
import {stone,paintStop} from './creek-palette.js'

// Two independent scales of broken mineral planes. Wrap each stroke
// across the boundary. No UV seams, elevation bands or mesh-edge masks.
let minerals
function mineralPaper(){
 const size=512
 if(!minerals){
  const pixels=new Uint8Array(size*size*4).fill(128)
  let seed=8746
  const r=(a,b)=>a+(b-a)*((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  function flake(x,y,w,h,angle,ch,colour){
   const c=Math.cos(angle),s=Math.sin(angle)
   const outline=[[-.98,-.21],[r(-.86,-.21),-.93],[.21,-.73],[.52,-.93],
    [.97,r(-.63,.29)],[r(.39,.88),.85],[-.19,.74],[-.39,.96],[-.83,.53]]
   const p=outline.map(([a,b])=>[x+a*w*c-b*h*s,y+a*w*s+b*h*c])
   const ys=p.map(q=>q[1]),end=Math.max(...ys)
   for(let row=Math.ceil(Math.min(...ys));row<end;row++){
    const hits=[]
    let a=p.at(-1)
    for(const b of p){
     if((a[1]>row)!==(b[1]>row))hits.push(a[0]+(b[0]-a[0])*(row-a[1])/(b[1]-a[1]))
     a=b
    }
    hits.sort((a,b)=>a-b)
    const base=((row+size)%size)*size
    for(let i=0;i<hits.length;i+=2)for(let col=Math.ceil(hits[i]);col<hits[i+1];col++){
     pixels[(base+(col+size)%size)*4+ch]=colour
    }
   }
  }
  // Overlapping flat brushes. Pigment gathers at the heel, thins
  // through the turn, then separates into a few uneven bristle tips.
  // Keep this rasterizer independent of canvas for the offline assets.
  function pull(x,y,w,h,a,ch,tone){
   const c=Math.cos(a),s=Math.sin(a),bow=r(-.42,.42),slant=r(-.21,.21)
   const bands=Array.from({length:12},()=>[r(-.09,.14),r(-.24,.09),r(-16,16)])
   const dx=Math.ceil(1.26*w*Math.abs(c)+1.6*h*Math.abs(s))
   const dy=Math.ceil(1.26*w*Math.abs(s)+1.6*h*Math.abs(c))
   for(let j=-dy;j<=dy;j++)for(let i=-dx;i<=dx;i++){
    const u=(c*i+s*j)/w
    if(Math.abs(u)>1.24)continue
    const t=1-u*u
    const v=((-s*i+c*j)/h-bow*t)/(.75+.25*t-.13*u)
    if(Math.abs(v)>=1)continue
    const [start,end,grain]=bands[Math.floor((v+1)*6)]
    if(u< -1+start+.32*v*v||u>1+end+slant*v-.29*v*v)continue
    const k=(((y+j+size)%size)*size+(x+i+size)%size)*4+ch
    const load=.78-.14*u-.24*Math.abs(v)**5
    pixels[k]+=load*(Math.max(0,Math.min(255,tone+grain))-pixels[k])
   }
  }
  for(let i=0;i<216;i++){
   const x=Math.floor(r(0,size)),y=Math.floor(r(0,size))
   const a=.25*Math.sin(.031*y)+.22*Math.cos(.044*x)+r(-.58,.58)
   const w=r(15,56),h=w*r(.32,.64),tone=r(28,227)
   pull(x,y,w,h,a,0,tone)
   for(let j=0;j<4;j++){
    const u=w*r(-.76,.94),v=h*r(-1.22,1.22)
    pull(Math.round(x+u*Math.cos(a)-v*Math.sin(a)),Math.round(y+u*Math.sin(a)+v*Math.cos(a)),
     w*r(.23,.74),h*r(.14,.48),a+r(-.22,.22),1,tone+r(-22,22))
   }
  }
  // Keep the landmark streaks stable when the brush recipe changes.
  seed=2515814082
  // The slate cleaves diagonally from a thin, exposed heel into a
  // broader broken toe. Values describe mineral inclusions, not light.
  // Work in bed coordinates so the missing bits stay under the same
  // edge when the camera or the sun goes around it.
  function streak(value,x,y,u,v,width,count){
   const dx=u-x,dy=v-y
   const a=Math.atan2(dy,dx),span=Math.hypot(dx,dy)
   for(let i=0;i<count;i++){
    const t=(i+r(.04,.98))/count,scale=.28+.72*Math.sin(t*3.14)
    const p=x+dx*t,q=y+dy*t+width*r(-.66,.58)
    const d=span*r(.52,1.42)/count
    const pigment=value+r(-16,17)
    if(r(0,1)>.13)flake((p+1)*size*.5,(q+1)*size*.5,
      d*size*.55,width*size*.44*scale,a+r(-.16,.16),2,pigment)
    for(let k=0;k<7;k++){
     const X=p+d*r(-1.1,1.3),Y=q+width*r(-1.44,1.32)
     flake((X+1)*size*.5,(Y+1)*size*.5,d*size*r(.04,.39),
      width*size*r(.024,.21),a+r(-.61,.49),2,pigment+r(-22,22))
    }
   }
  }
  streak(183,-.559,-.48,-.117,-.324,.041,6)
  streak(165,-.305,-.42,.231,-.187,.109,6)
  streak(210,-.184,-.314,-.022,-.216,.058,7)
  streak(68,-.013,-.22,.192,-.159,.045,6)
  streak(180,.138,-.181,.643,-.074,.107,7)
  streak(191,.392,-.334,.586,-.305,.041,6)
  streak(71,.491,-.281,.675,-.248,.034,6)
  streak(63,-.549,.383,-.431,.436,.033,6)
  streak(48,-.407,.481,-.292,.519,.056,7)
  streak(71,-.231,.516,-.096,.585,.052,8)
  streak(177,-.149,.31,.038,.407,.065,6)
  streak(65,-.067,.36,.043,.397,.025,6)
  streak(48,.043,.479,.217,.496,.058,8)
  streak(73,.206,.087,.362,.114,.061,6)
  streak(190,.33,-.065,.398,-.026,.052,8)
  streak(49,.387,.038,.524,.079,.062,7)
  streak(188,.593,.026,.814,.168,.078,6)
  streak(70,.638,.086,.749,.167,.045,4)
  streak(161,-.674,-.03,-.516,.063,.062,6)
  streak(116,-.592,-.02,-.553,.137,.041,3)
  minerals=pixels
 }
 const brush=new T.DataTexture(minerals,size,size,T.RGBAFormat)
 brush.wrapS=brush.wrapT=T.RepeatWrapping
 brush.magFilter=T.LinearFilter
 brush.minFilter=T.LinearMipmapLinearFilter
 brush.anisotropy=4
 brush.generateMipmaps=true
 brush.needsUpdate=true
 return brush
}

export function slatePaint(wet=false){
 const brush=mineralPaper()
 const paint=new T.ShaderMaterial({
  uniforms:{...light,air,brush:{value:brush}},
  defines:wet?{WET_STONE:1}:{},
  vertexShader:`
   varying vec3 world,local,axis,rest,sweep;
   varying vec4 material;
   varying vec2 bed;
   varying float pebble,growth;
   attribute vec3 brushNormal;
   attribute vec4 bedding;
   #ifdef WET_STONE
    attribute vec4 tint;
   #else
    attribute vec4 load;
    attribute float retention;
   #endif
   void main(){
    // Normalize mark size only on the small stones. Their local
    // coordinates travel with the mesh; the light still uses world.
    pebble=1.-smoothstep(.31,1.08,bedding.w);
    local=position+.52*pebble*bedding.xyz;
    bed=.5+.5*bedding.xz;
    world=(modelMatrix*vec4(position,1.)).xyz;
    rest=mix(normal,brushNormal,.48);
    sweep=(vec4(normalMatrix*brushNormal,0.)*viewMatrix).xyz;
    axis=normalize((vec4(normalMatrix*normal,0.)*viewMatrix).xyz);
    #ifdef WET_STONE
     growth=tint.z*smoothstep(.02,.18,tint.y);
     material=vec4(.095*(tint.x-.45),step(.49,tint.w),max(0.,2.*tint.w-1.),tint.y);
    #else
     growth=retention;
     material=load;
    #endif
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
   }`,
  fragmentShader:`
   ${lightGLSL}
   varying vec3 world,local,axis,rest,sweep;
   varying vec4 material;
   varying vec2 bed;
   varying float pebble,growth;
   uniform sampler2D brush;
   // Lay long strokes along the shelf, and lean into the fault
   // on the returns. Blend paint, never the projection coordinates.
   vec2 stoneGrain(vec3 p,vec3 n){
    vec3 weight=mix(n*n,vec3(1./3.),.19);
    vec2 west=texture2D(brush,vec2(p.y+.33*p.z,p.z+.12*p.y)+vec2(.06,.51)).rg;
    vec2 top=texture2D(brush,vec2(p.x+.21*p.z,p.z-.17*p.x)+vec2(.27,.12)).rg;
    vec2 front=texture2D(brush,vec2(p.y-.28*p.x,p.x+.21*p.y)).rg;
    return weight.x*west+weight.y*top+weight.z*front-.502;
   }
   void main(){
    vec3 face=normalize(cross(dFdx(world),dFdy(world)));
    vec3 baseNormal=normalize(axis);
    float moss=material.y;
    // Carry the hue of the underpainting into the shorter overlaid marks.
    vec3 grain=normalize(rest);
    vec2 block=stoneGrain(.163*local,grain);
    vec2 tip=stoneGrain(.305*local.zxy+vec3(.12,.59,.026),grain.zxy);
    float dab=block.r+.47*block.g+.35*tip.r;
    float drag=block.g+.61*tip.r+.39*tip.g;
    // The loaded part of the brush spans the turn between two planes.
    // Drier passages show the cut underneath. Depth uses the true face.
    float carry=(.09+.63*smoothstep(-.078,.102,drag+.47*dab))*(1.-moss);
    vec3 n=normalize(mix(baseNormal,sweep,carry));
    float up=max(n.y,0.);
    float chip=.184*dab+.085*drag+.049*smoothstep(.18,.259,drag)-.031*smoothstep(.18,.249,-drag);
    #ifndef WET_STONE
     // Bare returns have no bedding coordinates. A constant UV has a
     // zero footprint and can produce NaNs in anisotropic filtering.
     // Derivatives must be evaluated before the varying branch.
     vec2 du=dFdx(bed),dv=dFdy(bed);
     if(material.w>0.&&dot(du,du)+dot(dv,dv)>0.){
      float stain=textureGrad(brush,bed,du,dv).b-.502;
      chip+=material.w*stain*(.375+.092*block.r);
     }
    #endif
    // Use the camp's stone swatches directly. Keep the few accents on
    // small stones broad enough to survive the walk back to the ridge.
    vec3 mineral=${paintStop(stone,.477)}+vec3(.003,-.003,.015);
    mineral+=vec3(.066,.017,-.093)*block.r;
    mineral+=material.x+chip*(1.+.22*pebble);
    #ifdef WET_STONE
     // Only the short contact at the moving waterline can change the
     // pigment. Never use a vertical ramp to model the lighting.
     mineral+=vec3(-.025,-.006,.006);
     mineral*=mix(vec3(.57,.69,.78),vec3(1.),smoothstep(.002,.128,material.w+.07*tip.g));
    #endif
    if(moss>.5){
      mineral=mix(${paintStop(fir,.318)},${paintStop(fir,.485)},.42+.4*material.z);
      mineral+=vec3(.039,.006,-.073)+.116*block.g+.11*tip.r+.072*tip.g;
    }
    // Sparse crust on exposed stone. It follows the same mineral
    // flakes as the bed, with a dry fringe above the splash line.
    float crust=smoothstep(.35,.82,growth)*(1.-moss);
    float fleck=.84*tip.r-.62*block.g+.94*tip.g;
    float lichen=smoothstep(.31,.331,fleck)*crust;
    mineral+=vec3(.023,.032,-.073)*lichen;
    // Offset with the receiving plane rather than its smoothed normal.
    float incidence=dot(face,beam);
    float reach=.13;
    if(shadowScale>0.&&shadowScale<.01)
     reach=1.72/(float(textureSize(crownMap,0).x)*shadowScale);
    float bias=reach*sqrt(max(0.,1.-incidence*incidence))+.023;
    float shade=shadowAt(world+face*bias);
    vec3 sunColour=vec3(1.134,1.066,.931);
    vec3 skyColour=vec3(.419,.502,.645);
    float gap=1.;
    #ifdef SUN_FILTER
     // sunU and sunV already include the current beam direction.
     gap=sunThrough(world);
     sunColour=sunKey;
     skyColour=sunAmbient*vec3(.669,.946,1.372);
    #endif
    float facing=max(0.,dot(n,beam));
    float direct=(1.-shade)*gap*facing;
    // Gather the midtones into a shoulder and a broad top plane.
    // The beam and the shadows still move continuously across both.
    float turn=clamp(up+.30*dab+.23*drag,0.,1.);
    float plane=.36*up+.34*smoothstep(.18,.47,turn)+.30*smoothstep(.61,.82,turn);
    float skyView=.525+.475*plane;
    vec3 diffuse=skyColour*skyView*(1.-shade*.105);
    diffuse+=vec3(.018,.027,.036)*smoothstep(.25,.73,up);
    diffuse+=moss*vec3(.11,.062,-.086);
    vec3 key=sunColour*vec3(.801,.897,.876)*direct*(1.-.35*moss);
    // Skylight and a little light bounced from the bank reach the
    // return below the ledge. Keep occlusion and the direct beam intact.
    float side=(1.-smoothstep(.16,.76,up))*(1.-moss);
    float reflected=side*(1.-smoothstep(.026,.43,direct));
    float fill=reflected*(.63+.37*gap*max(0.,beam.y));
    diffuse+=vec3(.059,.064,.079)*fill;
    mineral+=.12*reflected*chip;
    vec3 paint=mineral*(diffuse+key);
    paint+=direct*vec3(.046,.044,.027)+vec3(.014,.018,.03)*up*(1.-.72*moss);
    paint=wash(paint,direct,moss);
    #ifdef SUN_FILTER
     float d=length(cameraPosition-world);
     vec3 mist=mix(vec3(.102,.164,.23),mix(vec3(.63,.733,.811),vec3(.937,.713,.526),sky.y),sky.x);
     vec3 veil=mix(mist,vec3(.851,.843,.632),sky.x*(1.-smoothstep(37.,64.,d))*.49);
     paint=mix(paint,veil,.164*smoothstep(20.,68.,d)+.69*smoothstep(52.,182.,d));
    #endif
    vec3 rgb=sRGBTransferEOTF(vec4(max(paint,vec3(.012)),1.)).rgb;
    if(lampCount>0)rgb+=nearby(world,n)*(.09+.85*mineral)*(1.-.56*sky.x);
    gl_FragColor=vec4(rgb,1.);
    #include <colorspace_fragment>
   }`
 })
 paint.addEventListener('dispose',()=>brush.dispose())
 return paint
}
