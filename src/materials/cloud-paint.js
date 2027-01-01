import * as T from 'three'
import {cloudDensityGLSL} from '../lighting/cloud-density.js'
import {r,texture,palette,resetSeed} from './batches.js'
import {brushEdges,coverageGLSL} from './coverage.js'
import {wind} from '../environment/wind.js'
import {light,shadowGLSL,washGLSL,paletteRow,dyeGLSL} from '../lighting/light.js'

const pearl=palette('424b56 545f67 6a7174 959697 bcb0a4 efc298')
const cotton=palette('395b79 476983 57768d 6e899a 899aa3 9ba8ad b5b7b2 cfc9b8 e1d8c5 eee4cf f7efdc fff9ef')
const ivory=palette('355976 49718f 658ca7 87a4b5 a6bbc3 c0cbca d6d9cf e1e1d3 eee8d5 f6efd7 fff4d9 fff9df')
const mist=palette('365b77 416581 4e7290 557d98 66869c 738f9f 829bad 94a8b4 b0bbbd dcd5c4')
const sunbreak=palette('445973 526d8f 627da0 718eb3 8ba7ca 9cb6d5 c7d8ea e9ebf0 fff3e1 fff6e4 fffaf0 fffffb')

// Irregular flat brushes. The red channel only carries bristle variation.
function bristles(){
 resetSeed(4932)
 return texture(512,g=>{
  for(let i=0;i<16;i++){
   g.save()
   g.translate(64+128*(i%4),64+128*Math.floor(i/4))
   g.beginPath();g.rect(-60,-60,120,120);g.clip()
   const round=r(.12,.82),bend=r(-18,18),angle=r(-.33,.34)
   for(let j=0;j<109;j++){
    const y=r(-43,43),t=y/44,f=1-t*t*round
    const tip=r(28,57)*f+y*angle,heel=-r(27,50)*f-y*angle
    const v=Math.round(255*r(.19,.81))
    g.strokeStyle='rgb('+v+','+v+','+v+')'
    g.lineCap=j<58?'round':'butt'
    g.lineWidth=j<58?r(3,13):r(.6,2.8)
    g.beginPath();g.moveTo(heel,y)
    g.quadraticCurveTo(0,y+bend,tip,y+r(-8,8));g.stroke()
   }
   g.restore()
  }
 })
}

// Filled, gently uneven filbert impressions. A continuous perimeter keeps
// the tips clean. Only the interior carries faint streaks of pigment.
function filberts(){
 resetSeed(67184)
 return texture(512,g=>{
  for(let i=0;i<16;i++){
   g.save()
   g.translate(64+128*(i%4),64+128*Math.floor(i/4))
   g.beginPath();g.rect(-60,-60,120,120);g.clip()
   const roll=r(-.23,.23),bend=r(-.19,.19),radius=r(.39,.89)
   const phase=r(0,6.28),tip=r(-.13,.18),bump=r(.024,.086)
   g.beginPath()
   for(let j=0;j<=72;j++){
    const a=6.283185*j/72,x=Math.cos(a),y=Math.sin(a)
    const f=1+bump*Math.sin(5*a+phase)+.033*Math.sin(11*a+phase)+r(-.021,.021)
    const u=x*f*Math.abs(x)**(radius-1),v=Math.sign(y)*Math.abs(y)**.87*f*(1+x*tip)
    g.lineTo(50*(u+roll*v),45*(v+bend*(1-x*x)))
   }
   g.closePath()
   g.fillStyle='#808080'
   g.fill()
   g.clip()
   for(let j=0;j<29;j++){
    const y=r(-45,45),v=Math.floor(r(65,188))
    g.lineWidth=r(1,7)
    g.strokeStyle='rgba('+v+','+v+','+v+',.38)'
    g.beginPath();g.moveTo(r(-62,-9),y)
    g.quadraticCurveTo(4,y+bend*45,r(7,66),y+r(-7,7));g.stroke()
   }
   g.restore()
  }
 })
}

// Short swipes of a square, partially loaded brush. The ends split into
// uneven tufts instead of the rounded tips used on fair-weather rolls.
function wisps(){
 resetSeed(631991)
 return texture(512,g=>{
  for(let i=0;i<16;i++){
   g.save()
   g.translate(64+128*(i%4),64+128*Math.floor(i/4))
   const bend=r(-.25,.26),slant=r(-.37,.4),taper=r(.12,.84)
   for(let j=-29;j<=29;j++){
    const v=j/29,y=44*v
    const notch=4.3*Math.sin(v*17+i*3)+3*Math.cos(v*5-i)
    const left=Math.max(-60,-r(36,52)*(1-v*v*(1-taper)*.64)+y*slant+notch)
    const right=Math.min(60,r(33,52)*(1-v*v*taper)+y*slant+.65*notch)
    const grey=Math.round(r(68,186))
    g.strokeStyle='rgb('+grey+','+grey+','+grey+')'
    g.lineWidth=r(4,10)
    g.beginPath();g.moveTo(left,y+4*Math.sin(5*v))
    g.quadraticCurveTo(0,y+42*bend,right,y*(1.13-.57*taper)+r(-2,2))
    g.stroke()
   }
   g.restore()
  }
 })
}

// One instance covers a row of quads, reducing the cost of tiny draws.
// Each mark occupies 13 floats. The first three texels hold the position,
// normal and shape plus the colour and moisture offsets. The row ends in
// one scalar per mark for its distance outside the surface.
const batch=128
function strokeRows({anchor,axes,shape,pigment}){
 const count=anchor.length/3,rows=Math.ceil(count/batch)
 const data=new Float32Array(rows*batch*13)
 for(let i=0;i<count;i++){
  const row=Math.floor(i/batch)*batch*13
  const col=i%batch,offset=row+col*12
  for(let j=0;j<3;j++){
   data[offset+j]=anchor[i*3+j]
   data[offset+4+j]=axes[i*3+j]
  }
  data[offset+3]=pigment[i*3]
  data[offset+7]=pigment[i*3+1]
  data[row+batch*12+col]=pigment[i*3+2]
  for(let j=0;j<4;j++)data[offset+8+j]=shape[i*4+j]
 }
 const marks=new T.DataTexture(data,batch*13/4,rows,T.RGBAFormat,T.FloatType)
 marks.needsUpdate=true
 // position.xy is the corner of a stamp, position.z its column in the row.
 const g=new T.InstancedBufferGeometry()
 const pos=[],indices=[]
 for(let i=0;i<batch;i++){
  for(const [u,v] of [[-.5,.5],[.5,.5],[-.5,-.5],[.5,-.5]])pos.push(u,v,i)
  for(const j of [0,2,1,2,3,1])indices.push(i*4+j)
 }
 g.setIndex(indices)
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.instanceCount=rows
 g.boundingBox=new T.Box3().setFromBufferAttribute(new T.Float32BufferAttribute(anchor,3)).expandByScalar(.056)
 g.boundingSphere=g.boundingBox.clone().expandByScalar(1.1).getBoundingSphere(new T.Sphere())
 return {geometry:g,marks}
}

export function cloudPaint(strokes,{density,invSize,lo,pitch},{opticalDepth,cloudShade,cloudStyle=0},flat,broad,valley=false){
 const {geometry,marks}=strokeRows(strokes)
 const material=new T.ShaderMaterial({
  ...brushEdges,
  defines:valley?{BROAD_STROKES:1,SUNBREAK:1}:broad?{BROAD_STROKES:1}:{},
  uniforms:{...light,marks:{value:marks},brushSamples:{value:0},brush:{value:valley?wisps():broad?filberts():bristles()},volume:{value:density},
   origin:{value:lo.clone().addScalar(-pitch*.5)},invSize:{value:invSize},
   windPower:wind,zones:{value:new Float32Array(7)},shear:{value:new T.Vector2()},cover:{value:1},
   thickness:{value:opticalDepth},shadeStrength:{value:cloudShade},size:{value:flat?.58:1},row:{value:paletteRow(valley?sunbreak:flat?mist:broad?ivory:cotton)}},
  vertexShader:`
   precision highp sampler3D;
   #include <colorspace_pars_fragment>
   uniform vec3 beam,sky;
   #ifdef OPEN_SKY
    uniform vec3 horizon;
   #endif
   ${shadowGLSL}
   ${washGLSL}
   ${dyeGLSL}
   ${cloudDensityGLSL}
   uniform float size,row,shadeStrength;
   #ifdef SNOW_LIGHT
    uniform float squall;
   #endif

   uniform highp sampler2D marks;
   varying vec3 ink;
   varying float opacity;
   varying vec2 coord;
   // Trace towards the shared sun in object space. Short steps keep the
   // small folds legible. Longer steps account for the other columns.
   float opticalDepth(vec3 p,vec3 ray){
    float fog=0.,span=.077,t=.036;
    for(int i=0;i<10;i++){
     fog+=span*moisture(p+ray*(size*t));
     t+=span*1.16;
     span*=1.32;
    }
    return extinction(fog);
   }
   void main(){
    int col=int(position.z);
    ivec2 at=ivec2(3*col,gl_InstanceID);
    vec4 shape=texelFetch(marks,at+ivec2(2,0),0);
    // Unused columns in the final row have zero length.
    if(shape.x==0.){gl_Position=vec4(2.,2.,2.,1.);return;}
    vec4 base=texelFetch(marks,at,0);
    vec4 axes=texelFetch(marks,at+ivec2(1,0),0);
    vec3 anchor=base.xyz, brushNormal=axes.xyz;
    float scatterAt=texelFetch(marks,ivec2(${batch*3}+col/4,gl_InstanceID),0)[col%4];
    vec3 pigment=vec3(base.w,axes.w,scatterAt);
    vec2 corner=position.xy+.5;
    float slope;
    float event=updraft(anchor.xz,slope);
    float wet=water(pigment.y,event);
    if(wet<.003){gl_Position=vec4(2.,2.,2.,1.);return;}
    // Shrink loose tips as water evaporates. Avoid a large translucent
    // quad that resolves into a visible sample grid on a distant skyline.
    float fringe=smoothstep(0.,.14,pigment.z);
    #ifdef BROAD_STROKES
     // Keep neighbouring dabs overlapped until a patch evaporates.
     opacity=smoothstep(.0,.095,wet)*smoothstep(.02,.15,cover);
     float contraction=smoothstep(.0,.105,wet)*(.87+.13*wet);
    #else
     opacity=smoothstep(.0,.45,wet)*smoothstep(.02,.15,cover);
     float contraction=pow(wet,.76);
    #endif
    vec3 place=anchor+brushNormal*(pigment.z*.55*event);
    place.y*=growth(event);
    place.xz+=shear*place.y;
    coord=(vec2(mod(shape.w,4.),floor(shape.w*.25))+corner)*.25;
    // Uniform in each brush mark. No per-fragment lighting work.
    vec3 white=wash(vec3(.996,.985,.951),.94,0.);
    ink=white;
    vec4 p=modelViewMatrix*vec4(place,1.);
    if(shadeStrength>0.){
     vec3 warped=brushNormal;
     warped.y/=growth(event);
     warped.xz-=warped.y*anchor.y*.22*(.52+.48*cover)*slope*zoneAxis;
     warped.y-=dot(shear,warped.xz);
     vec3 n=normalize((vec4(normalMatrix*warped,0.)*viewMatrix).xyz);
     vec3 ray=normalize(inverse(mat3(modelMatrix))*beam);
     vec3 world=(modelMatrix*vec4(place,1.)).xyz;
     float blocked=shadowAt(world);
     float fog=opticalDepth(place,ray);
     float facing=dot(n,beam);
     float direct=smoothstep(-.56,.90,facing)*exp(-1.43*fog);
     float scatter=exp(-.88*fog);
     float exposure=.097+.195*scatter+.557*direct+.082*facing;
     exposure*=1.-.65*blocked;
     float band=clamp(exposure+pigment.x,.015,1.)*9.;
     float lightness=(floor(band)+smoothstep(.14,.86,fract(band)))/9.;
     #ifdef BROAD_STROKES
      // Broad strokes respond to both the local curl and the whole
      // bank's curvature. Both lobes receive the same scene light.
      vec3 bank=((anchor-origin)*invSize-.5)*invSize;
      vec3 ridge=normalize((vec4(normalMatrix*bank,0.)*viewMatrix).xyz);
      float rounded=.46+.59*dot(ridge,beam);
      #ifdef SUNBREAK
       // A softer sky bounce lifts the underside. Keep the pearl edge
       // tied to the illuminated curl rather than one side of the map.
       float milk=.095+.15*scatter+.44*direct+.08*facing+.21*exposure;
       float fieldLight=mix(milk,mix(.318,rounded,scatter),.166);
       float reflected=.112+.278*scatter+.018*(1.+facing)+.157*max(0.,-n.y);
       lightness=max(reflected,fieldLight-.076+.113*scatter);
       // A wet shelf is less reflective than the thin ice at the top.
       // Read the material behind the brush, independently of sun position.
       float depth=textureLod(volume,(anchor-origin-.31*brushNormal)*invSize,0.).r;
       float liquid=smoothstep(.54,.96,depth)*(1.-smoothstep(.56,.85,(anchor.y-origin.y)*invSize.y));
       float silver=exp(-.65*fog);
       lightness+=.088*silver;
       lightness=clamp(lightness*(1.-.38*liquid)+.051*liquid+.34*pigment.x,.106,.999);
       #ifdef LOW_SCUD
        float veil=smoothstep(.04,.59,scatter);
        float under=.32+.126*facing+.084*dot(beam,ridge)+.26*(pigment.y-.45);
        lightness=mix(under+.047*event+.47*pigment.x,lightness,veil);
        // Near the solar direction a much thinner fringe scatters
        // light forward. Dense columns keep their cool shaded cores.
        float aligned=max(0.,dot(normalize(world-cameraPosition),beam));
        float forward=exp(-13.*(1.-aligned));
        lightness+=.51*forward*exp(-.62*fog);
       #else
        // The last slivers of sunlight sift through the thinnest curls.
        // Blend reflected sky into the deeper shelf facing away from it.
        lightness=mix(.33+.18*scatter,lightness,.83+.14*silver);
       #endif
      #else
       lightness=clamp(mix(.964*exposure+.52*pigment.x,rounded,.418)+.022,.056,.992);
      #endif
     #endif
     ink=sRGBTransferOETF(vec4(dye(row,lightness),1.)).rgb;
     #ifdef SUNBREAK
      float diffuseLight=(1.-liquid)*(.088+.115*silver)*smoothstep(-.09,.81,beam.y);
      ink=mix(ink,vec3(1.,.961,.901),diffuseLight);
     #endif
     if(!isOrthographic){
      float range=length(world-cameraPosition);
      float depth=smoothstep(3100.,17100.,range);
      float elevation=normalize(world-cameraPosition).y;
      vec3 ambient=mix(vec3(.34,.51,.63),vec3(.19,.39,.54),smoothstep(.03,.26,elevation));
      #ifdef SUNBREAK
       ambient=mix(vec3(.79,.855,.937),vec3(.635,.745,.865),smoothstep(.024,.278,elevation));
       depth*=.69;
       ink=mix(ink,ambient,.88*(1.-smoothstep(.025,.219,elevation)));
       float angle=dot(normalize(world-cameraPosition),beam);
       float pearl=smoothstep(.043,.283,angle)*smoothstep(.289,.71,lightness);
       pearl*=smoothstep(.017,.617,beam.y);
       ink=mix(ink,vec3(1.06,1.012,.943),.746*pearl);
      #endif
      #ifdef OPEN_SKY
       // Turn the same optical-depth samples into cool rolling shade,
       // warm chalk at the crown and a thinner, blue reflected base.
       float lit=smoothstep(.14,.77,lightness);
       vec3 cotton=mix(vec3(.202,.367,.55),horizon,smoothstep(.01,.415,lightness));
       cotton=mix(cotton,vec3(1.,.948,.804),smoothstep(.275,.629,lightness));
       cotton=mix(cotton,vec3(1.,1.,.981),smoothstep(.635,.937,lightness));
       ink=mix(ink,cotton,.85);
       ambient=mix(horizon,vec3(.344,.642,.786),smoothstep(.008,.249,elevation));
       depth*=.826-.57*lit;
      #endif
      // At low elevations the long path through haze reduces contrast.
      float haze=.48*smoothstep(11600.,23000.,range)*(1.-smoothstep(.035,.16,elevation));
      ink=mix(ink,ambient,min(.88,depth*(.53-.33*lightness)+haze));
     }
     #ifdef SNOW_LIGHT
      // Low winter sun. Forward scattering lights the thin banks first
      // and leaves dense, receding cloud in the colour of the horizon.
      float angle=length(normalize(world-cameraPosition)-beam);
      float halo=exp(-5.21*angle);
      float glow=smoothstep(.23,1.1,exp(-1.39*fog)+.722*halo+.168*facing+.358*pigment.x);
      float roll=.36*smoothstep(-.72,.48,facing)+.64*smoothstep(-.74,.52,n.y);
      lightness=.136+.21*lightness+.133*roll+.36*glow+.25*halo;
      ink=sRGBTransferOETF(vec4(dye(row,.056+.39*lightness+.159*pigment.x),1.)).rgb;
      float thin=(1.-smoothstep(.41,1.19,thickness))*exp(-.27*fog);
      float sunset=halo*(1.-smoothstep(.17,.46,beam.y));
      ink=mix(ink,vec3(1.,.774,.551),min(1.,glow*(.46+sunset*.38)+thin*sunset*.89));
      float deck=smoothstep(.003,.117,normalize(world-cameraPosition).y);
      ink=mix(vec3(.309,.348,.387),ink,.184+.816*deck);
      ink+=vec3(1.,.73,.48)*(.235*halo+.31*exp(-44.*angle))*deck;
      #ifdef THIN_VEIL
       // High veils pick up the winter sky. Keep full brush widths
       // within each group so gaps open between clouds, not every dab.
       float tint=smoothstep(.18,.91,.51*glow+.29*scatter+.14*facing+.18*n.y+.24*pigment.x);
       float y=normalize(world-cameraPosition).y;
       vec3 blue=mix(vec3(.776,.771,.738),vec3(.489,.548,.556),smoothstep(-.113,.502,y));
       vec3 pearl=mix(vec3(1.,.958,.857),vec3(1.,.802,.591),.62*sky.y+.38*sunset);
       ink=mix(blue,pearl,(.051+.31*tint)*(.42+.58*wet));
       lightness=.68+.121*tint;
       contraction=mix(contraction,1.02,smoothstep(.02,.3,wet));
      #endif
     #endif
     ink=mix(white,wash(ink,lightness,0.),shadeStrength);
     #ifdef SNOW_LIGHT
      vec3 slate=mix(vec3(.395,.461,.536),vec3(.763,.804,.821),smoothstep(.09,.94,lightness));
      #ifdef THIN_VEIL
       slate=mix(vec3(.517,.586,.656),slate,.36);
      #endif
      ink=mix(ink,slate*(.36+.64*sky.x),squall*.96);
     #endif
    }
    float a=shape.z;
    vec2 scale=vec2(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz));
    vec2 span=shape.xy;
    #ifdef BROAD_STROKES
     // Let the surface turn the brush, and shorten it continuously where
     // the cloud turns away. Never switch stamp identity during an orbit.
     vec3 plane=normalize(normalMatrix*brushNormal);
     #ifdef SUNBREAK
      // Billboards turn around the sight line so a wide lens preserves
      // their overlap even at the extreme left and right of the frame.
      vec3 sight=isOrthographic?vec3(0.,0.,1.):normalize(vec3(-p.xy,max(.01,-p.z)));
      vec3 bisector=normalize(sight+vec3(0.,0.,1.));
      plane=vec3(plane.xy-2.*dot(plane,bisector)*bisector.xy,dot(plane,sight));
     #endif
     float inner=smoothstep(.086,.64,abs(plane.z));
     #ifdef SUNBREAK
      a=a*(.67+.33*inner)-.53*plane.x*plane.y-.25*plane.x;
     #else
      a=a*(.21+.79*inner)-.43*plane.x*plane.y-.17*plane.x;
     #endif
     // Test both ends against the volume just behind the painted surface.
     // A normal alone misses head-on dabs projecting past a narrow tip.
     mat3 back=transpose(normalMatrix);
     vec3 tipAxis=vec3(vec2(cos(a),sin(a))*scale,0.);
     #ifdef SUNBREAK
      vec3 eye=normalize(back*sight);
      tipAxis-=bisector*2.*dot(tipAxis,bisector);
     #else
      vec3 eye=normalize(back[2]);
     #endif
     vec3 stroke=back*tipAxis;
     vec3 center=(anchor-origin-.31*plane.z*eye)*invSize;
     vec3 extent=stroke*(.49*span.x)*invSize;
     // A drying pocket can become the new silhouette inside the bank.
     // Test each end against the local water content as well as density.
     vec3 tip=center+extent*(2.*corner.x-1.);
     vec2 mass=textureLod(volume,tip,0.).rg;
     float gradient;
     float lift=updraft((tip/invSize+origin).xz,gradient);
     float support=smoothstep(.025,.58,mass.r)*smoothstep(.23,.97,water(mass.g,lift));
     float full=inner*smoothstep(.22,.89,wet);
     // Finish each pocket with short, rounded dabs.
     float tipRoll=1.-smoothstep(.18,.9,wet);
     #ifdef SUNBREAK
      span.x=mix(.268+.084*tipRoll,span.x,full*support);
      span.y=mix(.243+.048*tipRoll,span.y,full);
      #if defined(ASSET_THUMBNAIL) || defined(LOW_SCUD)
       // A coarser field represents several neighbouring cloud marks.
       // Keep the opaque centre at least one cell wide after foreshortening.
       float cell=1./(float(textureSize(volume,0).x)*invSize.x);
       span=max(span,vec2(3.47,3.16)*cell);
      #endif
     #else
      span.x=mix(.198+.084*tipRoll,span.x,full*support);
      span.y=mix(.163+.048*tipRoll,span.y,full);
     #endif
    #endif
    vec2 daub=mat2(cos(a),sin(a),-sin(a),cos(a))*(position.xy*span);
    #ifdef BROAD_STROKES
     daub-=.32*plane.xy*dot(plane.xy,daub);
    #endif
    vec3 delta=vec3(daub*scale*mix(1.,.62,fringe)*contraction,0.);
    #ifdef SUNBREAK
     delta-=bisector*2.*dot(delta,bisector);
    #endif
    p.xyz+=delta;
    gl_Position=projectionMatrix*p;
   }`,
  fragmentShader:`
   ${coverageGLSL}
   uniform sampler2D brush;
   uniform float shadeStrength;
   varying vec3 ink;
   varying float opacity;
   varying vec2 coord;
   void main(){
    vec4 mark=texture2D(brush,coord);
    // As strokes get narrower than two pixels the coarsest mip averages
    // the bristles with their padding. Conserve coverage for those strokes.
    float small=smoothstep(.049,.16,max(length(dFdx(coord)),length(dFdy(coord))));
    float area=brushCoverage(min(1.,mark.a*(1.+.92*small))*opacity,.38);
    float relief=(mark.r-.5)*.132;
    #ifdef SNOW_LIGHT
     relief*=.36;
    #endif
    #ifdef BROAD_STROKES
     relief*=.62;
    #endif
    vec3 color=ink+relief*shadeStrength;
    gl_FragColor=vec4(sRGBTransferEOTF(vec4(color,1.)).rgb,area);
    #include <colorspace_fragment>
   }`
 })
 if(cloudStyle){
  material.uniforms.row.value=paletteRow(pearl)
  material.defines.SNOW_LIGHT=1
  material.uniforms.squall={value:0}
  if(cloudStyle===2)material.defines.THIN_VEIL=1
 }
 material.addEventListener('dispose',()=>{density.dispose();marks.dispose()})
 return new T.Mesh(geometry,material)
}
