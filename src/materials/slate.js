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
  // The blue channel is a colour study in slab coordinates. These
  // interlocking planes are pigment, so they also work in reverse light.
  // Integrate subpixel coverage along the slanted edges. A single
  // texel on the front return can span several pixels at grazing angles.
  const coverage=new Float32Array(size)
  function plane(colour,outline,channel=2){
   const p=outline.map(([u,v])=>[(u+1)*size*.5,(v+1)*size*.5])
   const ys=p.map(q=>q[1]),end=Math.max(...ys)
   const hits=[]
   for(let row=Math.floor(Math.min(...ys));row<end;row++){
    coverage.fill(0)
    for(let y=row+.125;y<row+1;y+=.25){
     hits.length=0
     let a=p.at(-1)
     for(const b of p){
      if((a[1]>y)!==(b[1]>y))hits.push(a[0]+(b[0]-a[0])*(y-a[1])/(b[1]-a[1]))
      a=b
     }
     hits.sort((a,b)=>a-b)
     for(let i=0;i<hits.length;i+=2){
      const left=hits[i],right=hits[i+1]
      for(let x=Math.floor(left);x<right;x++)
       coverage[x]+=.25*(Math.min(x+1,right)-Math.max(x,left))
     }
    }
    for(let x=0;x<size;x++)if(coverage[x]){
     const k=(row*size+x)*4+channel
     pixels[k]=Math.round(pixels[k]+coverage[x]*(colour-pixels[k]))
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
  // Broad, quiet centre. Leave the sharpest accents at the chipped
  // heel, the broken front and the small step beside the moss.
  plane(155,[[-.84,.61],[-.72,-.62],[.8,-.56],[.91,-.21],[.52,-.29],
   [.58,-.248],[.395,-.241],[.269,-.305],[.281,-.268],[.128,-.245],
   [.154,-.213],[-.071,-.257],[-.209,-.181],[-.153,-.177],[-.234,-.127],
   [-.317,-.123],[-.485,.063],[-.42,.057],[-.5,.172],[-.625,.244],[-.619,.348]])
  plane(181,[[-.6,-.64],[-.095,-.58],[.131,-.403],[-.172,-.415],
   [-.089,-.355],[-.329,-.37],[-.313,-.33],[-.458,-.297],[-.608,-.114],[-.606,-.21],[-.76,.04]])
  plane(172,[[.096,-.228],[.336,-.219],[.447,-.141],[.416,-.131],[.675,-.066],
   [.551,-.046],[.467,-.078],[.412,-.063],[.227,-.159],[.257,-.15]])
  plane(98,[[-.76,.46],[-.594,.34],[-.495,.346],[-.376,.22],[-.42,.35],
   [-.288,.345],[-.209,.433],[-.116,.409],[-.163,.479],[.037,.581],[-.028,.65],[-.633,.67]])
  plane(92,[[-.042,.11],[.123,.108],[.14,.05],[.26,.109],[.418,.026],[.361,.201],
   [.45,.247],[.342,.278],[.503,.475],[.115,.606],[.026,.437],[.118,.455],[.074,.341],
   [.15,.354],[.175,.258],[.131,.237],[.139,.186]])
  plane(74,[[.32,.163],[.508,-.084],[.665,.135],[.681,.432],[.521,.345],[.522,.227]])
  plane(160,[[-.24,.31],[-.173,.265],[-.035,.314],[.021,.371],[-.091,.352],[-.066,.393],[-.16,.358]])
  plane(72,[[-.407,.48],[-.327,.449],[-.256,.506],[-.308,.586],[-.438,.529]])
  plane(199,[[-.792,.49],[-.63,-.415],[-.598,-.447],[-.666,-.061],[-.706,.045],[-.701,.115]])
  plane(212,[[-.59,-.586],[-.451,-.538],[-.237,-.514],[-.325,-.49],[-.437,-.491],[-.513,-.458],[-.61,-.482]])
  // A few staggered, chisel-ended dabs in related groups.
  function cut(x,y,w,h,t,colour){
   plane(colour,[[x,y],[x+.22*w,y-h],[x+w,y+t],[x+.7*w,y+t+.68*h],[x+.33*w,y+.46*t+.44*h]])
  }
  cut(-.5,-.267,.154,.032,.025,206)
  cut(-.434,-.193,.052,.019,-.012,188)
  cut(-.319,-.215,.046,.016,.015,200)
  cut(-.221,-.331,.21,.036,.053,202)
  cut(-.108,-.262,.056,.018,.015,229)
  cut(-.065,-.227,.094,.027,.032,174)
  cut(.082,-.176,.165,.031,.045,79)
  cut(.208,-.053,.066,.021,.031,166)
  cut(.298,-.112,.12,.025,.028,206)
  cut(.46,-.34,.182,.033,.042,209)
  cut(.414,-.351,.04,.02,.008,185)
  cut(-.56,.206,.098,.022,-.043,85)
  cut(-.517,.15,.033,.014,-.016,100)
  cut(-.174,.347,.071,.027,.024,210)
  cut(-.051,.39,.045,.019,.019,166)
  cut(-.065,.493,.082,.028,.041,81)
  cut(.067,.207,.039,.02,.014,79)
  cut(.367,.023,.125,.021,-.064,183)
  cut(.537,-.024,.18,.036,.081,178)
  cut(.677,.109,.099,.021,.038,168)
  cut(-.665,.014,.072,.025,.026,202)
  cut(-.563,.246,.042,.022,-.036,162)
  cut(-.375,.366,.059,.02,-.018,77)
  cut(-.23,.464,.066,.014,.027,143)
  cut(-.158,.516,.021,.009,.009,162)
  cut(-.085,.562,.094,.021,.009,64)
  cut(.081,.423,.072,.018,.027,143)
  cut(.188,.259,.096,.017,.054,66)
  plane(71,[[.086,.225],[.121,.221],[.143,.239],[.169,.238],[.139,.26],[.132,.25]])
  cut(.11,.279,.035,.011,-.009,79)
  cut(.231,.318,.024,.011,.014,69)
  // The alpha channel holds the return in its own frame. The first
  // row follows the lip even when the crown slopes or the toe drops.
  const split=(ink,points)=>plane(ink,points.map(([u,t])=>[u,1.8*t-.9]),3)
  split(77,[[-.78,-.01],[-.549,-.01],[-.453,.27],[-.515,.223],[-.453,.452],[-.73,.43]])
  split(170,[[-.577,-.01],[-.431,-.01],[-.328,.168],[-.411,.129],[-.357,.34],[-.492,.18]])
  split(212,[[-.55,-.01],[-.47,-.01],[-.434,.028],[-.485,.021],[-.466,.063],[-.522,.04]])
  split(62,[[-.364,-.01],[-.31,-.01],[-.167,.33],[-.243,.183],[-.289,.156]])
  split(204,[[-.307,-.01],[-.25,-.01],[-.166,.183],[-.227,.096],[-.265,.08]])
  split(75,[[-.198,-.01],[-.137,-.01],[-.078,.148],[-.132,.097],[-.095,.222],[-.151,.177]])
  split(166,[[-.116,-.01],[-.058,-.01],[-.037,.056],[.018,.103],[-.018,.095],[-.002,.161],
   [-.041,.136],[-.044,.204],[-.087,.085],[-.054,.106]])
  split(221,[[-.118,-.01],[-.072,-.01],[-.06,.031],[-.093,.015]])
  split(168,[[.003,.003],[.025,.014],[.063,.085],[.032,.061]])
  split(78,[[.067,-.01],[.18,-.01],[.25,.161],[.151,.071],[.228,.34],[.136,.185]])
  split(185,[[.22,-.01],[.26,-.01],[.274,.074],[.307,.105],[.288,.112],[.293,.19],[.245,.097]])
  split(209,[[.075,.079],[.086,.078],[.104,.114],[.086,.105]])
  split(59,[[.316,-.01],[.488,-.01],[.434,.091],[.471,.159],[.34,.083]])
  split(83,[[-.122,.115],[-.073,.137],[-.052,.218],[-.102,.154]])
  cut(-.424,-.016,.117,.022,.005,166)
  cut(-.391,.02,.038,.013,.005,182)
  cut(-.29,-.048,.031,.012,-.009,98)
  cut(-.244,-.082,.072,.024,.015,102)
  cut(.37,-.332,.071,.015,.009,197)
  cut(-.171,-.419,.052,.029,.009,230)
  cut(-.122,-.367,.018,.019,.007,210)
  cut(.05,-.155,.04,.026,-.014,174)
  cut(.116,.179,.058,.014,-.009,180)
  cut(.079,.15,.02,.009,.009,166)
  cut(.184,.351,.08,.029,.007,148)
  cut(.287,.041,.044,.019,-.012,196)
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
   varying float pebble,growth,foot;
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
     foot=0.;
     growth=tint.z*smoothstep(.02,.18,tint.y);
     material=vec4(.095*(tint.x-.45),step(.49,tint.w),max(0.,2.*tint.w-1.),tint.y);
    #else
     foot=1.-smoothstep(.1,.91,bedding.y);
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
   varying float pebble,growth,foot;
   uniform sampler2D brush;
   #ifdef ROCK_CONTACTS
    uniform vec4 sole[5],rootLine[12];
    float pressure(vec3 p){
     float occlusion=0.;
     for(int i=0;i<5;i++){
      vec3 d=(p-sole[i].xyz)/sole[i].w;
      occlusion=max(occlusion,1.-smoothstep(.28,1.22,length(d*vec3(1.,2.,.87))));
     }
     for(int i=0;i<12;i+=2){
      vec4 a=rootLine[i],b=rootLine[i+1];
      vec3 v=b.xyz-a.xyz;
      float f=clamp(dot(p-a.xyz,v)/dot(v,v),0.,1.);
      vec4 q=mix(a,b,f);
      float gap=length((p-q.xyz)*vec3(1.,.65,1.))-q.w;
      occlusion=max(occlusion,1.-smoothstep(-.015,.144,gap));
     }
     return occlusion;
    }
   #endif
   // Lay long strokes along the shelf, and lean into the fault
   // on the returns. Blend paint, never the projection coordinates.
   vec2 stoneGrain(vec3 p,vec3 n){
    vec3 weight=mix(n*n,vec3(1./3.),.19);
    vec2 west=texture2D(brush,vec2(p.y+.33*p.z,p.z+.12*p.y)+vec2(.06,.51)).rg;
    vec2 top=texture2D(brush,vec2(p.x+.21*p.z,p.z-.17*p.x)+vec2(.27,.12)).rg;
    vec2 front=texture2D(brush,vec2(p.y-.28*p.x,p.x+.21*p.y)).rg;
    return weight.x*west+weight.y*top+weight.z*front-.502;
   }
   // Keep the steps crisp up close, but cover the pixel footprint on
   // receding planes. The brush is sampled before any material branch.
   float band(float edge,float v){
    float width=clamp(.52*fwidth(v),.012,.105);
    return smoothstep(edge-width,edge+width,v);
   }
   void main(){
    vec3 face=normalize(cross(dFdx(world),dFdy(world)));
    vec3 grain=normalize(rest);
    vec2 block=stoneGrain(.132*local,grain);
    vec2 tip=stoneGrain(.26*local.zxy+vec3(.12,.59,.026),grain.zxy);
    float dab=block.r+.4*block.g+.21*tip.r;
    float drag=block.g+.46*tip.r+.32*tip.g;
    float moss=material.y;
    float bedPaint=0.,slab=0.,lip=0.;
    #ifndef WET_STONE
     vec2 du=dFdx(bed),dv=dFdy(bed);
     slab=abs(material.w);
     lip=max(0.,-material.w);
     if(slab>0.&&dot(du,du)+dot(dv,dv)>0.){
      vec2 panels=textureGrad(brush,bed,du,dv).ba;
      bedPaint=mix(panels.x,panels.y,lip)-.502;
     }
    #endif
    // Keep one shadow family on the returns. A broken sweep can carry
    // across a corner without rounding the whole silhouette.
    float stroke=band(.102,drag+.38*dab);
    float carry=(.08+.29*stroke)*(1.-moss)*(1.-slab);
    vec3 n=normalize(mix(normalize(axis),sweep,carry));
    float up=max(n.y,0.);
    float flake=band(.12,dab)-band(.146,-dab);
    float dry=band(.217,drag)-band(.226,-drag);
    float chip=(.064*flake+.046*dry)*(.74+.26*up);
    chip=mix(chip,(.545-.113*lip)*bedPaint+.023*flake+.021*dry,slab);
    vec3 mineral=${paintStop(stone,.488)}+vec3(.004,.001,.024);
    mineral+=material.x+chip*(1.+.19*pebble);
    #ifdef WET_STONE
     // tint.y is signed clearance from the local (sloping) stream.
     // Break the high-water mark into short dabs, leaving the toe cold.
     float h=material.w;
     float wet=1.-smoothstep(.187,.245,h+.14*drag+.097*dab);
     float drowned=1.-smoothstep(-.115,.005,h);
     mineral+=vec3(.052,.047,.035)*(1.-wet);
     mineral*=mix(vec3(1.),vec3(.49,.61,.726),wet);
     mineral=mix(mineral,vec3(.099,.233,.263)+.34*mineral,drowned);
    #endif
    float clump=band(.013,tip.r+.67*tip.g+.36*drag);
    float crust=band(.268,.82*tip.r-.41*block.g+.81*tip.g);
    float crown=band(.54,material.z+.57*drag);
    float tuft=band(.021,material.x+.09*tip.g);
    if(moss>.5){
     mineral=mix(${paintStop(fir,.325)},${paintStop(fir,.534)},.58*crown+.42*clump);
     mineral+=vec3(.061,.021,-.061)+.052*dry+.062*(tuft-.5);
    }
    mineral+=vec3(.035,.044,-.062)*crust*smoothstep(.35,.82,growth)*(1.-moss);
    #ifdef WET_STONE
     // Only sheltered ledges with deep retained soil can support a sod
     // edge. The broken edge wraps over the lip under the rooted tufts.
     float shelf=band(.948,growth+.29*dab+.16*drag);
     float sod=shelf*smoothstep(.48,.84,up)*smoothstep(1.16,1.39,h)*(1.-moss);
     mineral=mix(mineral,vec3(.342,.349,.197)+.078*flake+.054*dry,.84*sod);
    #endif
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
     skyColour=sunAmbient*vec3(.763,.971,1.338);
    #endif
    // Cel values follow the same sun and sky as the meadow. Quantise
    // the orientation, keeping the moving canopy and cloud masks intact.
    float facing=max(0.,dot(n,beam));
    float turn=up+(.068*flake+.038*dry)*(1.-slab);
    float shoulder=smoothstep(.225,.36,turn);
    float cap=smoothstep(.64,.774,turn);
    float skyView=.482+.204*shoulder+.314*cap;
    float lit=.19*facing+.47*smoothstep(.095,.21,facing)+.34*smoothstep(.58,.72,facing);
    float direct=(1.-shade)*gap*lit;
    vec3 diffuse=skyColour*skyView*(1.-.078*shade);
    diffuse+=vec3(.02,.045,.066)*cap+vec3(.043,.061,.089)*(1.-cap);
    diffuse+=moss*vec3(.076,.096,-.043);
    diffuse+=vec3(.026,.043,.054)*lip*max(0.,bedPaint)*2.;
    vec3 key=sunColour*vec3(.775,.859,.873)*direct*(1.-.43*moss);
    vec3 paint=mineral*(diffuse+key);
    paint+=direct*vec3(.046,.044,.027)+vec3(.01,.018,.024)*cap*(1.-moss);
    #ifdef WET_STONE
     float scuff=band(.092,drag+tip.r*.35);
     float sheen=(.036+.107*scuff)*smoothstep(.13,.61,up+.115*flake);
     float rim=1.-smoothstep(.012,.047,abs(h-.162+.105*drag));
     paint+=wet*vec3(.32,.72,1.)*(sheen+.069*rim*scuff)*(.67+.33*gap);
     paint=mix(paint,vec3(.059,.134,.164)+.23*paint,.76*drowned);
    #else
     // The surrounding meadow returns a little ochre on low facets,
     // strongest where the grass sees the sun.
     float bounce=(.25+.75*foot)*(1.-.84*cap)*(.49+.51*gap)*(1.-.54*shade);
     paint+=vec3(.113,.111,.046)*bounce;
     if(slab>.5&&lip<.5){
      vec2 p=(bed*2.-1.-vec2(.252,.192))*vec2(6.4,6.1);
      float pocket=1.-smoothstep(.27,1.14,length(p)+.53*drag);
      paint*=1.-.149*pocket;
      float lichen=band(.168,dab+.24*drag)*pocket;
      paint=mix(paint,paint*vec3(.85,1.05,.52),.68*lichen);
     }
     #ifdef ROCK_CONTACTS
      float joint=pressure(world);
      float grit=band(.083,drag+.64*tip.r);
      float loam=joint*grit*smoothstep(.64,.89,growth+.27*joint);
      paint=mix(paint,paint*vec3(1.12,.83,.47),loam);
      paint*=1.-(.51+.12*grit)*joint;
     #endif
    #endif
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
