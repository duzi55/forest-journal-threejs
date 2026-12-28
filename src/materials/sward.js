import * as T from 'three'
import {texture,air} from './batches.js'
import {coverageGLSL,brushEdges} from './coverage.js'
import {light,shadowGLSL,washGLSL} from '../lighting/light.js'
import {breeze,clock,gust,wind} from '../environment/wind.js'
import {valleyLight} from './valley.js'

// Sixteen small paintings. Red describes the local pigment, green picks
// out a few broken tips. The transparent gaps separate the high groups.
// No direction of light or shadow is stored in this atlas.
function tufts(seed){
 const rnd=(a,b)=>a+(b-a)*((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 const atlas=texture(1024,(ctx,size)=>{
  const n=size/4
  for(let tile=0;tile<16;tile++){
   ctx.save()
   ctx.translate(tile%4*n,Math.floor(tile/4)*n)
   ctx.scale(n,n)
   ctx.beginPath();ctx.rect(.032,.035,.936,.931);ctx.clip()
   const drift=rnd(-.093,.111),peak=rnd(.31,.66)
   function stroke(points,value,glint=0){
    ctx.fillStyle='rgb('+Math.round(value*255)+','+Math.round(glint*255)+',0)'
    ctx.beginPath()
    for(let i=0;i<points.length;i+=2)ctx.lineTo(points[i],points[i+1])
    ctx.closePath()
    ctx.fill()
   }
   // A loaded brush leaves a mass of shared colour. Break its upper
   // edge in a few places, letting the ground show between taller groups.
   function mass(x,y,w,h,k,tint){
    const a=x+k,b=y-h
    stroke([x-w,y, a-w*.91,b+.24*h,a-.57*w,b+.29*h,
     a-w*.49,b+.042*h,a-w*.18,b+.133*h,a+w*.19,b,
     a+w*.31,b+.122*h,a+w*.76,b+.087*h,a+w*.71,b+.31*h,
     a+w,b+.26*h,x+w,y],tint)
   }
   // The two edges of a stroke break at different heights. A flat,
   // dry tip or a single bowed stem escapes the shared silhouette.
   function rake(x,y,w,h,dx,tint,shine=0,flat=.06){
    const a=x+dx,b=y-h,k=rnd(.38,.647),elbow=w*rnd(-.56,.36)-dx*.157
    const mid=x+k*dx+elbow
    const cap=flat*w
    stroke([x-w,y, mid-w,y-k*h, a-(.36+flat)*w,b+.17*h,a-cap,b+.024*h,
     a-.28*cap,b+.062*h,a+.08*w,b,a+.26*cap,b+.053*h,
     a+cap,b+.041*h,a+(.46+flat)*w,b+h*rnd(.108,.27),
     mid+w*.83,y-k*h*.83,x+w*.68,y],tint,shine)
   }
   function flick(x,y,h,w,dx,tint,shine){
    const k=rnd(.092,.198)*h,ledge=rnd(.44,.66)
    const a=x+dx,mid=x+dx*ledge-k
    stroke([x-w,y,mid-.53*w,y-h*ledge,a-.406*dx-k*.65,y-h*.817,
     a,y-h,a-.34*dx-.49*k+.72*w,y-h*.776,mid+.94*w,y-h*ledge,
     x+w,y],tint,shine)
   }
   const low=tile%5===0,large=tile%4===2
   mass(.47,1.05,.53,low?.475:.386,drift,.38)
   const groups=low?3:large?2:4
   for(let i=0;i<groups;i++){
    const x=(i+rnd(.32,.66))/groups,d=x-peak
    const h=rnd(.364,.524)-.24*d*d
    const bend=drift+.14*d,paint=rnd(.34,.59)
    mass(x,1.06,rnd(.123,.275),h,bend,paint)
    if(low)continue
    const count=large?3:2
    for(let j=0;j<count;j++){
     const u=x+rnd(-.087,.072)
     rake(u,.933,rnd(.023,.055),h*rnd(.89,1.34),bend+rnd(-.055,.071),
      paint+rnd(-.049,.087),0,rnd(.06,.33))
    }
   }
   // Empty, short and tall sprays are mixed within each drift. Most
   // leaves have the local wash. Only a few carry a straw-coloured edge.
   const tall=[0,5,2,7,8,0,4,2,6,3,0,5,8,2,5,0][tile]
   const sweep=drift+rnd(-.058,.163)
   for(let i=0;i<tall;i++){
    const spread=(i-(tall-1)*.5)*.052
    const x=peak+spread+rnd(-.065,.076)
    const lean=sweep+rnd(-.09,.096)+spread*.51
    const h=.666+.15*(i%2)+rnd(-.117,.092)-Math.abs(spread)*.58
    flick(x,.94,h,rnd(.011,.022),lean+.123,rnd(.53,.86),rnd(.09,.79))
    if(i===1||i===3)flick(x+.046,.91,h*.819,rnd(.008,.017),lean+.246,.78,.61)
   }
   for(let j=0;j<3;j++){
    const x=rnd(.15,.83)
    mass(x,1.08,rnd(.071,.171),rnd(.22,.396),drift+.052,rnd(.31,.55))
   }
   // Encoded touches of lighter and darker grass break the gradient
   // inside a clump in the compressed strip above a bank.
   for(let j=0;j<7;j++){
    const u=rnd(.16,.826),h=rnd(.212,.423),bend=drift+rnd(-.138,.149)
    const dye=rnd(.19,.696)
    rake(u,.95,rnd(.038,.081),h,bend,dye,0,rnd(.077,.43))
    if(j%3===1)flick(u-.019,.917,h*1.23,.015,bend+.127,dye+.119,.16)
   }
   ctx.restore()
  }
 })
 atlas.anisotropy=4
 atlas.minFilter=T.LinearMipmapLinearFilter
 return atlas
}

export function swathPaint(seed,preview,{angleScale,meadowRange}){
 return new T.ShaderMaterial({
  ...brushEdges,side:T.DoubleSide,defines:preview?{}:{FADE_FINE_SHADOWS:1},
  uniforms:{...light,air,windPower:wind,seconds:clock,gustPoint:gust,brushSamples:{value:0},
   ink:{value:tufts(seed)},angleScale,meadowRange,preview:{value:preview}},
  vertexShader:`
   ${breeze}
   ${shadowGLSL}
   uniform vec3 beam,sky;
   ${washGLSL}
   ${valleyLight}
   attribute vec4 root,foot,swath;
   attribute float knot;
   uniform bool preview;
   #ifdef INSPECT_TURF
    uniform bool rawTurf;
   #endif
   uniform float angleScale;
   varying vec3 colorAt;
   varying vec2 stroke;
   varying vec4 grade;
   void main(){
    float t=position.y,side=position.x;
    float layer=position.z;
    // Fold each pair of inside columns/rows onto the next coarser net.
    // Wind, light, pigment and UVs are evaluated after the fold, so the
    // two nets agree exactly at each handoff, even during a gust.
    if(abs(side)<.99)side=mix(side,abs(side)<.01?-1.:0.,knot);
    if(t>.01&&t<.99)t=mix(t,abs(t-.545)<.01?0.:.545,knot);
    mat2 rot=mat2(foot.x,foot.y,-foot.y,foot.x);
    vec2 plan=mix(vec2(side,.073-.236*side*side),vec2(.51*side-.11,.57*side-.16),layer);
    vec2 local=rot*plan;
    vec3 anchor=(modelMatrix*vec4(root.xyz,1.)).xyz;
    float range=length(anchor-cameraPosition);
    // Keep the width of each brush mass as the camera pulls back.
    // Narrowing alone turns a tuft into a forest of separated pinpoints.
    float scale=angleScale;
    // A tall tuft occupies the same angle as a nearer, shorter one.
    float d=range*scale*(1.-.15*smoothstep(.37,.69,root.w));
    float detail=preview?1.:1.-tuftFade(d);
    float start=mix(meadowRange.z,meadowRange.w,.22222*swath.w);
    float reach=preview?1.:1.-smoothstep(start,meadowRange.w,d);
    // The heel starts inside the sod and opens progressively. Aerial
    // views see a fan of brush tips rather than two crossed rectangles.
    local*=(.522+.577*t-.074*t*t);
    float bend=t*(.531+.469*t);
    // Lower envelope stays broad. A few taller brush tips cross
    // the outline, with their height lost before the far handoff.
    float h=root.w*(1.-.39*layer)*(.615+(.347+.246*swath.w)*detail);
    float gust=windPower*(currentAt(anchor)+.72*puff(anchor));
    float fan=.48*sin(swath.y*2.18+2.87*side)-.29*layer;
    vec2 drift=h*bend*vec2(swath.x+fan*.52+.381*gust,.22*swath.x+.21*gust+side*.23);
    vec2 dx=local+drift;
    float lift=h*(t-.152*max(0.,gust)*bend-.087*side*side+t*.081*sin(swath.y*1.38));
    float y=dot(local+.81*drift,foot.zw)+lift-h*.197;
    y-=(1.-reach)*(.13+h);
    vec3 p=root.xyz+vec3(dx.x,y,dx.y);
    vec3 world=(modelMatrix*vec4(p,1.)).xyz;
    // A shared normal belongs to the clump. Wind only tips the top.
    vec3 axis=normalize(vec3(-foot.z-.13*swath.x,1.,-foot.w+.06*side));
    axis=normalize((vec4(normalMatrix*axis,0.)*viewMatrix).xyz);
    float face=dot(beam,axis);
    // Tilt the depth taps to the soil at this root, independently of
    // the wind-driven bend and the normals painted across the tuft.
    vec3 soil=normalize(vec3(-foot.z,1.,-foot.w));
    soil=normalize((vec4(normalMatrix*soil,0.)*viewMatrix).xyz);
    float shade=shadowAt(anchor+vec3(.0,h*.61,.0),1.-detail,receiverSlope(soil));
    float tone=swath.z+.021*gust+.022*side;
    float overhead=smoothstep(.48,.93,abs(dot(axis,normalize(cameraPosition-anchor))));
    // The top is thinner, with the same green pigment as its roots.
    // A warm fringe appears only where the sun comes through.
    float ripe=smoothstep(.41,.77,root.w);
    vec3 base=meadowInk(tone-.066+.037*ripe);
    vec3 dry=meadowInk(tone+.082+.054*ripe);
    float crest=smoothstep(.384,.83,t);
    vec3 body=mix(base*vec3(.44,.493,.547),dry,crest);
    body=mix(body,base*(.974+.096*t),overhead*.86);
    float open=preview?1.:opening(mix(anchor,world,.68));
    body=mix(meadowInk(swath.z+.016*gust),body,.15+.85*detail);
    colorAt=meadowLight(body,face,open,shade);
    float passed=clamp(.43+.62*face,0.,1.)*open*(1.-shade)*sky.x;
    colorAt+=vec3(.081,.068,.031)*passed*crest*(.35+.65*ripe)*detail;
    if(!preview)colorAt=valleyAir(colorAt,world);
    float id=mod(swath.y+7.*layer,16.);
    stroke=(vec2(mod(id,4.),floor(id/4.))+vec2(.5+.457*side,.048+.903*t))*.25;
    grade=vec4(t,.224*sky.x+.536*passed,swath.w*passed,detail);
    #ifdef INSPECT_TURF
     // Only the independent study compiles this diagnostic.
     if(rawTurf){
      colorAt=body;
      grade.yz=vec2(.63,0.);
     }
    #endif
    gl_Position=reach>0.?projectionMatrix*viewMatrix*vec4(world,1.):vec4(0.,0.,-2.,1.);
   }`,
  fragmentShader:`
   ${coverageGLSL}
   uniform sampler2D ink;
   varying vec3 colorAt;
   varying vec2 stroke;
   varying vec4 grade;
   void main(){
    vec4 dab=texture2D(ink,stroke,.82*(1.-grade.w));
    float edge=abs(fract(stroke.x*4.)-.5);
    float mask=dab.a*(1.-smoothstep(.291,.452,edge))*smoothstep(.041,.284,grade.x+.058*dab.r);
    float opacity=brushCoverage(mask,.419);
    vec2 load=clamp(dab.rg/max(.18,dab.a),0.,1.);
    float mark=(load.x-.47)*.32;
    float dry=load.g*smoothstep(.38,.8,grade.x)*.177*grade.z;
    vec3 c=colorAt+grade.y*vec3(1.,.97,.724)*(mark+dry)*grade.w;
    gl_FragColor=vec4(c,opacity);
   }`
 })
}
