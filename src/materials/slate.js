import * as T from 'three'
import {light,lightGLSL} from '../lighting/light.js'
import {fir} from './brush.js'
import {air,palette} from './batches.js'

// The unlit Creekside Camp stone and foliage swatches.
const stone=palette('252d32 30373a 394343 4f554e 6e7060 8c8873 b2a388 cdb795 dfcba2')
const swatch=c=>'vec3('+c.convertLinearToSRGB().toArray().map(x=>x.toFixed(6)).join(',')+')'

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
  for(let ch=0;ch<2;ch++)for(let i=0;i<(ch?264:108);i++){
   const x=r(0,size),y=r(0,size),a=r(-1.32,1.47)
   const w=ch?r(4,18):r(13,49),h=w*r(.21,.73),tone=r(41,217)
   flake(x,y,w,h,a,ch,tone)
   for(let j=0;j<5;j++){
    const u=r(-1,1)*w,v=r(-1,1)*h
    flake(x+Math.cos(a)*u-Math.sin(a)*v,y+Math.cos(a)*v+Math.sin(a)*u,
     w*r(.084,.65),h*r(.106,.53),a+r(-.28,.32),ch,tone+r(-25,25))
   }
  }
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
   varying vec3 world,local,axis,rest;
   varying vec4 material;
   varying vec2 bed;
   varying float pebble,growth;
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
    local=position+.71*pebble*bedding.xyz;
    bed=.5+.5*bedding.xz;
    world=(modelMatrix*vec4(position,1.)).xyz;
    rest=normal;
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
   varying vec3 world,local,axis,rest;
   varying vec4 material;
   varying vec2 bed;
   varying float pebble,growth;
   uniform sampler2D brush;
   // Oblique object-space projections retain their position as the
   // viewer moves. A different rotation separates the two scales.
   vec2 stoneGrain(vec3 p,vec3 n){
    vec3 u=normalize(vec3(.874,.29,-.39));
    vec3 v=normalize(cross(u,vec3(.14,1.,.25)));
    mat3 basis=mat3(u,v,cross(u,v));
    p=p*basis;
    n=abs(n*basis);
    n*=n;
    return n.x*texture2D(brush,p.yz+vec2(.06,.51)).rg+
           n.y*texture2D(brush,p.zx+vec2(.27,.12)).rg+
           n.z*texture2D(brush,p.xy).rg-.502;
   }
   void main(){
    vec3 face=normalize(cross(dFdx(world),dFdy(world)));
    vec3 baseNormal=normalize(axis);
    float moss=material.y;
    vec3 n=normalize(mix(baseNormal,face,.062*(1.-moss)));
    float up=max(n.y,0.);
    vec2 large=stoneGrain(local*.184,normalize(rest));
    vec2 small=stoneGrain(.47*local.zxy+vec3(.12,.59,.026),normalize(rest.zxy));
    float chip=.131*large.r+.106*large.g+.078*small.r+.061*small.g;
    // A few broad scales stay legible in shade. Fine splinters collect
    // at their broken ends instead of filling the stone uniformly.
    float tooth=.84*small.g+.91*large.g-.56*small.r;
    chip+=.071*smoothstep(.211,.281,tooth)-.086*smoothstep(.226,.293,-tooth);
    vec2 stainField=stoneGrain(local*vec3(.273,.384,.221)+vec3(.34,.21,.56),normalize(rest));
    float bloom=stainField.g+.62*stainField.r+.48*small.g;
    float flakes=.094*smoothstep(.16,.205,bloom)-.103*smoothstep(.194,.252,-bloom);
    #ifdef WET_STONE
     chip+=flakes+.25*stainField.r+.081*stainField.g;
    #else
     chip+=.52*flakes;
    #endif
    #ifndef WET_STONE
     // Bare returns have no bedding coordinates. A constant UV has a
     // zero footprint and can produce NaNs in anisotropic filtering.
     // Derivatives must be evaluated before the varying branch.
     vec2 du=dFdx(bed),dv=dFdy(bed);
     if(material.w>0.&&dot(du,du)+dot(dv,dv)>0.){
      float stain=textureGrad(brush,bed,du,dv).b-.502;
      chip+=material.w*stain*(.453+.138*large.r);
     }
    #endif
    vec3 mineral=${swatch(stone(.459))}+vec3(-.017,-.009,.025);
    float flecks=large.r-.59*small.r+.61*stainField.g;
    float broken=.108*smoothstep(.117,.184,flecks)-.083*smoothstep(.164,.225,-flecks);
    chip+=pebble*(broken+.088*large.r+.032*small.g);
    mineral+=material.x+chip;
    #ifdef WET_STONE
     // Only the short contact at the moving waterline can change the
     // pigment. Never use a vertical ramp to model the lighting.
     mineral+=vec3(-.025,-.006,.006);
     mineral*=mix(vec3(.57,.69,.78),vec3(1.),smoothstep(.002,.128,material.w+.07*small.g));
    #endif
    if(moss>.5){
      mineral=mix(${swatch(fir(.318))},${swatch(fir(.485))},.42+.4*material.z);
      mineral+=vec3(.039,.006,-.073)+.114*large.g+.147*small.r+.121*small.g;
    }
    // Sparse crust on exposed stone. It follows the same mineral
    // flakes as the bed, with a dry fringe above the splash line.
    float crust=smoothstep(.35,.82,growth)*(1.-moss);
    float fleck=.84*stainField.r-.62*large.g+.94*small.g;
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
    float skyView=.494+.506*up;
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
    float fracture=.71*small.r+.87*large.r-.71*stainField.r+.43*large.g;
    float seam=.096*smoothstep(.112,.16,fracture)-.065*smoothstep(.17,.226,-fracture);
    mineral+=reflected*(seam+.42*chip);
    mineral+=.134*direct*chip;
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
