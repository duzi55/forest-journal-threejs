// Brush marks are sampled in the piece's own UVs. No screen-space wash,
// stationary shadow, baked skylight or billboard is part of the model.
import * as T from 'three'
import {light,lightGLSL} from '../lighting/light.js'
import {branchShadowGLSL} from '../lighting/branch-shadow.js'
import {brushEdges,coverageGLSL} from './coverage.js'
export function roller(seed){
 let n=seed
 return (a=0,b=1)=>a+(b-a)*((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296)
}


export const CHALK=0,CLAY=1,OAK=2,ROCK=3,IRON=4,GLASS=5,GREEN=6,SOIL=7,FLAME=8,RIDGE=9,SLATE=10
let strokes
export function gouache(){
 if(!strokes){
  const size=1024,r=roller(29613)
  const c=document.createElement('canvas');c.width=c.height=size
  const g=c.getContext('2d')
  function stroke(x,y,w,h,a,value,temp,weight,teeth=1){
   const ding=r(-.1,.19),cut=r(-.25,.26)
   const color=(u,v)=>'rgb('+Math.round(u)+','+Math.round(v)+','+Math.floor(r(34,223))+')'
   const shape=[]
   const n=10
   for(let i=0;i<=n;i++){
    const t=i/n
    shape.push([w*(-.5+cut*t+r(-.14,.08)*teeth+Math.pow(t-.5,2)*.27),h*(t-.5)])
   }
   for(let i=n;i>=0;i--){
    const t=i/n
    shape.push([w*(.5+ding*t+r(-.12,.18)*teeth-Math.pow(t-.5,2)*.47),h*(t-.5)*r(.89,1.06)])
   }
   const bound=Math.max(w,h)
   const fill=color(value,temp)
   const details=Array.from({length:5},()=>[r(-.46,.48)*h,r(-.65,-.14)*w,r(.29,.75)*w,r(.5,1.9),color(value+r(-42,41),temp)])
   for(let i=x<bound?1:0;i>=(x>size-bound?-1:0);i--)for(let j=y<bound?1:0;j>=(y>size-bound?-1:0);j--){
    g.save();g.translate(x+size*i,y+size*j);g.rotate(a)
    g.globalAlpha=weight;g.fillStyle=fill;g.beginPath()
    for(const p of shape)g.lineTo(...p)
    g.fill()
    if(w>18){
     g.globalAlpha=weight*.51
     for(const [v,x0,x1,t,dye] of details){
      g.fillStyle=dye;g.beginPath();g.moveTo(x0,v);g.lineTo(x1*.7,v-t);g.lineTo(x1,v);g.lineTo(x0*.76,v+t*.6);g.fill()
     }
    }
    g.restore()
   }
  }
  g.fillStyle='rgb(128,128,128)';g.fillRect(0,0,size,size)
  for(const [n,w,h,opacity] of [[138,236,139,1],[244,173,89,.91],[516,87,37,.68],[790,56,14,.42],[748,24,6,.39]]){
   for(let i=0;i<n;i++){
    const a=(r()<.4?r(1.08,1.824):r(-.642,.328))
    const v=r(24,231),chroma=r(27,224)
    stroke(r(0,size),r(0,size),w*r(.33,1),h*r(.38,1.22),a,v,chroma,opacity*r(.56,1))
   }
  }
  for(let i=0;i<530;i++){
   const x=r(0,size),y=r(0,size),a=r(-1.2,.221)
   const u=r(0,240),v=r(0,245)
   for(let j=0;j<8;j++)stroke(x+r(-12,12),y+r(-9,9),r(2,27),r(.4,2.4),a+r(-.15,.11),u,v,r(.43,.87))
  }
  strokes=c
 }
 const t=new T.CanvasTexture(strokes)
 t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=2
 return t
}

export function housePaint(stamp,tex=gouache()){
 const brush=!!stamp
 return new T.ShaderMaterial({
  ...(brush?brushEdges:{}),defines:brush?{IMPASTO:1}:{},
  uniforms:{...light,paintAtlas:{value:tex},brush:{value:stamp||null},brushSamples:{value:0}},side:T.DoubleSide,
  vertexShader:`
   attribute vec4 paint;
   attribute float chalk;
   varying vec4 dye;
   varying vec3 p,n;
   varying vec2 coord;
   varying float contact;
   #ifdef IMPASTO
    attribute vec3 origin,U,V,axis;
    attribute vec2 anchorUV;
    attribute float tile;
    varying vec2 sampleUV;
   #endif
   void main(){
    #ifdef IMPASTO
     vec3 bristles=U*position.x+V*position.y;
     #ifdef WALKABLE_WALLS
      float range=distance((modelMatrix*vec4(origin,1.)).xyz,cameraPosition);
      bristles*=smoothstep(.72,10.5,range);
     #endif
     vec3 point=origin+bristles;
     p=(modelMatrix*vec4(point,1.)).xyz;
     coord=anchorUV+position.xy*.028;
     sampleUV=(uv+vec2(mod(tile,4.),floor(tile/4.)))*.25;
     n=normalize((vec4(normalMatrix*axis,0.)*viewMatrix).xyz);
    #else
     p=(modelMatrix*vec4(position,1.)).xyz;
     n=normalize((vec4(normalMatrix*normal,0.)*viewMatrix).xyz);
     coord=uv;
    #endif
    dye=paint;
    contact=chalk;
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
   }`,
  fragmentShader:`
   ${lightGLSL}
   uniform sampler2D paintAtlas;
   #ifdef SNOW_LIGHT
    uniform float squall;
    ${branchShadowGLSL}
   #endif
   #ifdef OPEN_SKY
    uniform vec3 horizon;
   #endif
   #ifdef IMPASTO
    uniform sampler2D brush;
    varying vec2 sampleUV;
    ${coverageGLSL}
   #endif
   varying vec4 dye;
   varying vec3 p,n;
   varying vec2 coord;
   varying float contact;

   void main(){
    float coverage=1.;
    #ifdef IMPASTO
     coverage=brushCoverage(texture2D(brush,sampleUV).a,.387);
    #endif
    vec3 axis=normalize(n)*(gl_FrontFacing?1.:-1.);
    vec3 pigment=dye.rgb;
    float mat=floor(dye.w*255.+.5);
    if(mat==9.)mat=1.;
    vec2 baseUV=coord;
    #ifdef SNOW_LIGHT
     // Broader cross strokes on timber, with grain only in the fine pass.
     if(mat==2.)baseUV*=vec2(.48,1.36);
    #endif
    vec3 mass=texture2D(paintAtlas,baseUV*.766).rgb-.5;
    vec3 dash=texture2D(paintAtlas,vec2(coord.y,-coord.x)*2.71+.237).rgb-.5;
    vec3 dry=texture2D(paintAtlas,coord*7.33+.512).rgb-.5;
    float v=mass.r*.74+.29*dash.r+.124*dry.r;
    float f=dot(axis,beam);
    float grain=mass.b*.66+dash.b*.21;
    float temp=mass.g+.36*dash.g;
    float k=.72;
    if(mat==0.)k=.662;
    if(mat==1.)k=.98;
    if(mat==10.)k=.86;
    if(mat==6.)k=1.16;
    if(mat==7.)k=.61;
    float bristle=mass.r+.32*dash.r+.117*dry.b;
    vec3 warm=vec3(.133,.043,-.123);
    if(mat==1.)warm=vec3(.195,.071,-.081);
    if(mat==6.)warm=vec3(.141,.083,-.034);
    pigment=clamp(pigment*(1.+k*.51*v)+(temp*warm+.071*v)*k,.01,1.);
    // Separate skylight and bounce from direct sunlight. The transition
    // between paint masses has an irregular, world-locked brush edge.
    float reach=clamp(beam.y*1.07,0.,1.);
    float lean=clamp(.5+.5*axis.y,0.,1.);
    float open=clamp(contact+v*.06,.257,1.);
    #ifdef SNOW_LIGHT
     float mask=branchShadow(p+axis*.039+beam*.001,axis);
    #else
     float mask=shadowAt(p+axis*.039+beam*.001);
    #endif
    float beamTone=f+.097*bristle+.142*v;
    float band=.358*smoothstep(-.05,.068,beamTone)+.35*smoothstep(.218,.366,beamTone)+.292*smoothstep(.483,.656,beamTone);
    float exposed=band*(1.-.94*smoothstep(.04,.88,mask+grain*.158));
    vec3 zenith=(pigment*vec3(.464,.555,.708)+vec3(.032,.061,.106))*(.54+.74*lean);
    vec3 honey=(pigment*vec3(.263,.187,.095)+vec3(.061,.039,.021))*(.61+.4*reach)*(1.-.81*lean);
    vec3 shaded=(zenith+honey)*(.892+.111*max(f,0.));
    vec3 lit=pigment*vec3(1.093,1.019,.907)+vec3(.067,.048,.027);
    if(mat==1.){
     shaded*=vec3(.842,.709,.791);
     lit=lit*vec3(.894,.826,.881)+vec3(.009,.008,.015);
     exposed*=.638+.34*smoothstep(.52,.949,beamTone);
    }
    if(mat==10.){
     shaded=shaded*vec3(.881,.852,.991)+vec3(.009,.003,.009);
     lit=lit*vec3(1.074,.912,.946)+vec3(.042,.009,.008);
     exposed*=.49+.45*smoothstep(.37,.97,beamTone);
    }
    if(mat==2.){shaded*=vec3(.964,.904,.961);}
    if(mat==6.)shaded*=vec3(.697,.791,.741);
    if(mat==7.)shaded*=vec3(.83,.89,.934);
    if(mat==5.)lit=mix(lit,vec3(.638,.736,.783),smoothstep(.355,.98,grain*1.82+f*.6)*.65);
    #ifdef OPEN_SKY
     // Put sky on planes open to the air and reflected straw on upright
     // faces. Leave a narrow contact dark at eaves, sills and joints.
     vec3 bounce=mix(vec3(1.,.721,.377),horizon,smoothstep(.04,.89,lean));
     float fleck=mass.g+.36*dash.b;
     float soft=smoothstep(.05,.86,open);
     shaded+=bounce*(.012+.207*pigment)*soft;
     if(mat==0.||mat==3.){
      float stone=smoothstep(-.23,.27,bristle+.32*fleck);
      vec3 mortar=mix(vec3(.35,.519,.671),vec3(.918,.847,.683),.19+.59*stone);
      shaded=mix(shaded,mortar,.245);
      shaded+=vec3(.108,.086,.044)*(.46+.54*stone)*(1.-mask)*soft;
      shaded*=1.-vec3(.184,.113,.038)*mask;
      lit=mix(lit,vec3(1.,.918,.714),.297);
     }
     if(mat==1.){
      // Fired clay and wine instead of neutral grey in the shade.
      shaded=mix(shaded,vec3(.44,.163,.213)+.24*pigment,.41);
      lit=lit*vec3(1.134,1.094,.971)+vec3(.04,.031,.025);
      exposed=mix(exposed,band*(1.-mask),.44);
     }
     open=mix(open,sqrt(open),.26);
    #endif
    #ifdef SNOW_LIGHT
     if(mat==0.){
      // The snow cap catches diffuse light on its upper slope at a
      // shallower angle than the timber. It still receives cast shadows.
      vec3 sweep=texture2D(paintAtlas,coord*vec2(.64,1.49)).rgb-.5;
      float load=.68*sweep.b+.32*mass.g;
      float pack=.147*load+.067*dash.g;
      // Keep each face of the lip legible in shade. The snow takes
      // broad cool paint, with a few lighter broken edges at the turn.
      float snowInk=smoothstep(.086,.126,load)-.68*smoothstep(.123,.183,-load);
      #ifdef IMPASTO
       snowInk*=.5;
      #endif
      float sun=smoothstep(-.013,.17,f+.036*bristle+.021*v+.069*sweep.r);
      pigment=mix(dye.rgb,pigment,.46)*(1.+pack);
      exposed=sun*(1.-smoothstep(.062,.985,mask));
      lit=pigment*mix(vec3(1.14,.882,.63),vec3(1.,1.,.94),reach);
      shaded=pigment*vec3(.62,.681,.773)*(.82+.196*lean);
      shaded+=vec3(.061,.068,.072)*snowInk;
      lit+=vec3(.021,.032,.046)*snowInk;
     }else if(mat==2.){
      exposed=band*(1.-.95*smoothstep(.036,.943,mask));
      // Worn grain along the boards. Sparse pale fibres interrupt the
      // dark oak in longer patches, grading into broader strokes at range.
      vec3 streak=texture2D(paintAtlas,coord*vec2(1.94,1.61)).rgb-.5;
      vec3 split=texture2D(paintAtlas,coord*vec2(6.17,3.51)).rgb-.5;
      float groove=streak.g+.18*split.g+.44*mass.r;
      float weather=smoothstep(.121,.186,groove)+.29*smoothstep(.158,.23,split.r+.52*mass.r);
      vec3 fibre=vec3(.039,.036,.033)*weather+.038*groove;
      shaded=shaded*vec3(.932,1.015,.821)+fibre+vec3(.026,.029,.034)*(1.-lean);
      lit=lit*vec3(1.26,1.071,.845)+1.21*fibre;
     }
     exposed*=1.-.86*squall;
    #endif
    vec3 color=mix(shaded,lit,exposed);
    color*=open*(1.+.057*dry.g);
    #ifdef OPEN_SKY
     color=mix(color,horizon,.113*smoothstep(22.,164.,distance(p,cameraPosition)));
    #endif
    // Reuse the shared time palette after resolving direct + diffuse light.
    vec3 result=wash(color,exposed,mat==6.?1.:0.);
    if(mat==5.)result=mix(result,pigment*vec3(1.47,.81,.308)+vec3(.42,.225,.071),1.-sky.x);
    if(mat==8.)result=mix(result,vec3(.999,.736,.266),.61+.36*(1.-sky.x));
    #ifdef SNOW_LIGHT
     result=mix(result,vec3(.70,.76,.81)*(.23+.77*sky.x),1.-exp(-.014*distance(p,cameraPosition)*squall));
    #endif
    vec3 linear=sRGBTransferEOTF(vec4(clamp(result,0.,1.),1.)).rgb;
    if(lampCount>0)linear+=nearby(p,axis)*(.17+linear)*(.91-.75*sky.x);
    gl_FragColor=vec4(linear,coverage);
    #include <colorspace_fragment>
   }`
 })
}
