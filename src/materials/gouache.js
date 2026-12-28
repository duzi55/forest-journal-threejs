import * as T from 'three'
const {sin,cos}=Math

// Broken edges, with a second channel carrying the pressure at a stroke.
// A single stroke can cross a patch of shorter ones without erasing it.
export function pigmentAtlas(seed,mineral=false){
 const n=768,canvas=document.createElement('canvas')
 canvas.width=canvas.height=n
 const ctx=canvas.getContext('2d')
 ctx.fillStyle='#808080';ctx.fillRect(0,0,n,n)
 const r=(a=0,b=1)=>a+(b-a)*((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 function knife(x,y,w,h,a,value,power){
  const shape=new Path2D(),tone=Math.round(value)
  const bend=r(-.125,.17),load=Math.round(r(17,235)),heel=r(.08,.22)
  for(const side of [1,-1]){
   for(let i=0;i<=8;i++){
    const u=(i/4-1)*side,t=1-u*u*u*u
    shape.lineTo(u*w*.5+r(-.05,.05)*w,(side*(heel+.29*t+r(-.086,.086))+bend*t)*h)
   }
  }
  shape.closePath()
  ctx.fillStyle='rgb('+tone+','+load+','+tone+')'
  ctx.globalAlpha=power
  for(const X of [x,x<n/2?x+n:x-n])for(const Y of [y,y<n/2?y+n:y-n]){
   if(X< -w||X>n+w||Y< -w||Y>n+w)continue
   ctx.setTransform(cos(a),sin(a),-sin(a),cos(a),X,Y)
   ctx.fill(shape)
  }
 }
 for(let i=0;i<315;i++){
  const x=r(0,n),y=r(0,n),turn=mineral?r(0,Math.PI):.41*sin(y*.016)+.23*cos(x*.024)+r(-.44,.32)
  const w=r(32,174),h=(mineral?r(.52,1.24):r(.21,.49))*w,tone=r(35,217)
  knife(x,y,w,h,turn,tone,r(.39,.89))
  for(let j=0;j<5;j++){
   const dx=r(-.42,.54)*w,dy=r(-.57,.56)*h
   knife(x+dx*cos(turn)-dy*sin(turn),y+dx*sin(turn)+dy*cos(turn),w*r(.24,.66),h*(mineral?r(.22,.61):r(.08,.33)),
    turn+(mineral?r(-.76,.71):r(-.14,.14)),tone+r(-24,23),r(.27,.69))
  }
 }
 // Isolated scuffs only. A constant field of high-frequency strokes
 // looks like fur in a grazing view, especially along a change of slope.
 for(let i=0;i<161;i++){
  const x=r(0,n),y=r(0,n),a=mineral?r(0,Math.PI):r(-.85,.31),w=r(10,45),tone=r(23,237)
  for(let j=0;j<5;j++)knife(x+r(-.32,.27)*w,y+r(-.22,.19)*w,w*r(.28,1),w*(mineral?r(.14,.32):r(.028,.16)),a+r(-.2,.18),tone,r(.34,.76))
 }
 const brush=new T.CanvasTexture(canvas)
 brush.wrapS=brush.wrapT=T.RepeatWrapping
 brush.anisotropy=4
 brush.generateMipmaps=true
 brush.minFilter=T.LinearMipmapLinearFilter
 return brush
}

// Each projected image is read in a stationary coordinate system. Blending
// the coordinates themselves makes the derivative explode at a bevel.
export const rockGLSL=`
 vec2 rockMark(sampler2D paper,vec3 p,vec3 weight,vec2 scale){
  vec2 a=texture2D(paper,vec2(p.z-.36*p.y,p.y+.17*p.z)*scale).rg;
  vec2 b=texture2D(paper,vec2(p.x+.23*p.z,p.z-.23*p.x)*scale).rg;
  vec2 c=texture2D(paper,vec2(p.x+.32*p.y,p.y-.28*p.x)*scale).rg;
  return a*weight.x+b*weight.y+c*weight.z;
 }
 vec3 rockWeight(vec3 axis){
  vec3 w=axis*axis;
  w*=w;
  return w/max(.0001,dot(w,vec3(1.)));
 }
 float paintStep(float edge,float spread,float value){
  float halfWidth=max(spread,.57*fwidth(value));
  return smoothstep(edge-halfWidth,edge+halfWidth,value);
 }
`
// A common edge keeps the field and the first ring of upland continuous.
// The vertical marks change direction with each face, not with the camera.
export const daleGLSL=`
 ${rockGLSL}
 float brokenPlane(float v){
  float g=v*4.15;
  return (floor(g)+smoothstep(.32,.65,fract(g)))/4.15;
 }
 vec3 slopeInk(sampler2D paper,vec3 pos,vec3 n,vec3 field,float moving,
               out float bank,out float chip){
  vec2 p=pos.xz;
  vec3 weight=rockWeight(n);
  float upright=smoothstep(.018,.23,1.-n.y);
  vec2 q=mat2(.951,.309,-.309,.951)*p;
  vec2 parcel=texture2D(paper,p*vec2(.014,.021)).rg-.5;
  vec2 pass=texture2D(paper,q*vec2(.048,.051)+.018*parcel).rg-.5;
  vec2 facet=rockMark(paper,pos,weight,vec2(.174,.14))-.5;
  vec2 seam=rockMark(paper,pos.zxy,weight.zxy,vec2(.29,.24))-.5;
  float grit=texture2D(paper,q*vec2(.62,.73)+.022*parcel.y).r-.5;
  float grain=mix(grit,seam.r,upright);
  chip=facet.x;
  bank=field.y+.34*pass.y+.27*chip+.089*grain;
  float shore=1.-smoothstep(.095,.28,bank);
  // Broad sweeps of the brush cross the hillside. The higher frequency
  // broken paint on stone keeps its own projection and orientation.
  vec2 sweep=vec2(.89*p.x+.26*p.y,p.y+.114*p.x);
  vec2 lay=texture2D(paper,sweep*vec2(.046,.14)+.019*parcel.yx).rg-.5;
  vec2 rag=texture2D(paper,sweep*vec2(.18,.49)+.02*pass.xy).rg-.5;
  float lift=.173*parcel.r+.087*pass.r+.075*chip+.022*grain+.18*lay.r+.062*rag.g;
  float moss=field.x+lift+.018*moving;
  float fresh=mix(moss,brokenPlane(moss+.016*chip),.336);
  vec3 grass=meadowInk(fresh);
  float straw=paintStep(.221,.046,.64*lay.y+.52*rag.r+.39*pass.g);
  grass+=vec3(.038,.048,.026)*straw;
  float rake=pass.g+.43*chip+.29*grain;
  vec3 sand=mix(vec3(.236,.294,.192),vec3(.696,.611,.372),smoothstep(-.218,.28,rake));
  // A slope and the raised lips of the painted stone decide what breaks
  // through the turf. Land and grass use the same coverage field.
  float edge=1.-n.y+.127*facet.y+.095*seam.y+.035*grain;
  float rock=paintStep(.201,.039,edge+.093*(.51-field.z));
  float coast=1.-paintStep(-.02,.079,bank);
  float soil=1.-smoothstep(.18,.57,field.z+.39*rake+.34*parcel.g);
  vec3 pigment=mix(grass,sand,max(.61*shore,.53*soil));
  float dry=paintStep(.187,.066,chip+.31*rake)*paintStep(.106,.11,pass.x+.44*parcel.y);
  pigment+=vec3(.092,.108,.061)*dry+.033*grain+.045*chip;
  float tint=.8*chip+.58*seam.x+.33*facet.y+.29*grain;
  vec3 slate=mix(vec3(.211,.239,.237),vec3(.402,.413,.387),smoothstep(-.24,.31,tint));
  slate+=vec3(.064,.061,.056)*paintStep(.194,.04,tint+seam.g*.27);
  vec3 surface=mix(pigment,slate,max(rock,coast*.93));
  #ifdef ROOT_BED
   // Negative cover marks freshly exposed loam. Reuse the same grit
   // and broken brush edges as the turf surrounding the bank.
   float dirt=chip+.46*grit+.23*rag.g;
   float turned=paintStep(.25,.134,-field.z+.73*dirt-.03)*smoothstep(0.,.28,-field.z);
   vec3 earth=mix(vec3(.147,.138,.119),vec3(.373,.309,.22),smoothstep(-.29,.3,dirt));
   surface=mix(surface,earth,turned);
  #endif
  return surface;
 }
`
