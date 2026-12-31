import {InstancedBufferAttribute,Vector3} from 'three'
import * as T from 'three'
import {paletteRow} from '../lighting/light.js'
import {palette} from '../materials/batches.js'
import {spring,summer,bronze,petal,evergreenTree,oldOakLeaf} from '../../library/growth/phenology.js'

const fern=palette('193430 264837 37613a 527e3e 789949 9eb75b c2d577 e2eaa6')
const lime=palette('203b33 34563a 527e40 79a245 a9c359 c6d574 dde594 f7efbc')
const cool=palette('112d30 1f443c 275c43 38754a 548d53 80ac61 a7c964 c5e79e')
// Relative timing for this temperate mixed planting. Silver-yellow birch
// thins early, ginkgo has a brief release, dry oak foliage lingers.
const waves={birch:[.10,.40],cherry:[.14,.36],maple:[.17,.43],ginkgo:[.36,.20],larch:[.31,.37],oak:[.39,.32]}
const number={spring:0,summer:1,autumn:2,winter:3}
const frac=v=>v-Math.floor(v)
export const rank=i=>frac(Math.sin(i*19.743+3.111)*43573.711)
const coverGLSL=`
 uniform vec3 woodlandYear;
 attribute vec4 flush;
 // xy are pigment rows. z holds the local bud sequence. w is either
 // the release time, a negative value for evergreens or >1 for marcescence.
 vec2 spraySize(float season){
  if(flush.w<0.)return season==0.?vec2(.97,.94):season==3.?vec2(.98,.93):vec2(1.);
  if(season==3.)return flush.w>1.?vec2(.63,.48):vec2(0.);
  if(season==0.)return vec2(.51,.35)+vec2(.45,.57)*flush.z;
  return vec2(1.);
 }
 vec2 spread(){
  float a=woodlandYear.x,b=woodlandYear.y,t=woodlandYear.z;
  vec2 src=spraySize(a),dst=spraySize(b);
  if(a==b)return dst;
  if(b==3.&&flush.w>=0.&&flush.w<1.){
   float shed=smoothstep(flush.w-.065,flush.w+.027,t);
   return src*(1.-vec2(shed,sqrt(shed)));
  }
  if(a==3.&&flush.w>=0.){
   float bud=.065+.36*(1.-flush.z);
   vec2 opening=vec2(smoothstep(bud,bud+.39,t),smoothstep(bud+.08,bud+.56,t));
   return src*(1.-smoothstep(0.,.12,t))+opening*dst;
  }
  return mix(src,dst,smoothstep(.22*flush.z,.67+.3*flush.z,t));
 }
`
function dyeCycle(){
 return `
 vec3 leafSeason(float season,float level){
  vec3 normalPaint=dye(ink.x,level);
  if(flush.w<0.){
   if(season==0.)return mix(normalPaint,dye(flush.x,level),.13+.26*flush.z);
   if(season==3.)return normalPaint*vec3(.77,.90,1.04);
   return normalPaint;
  }
  if(season==0.)return dye(flush.x,level);
  if(season==1.)return dye(flush.y,level);
  if(season==3.)return dye(${paletteRow(bronze)}.,level);
  return normalPaint;
 }
 vec3 seasonDye(float level){
  float a=woodlandYear.x,b=woodlandYear.y,t=woodlandYear.z;
  if(a==b)return leafSeason(a,level);
  float f=smoothstep(.36*flush.z,.61+.37*flush.z,t);
  if(b==3.&&flush.w>=0.){
   float drop=min(1.,flush.w);
   if(a!=2.)return mix(mix(leafSeason(a,level),leafSeason(2.,level),smoothstep(0.,drop*.8,t)),
      leafSeason(3.,level),smoothstep(.74*drop,drop,t)*(flush.w>1.?1.:.09+.26*flush.z));
   f=smoothstep(.52*drop,drop,t)*(.09+.26*flush.z);
   if(flush.w>1.)f=smoothstep(.35,1.,t);
  }
  if(a==3.&&flush.w>=0.)f=smoothstep(0.,.14,t);
  return mix(leafSeason(a,level),leafSeason(b,level),f);
 }`
}

// Attach one immutable attribute to the existing batch. Colour and depth
// sample exactly the same opening and shedding function on every view.
export function crownYear(crown,grove,floorY,fallPaint,springLeaf=spring){
 const {anchor,leafNormal,shape,ink}=crown.geometry.attributes
 const flush=new InstancedBufferAttribute(new Float32Array(anchor.count*4),4)
 const year={value:new Vector3(2,2,1)},fallers=[],seeds=[]
 const trees=grove.map(([,x,z,h,w,{foliage:key}],owner)=>({
  key,foot:floorY(x,z),h,delay:rank(owner)*.025,
  keep:evergreenTree(key),autumn:paletteRow(fallPaint[key]),
  summer:paletteRow(['cherry','maple'].includes(key)?cool:['larch','ginkgo','birch'].includes(key)?fern:summer),
  spring:paletteRow(['ginkgo','birch'].includes(key)?lime:springLeaf)
 }))
 const blossom=paletteRow(petal)
 for(let i=0;i<anchor.count;i++){
  const owner=leafNormal.getW(i),tree=trees[owner],{key}=tree
  const x=anchor.getX(i),y=anchor.getY(i),z=anchor.getZ(i)
  const level=(y-tree.foot)/tree.h
  const patch=.5+.26*Math.sin(1.7*x+2.6*y)+.24*Math.cos(3*z-2*y)
  const bud=.59*patch+.41*rank(i)
  let release=-1
  if(!tree.keep){
   const [first,width]=waves[key]
   const ready=first+width*(.40*patch+.60*rank(i+3107))+tree.delay
   const pulse=Math.sin(35*ready-x*.87-.33*z-.56*y)
   release=oldOakLeaf(key,rank(i+417),level)?1.5:ready-.023*pulse
   ink.setX(i,tree.autumn)
  }
  // Sample the actual 3D crown including gaps, lean and overlapping trees.
  // Keep old needles as floor sources without making conifers go bare.
  if(release<1&&rank(i+11332)<(tree.keep?.021:.038)){
   const source={x,y,z,owner,key,level,release,tile:shape.getW(i),row:tree.autumn,needle:key==='larch'}
   seeds.push(source)
   if(!tree.keep)fallers.push(source)
  }
  flush.setXYZW(i,key==='cherry'&&bud>.38?blossom:tree.spring,tree.summer,bud,release)
 }
 crown.geometry.setAttribute('flush',flush)
 for(const material of [crown.material,crown.customDepthMaterial]){
  material.uniforms.woodlandYear=year
  const colour=material===crown.material
  const shader=material.vertexShader.replace('void main(){',coverGLSL+(colour?dyeCycle():'')+`
   void main(){
    vec2 leafSize=spread();
    if(leafSize.x<.001){gl_Position=vec4(2.,2.,2.,1.);return;}
  `).replace('vec2 span=shape.xy','vec2 span=leafSize*shape.xy')
   .replace('col=dye(ink.x,paint+ink.z);','col=seasonDye(paint+ink.z);')
  if(!shader.includes('span=leafSize')||colour&&!shader.includes('col=seasonDye'))throw Error('森径季相着色器不匹配')
  material.vertexShader=shader
 }
 return {fallers,seeds,set(a,b,t){year.value.set(number[a],number[b],t)}}
}

// Use the same species, tile and resting pose as the coloured pass. Only
// the sun's view determines which gaps between sprays reach the ground.
export function canopyDepth(atlas){
 return new T.ShaderMaterial({
  colorWrite:false,
  uniforms:{brush:{value:atlas},grid:{value:new T.Vector2(...(atlas.userData.grid||[4,4]))}},
  vertexShader:`
   uniform vec2 grid;
   attribute vec3 anchor;
   attribute vec4 shape,direction,leafNormal;
   varying vec2 coord;
   void main(){
    coord=(vec2(mod(shape.w,grid.x),floor(shape.w/grid.x))+uv)/grid;
    vec4 p=modelViewMatrix*vec4(anchor,1.);
    vec2 span=shape.xy*vec2(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz));
    float a=shape.z;
    if(direction.w>.5){
     vec2 d=(mat3(modelViewMatrix)*direction.xyz).xy/length(modelMatrix[0].xyz);
     span.x*=.65+.35*length(d);
     if(dot(d,d)>1.e-8)a+=atan(d.y,d.x);
    }
    vec2 offset=mat2(cos(a),sin(a),-sin(a),cos(a))*(position.xy*span);
    // Foreshorten along the projected normal by .18 + .82*abs(n.z).
    // A spray contains several leaves and retains some thickness at
    // grazing incidence. This form is also well-defined when n.xy is 0.
    vec3 n=normalize(normalMatrix*leafNormal.xyz);
    p.xy+=offset-.82*n.xy*dot(n.xy,offset)/(1.+abs(n.z));
    gl_Position=projectionMatrix*p;
   }`,
  fragmentShader:`
   uniform sampler2D brush;
   varying vec2 coord;
   void main(){
    if(texture2D(brush,coord).a<.45)discard;
    gl_FragColor=vec4(1.);
   }`
 })
}
