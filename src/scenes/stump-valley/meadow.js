import * as T from 'three'
import {scene} from '../../materials/batches.js'
import {light,shadowGLSL,washGLSL} from '../../lighting/light.js'
import {breeze,clock,wind,gust} from '../../environment/wind.js'
import {coverageGLSL,brushEdges} from '../../materials/coverage.js'
import {valleyLight} from '../../materials/valley.js'
import {waterMargin,turf} from './land.js'

// In the middle distance a few stands read as a single brush mark.
// Follow the bank and reuse the near painting, including its mip chain.
export function meadowStands(ground,cells,ink,cover){
 const {heightAt}=ground,points=[],paint=[],axes=[],ids=[],tiers=[]
 let state=23681
 const r=(lo,hi)=>lo+(hi-lo)*((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
 const {sin,cos}=Math
 function mark(x,z,a,w,h,tone){
  if(cover(x,z)<.42||waterMargin(x,z)<w+.16)return
  const y=heightAt(x,z)
  const dx=(heightAt(x+.42,z)-heightAt(x-.42,z))/.84
  const dz=(heightAt(x,z+.42)-heightAt(x,z-.42))/.84
  if(y==null||Math.hypot(dx,dz)>.58)return
  const line=[]
  for(let j=-1;j<=1;j++){
   const u=x+w*j*cos(a),v=z+w*j*sin(a)
   line.push([u,heightAt(u,v)??y,v])
  }
  write(line,dx,dz,h,tone,0)
 }
 function write(line,dx,dz,h,tone,tier=1){
  const tile=Math.floor(r(0,16)),start=points.length/3
  for(let j=-1;j<=1;j++){
   const at=line[j+1]
   for(let k=0;k<2;k++){
    points.push(...at)
    tiers.push(tier)
    axes.push(-dx,-dz)
    paint.push((tile%4+.5+j*.46)/4,(Math.floor(tile/4)+.05+.9*k)/4,h*(k-.18),tone)
   }
   if(j<1){
    const l=start+2*(j+1)
    ids.push(l,l+2,l+1,l+1,l+2,l+3)
   }
  }
 }
 for(let z=-138;z<35;z+=3.4)for(let x=-75;x<77;x+=4.5){
  const cx=x+r(-2,2),cz=z+r(-1.7,1.7)
  const angle=.21*sin(.33*cz+.1*cx)+r(-.32,.32)
  const tone=turf(cx,cz)+r(-.174,.094),height=r(.41,.84)
  const count=r(4,14)
  for(let i=0;i<count;i++){
   const d=r(-2.8,2.8)
   mark(cx+d,cz+d*sin(angle)+r(-1.38,1.38),angle+r(-.73,.74),
    r(.44,1.14),height*r(.68,1.21),tone+r(-.081,.12))
  }
 }
 ground.pasture?.(heightAt,write)
 delete ground.pasture
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('upland',new T.Uint8BufferAttribute(tiers,1))
 geometry.setAttribute('position',new T.Float32BufferAttribute(points,3))
 geometry.setAttribute('load',new T.Float32BufferAttribute(paint,4))
 geometry.setAttribute('slope',new T.Float32BufferAttribute(axes,2))
 geometry.setIndex(ids)
 const {meadowRange,angleScale}=ground.mesh.material.uniforms
 const meadowEnd=148,uplandEnd=345
 const material=new T.ShaderMaterial({
  ...brushEdges,side:T.DoubleSide,defines:{FADE_FINE_SHADOWS:1},
  uniforms:{...light,ink,meadowRange,angleScale,seconds:clock,windPower:wind,gustPoint:gust,brushSamples:{value:0}},
  vertexShader:`
   ${breeze}
   ${shadowGLSL}
   uniform vec3 beam,sky;
   ${washGLSL}
   ${valleyLight}
   attribute float upland;
   attribute vec4 load;
   attribute vec2 slope;
   uniform float angleScale;
   #ifdef INSPECT_TURF
    uniform bool rawTurf;
   #endif
   varying vec4 mark;
   varying float coarse;
   varying vec3 pigment;
   void main(){
    float crest=step(0.,load.z);
    float distanceToEye=length(cameraPosition-position);
    float range=distanceToEye*angleScale;
    float weight=smoothstep(meadowRange.z,meadowRange.y,range)*(1.-smoothstep(88.,${meadowEnd}.,range));
    // Broad strokes take over from short tufts. The last transition
    // leaves the matching deposit and brush marks on the hillside.
    if(upland>.5){
     // Use the projected height of a whole stand. A short one can
     // flatten into the painted slope before a tall one beside it.
     float height=load.z/(crest-.18);
     float pixels=height*1002.4/max(range,1.);
     weight=smoothstep(1.35,3.9,pixels)*(1.-smoothstep(210.,${uplandEnd}.,range));
    }
    float sway=currentAt(position)*windPower;
    float h=load.z*(1.+.13*sway);
    vec3 at=position+vec3(h*(.49+.36*sway),h,.21*h)*weight;
    at.y-=.03+.35*(1.-weight);
    vec3 n=normalize(vec3(slope.x,1.,slope.y));
    float shade=shadowAt(at+vec3(0.,.07,0.),1.,receiverSlope(n));
    float incident=opening(at);
    vec3 c;
    if(upland<.5){
     c=meadowInk(load.w+mix(-.07,.12,crest))*mix(.75,1.17,crest);
     pigment=valleyAir(meadowLight(c,dot(n,beam),incident,shade),at);
    }else{
     // Dense tufts shade one another. Use the slope illumination
     // and reduce tip contrast as the atlas becomes subpixel.
     float reach=smoothstep(119.,302.,distanceToEye);
     c=meadowInk(load.w+.054*crest)*mix(.79,1.01,crest);
     vec3 lit=meadowLight(c,dot(n,beam),incident,shade);
     vec3 haze=mix(vec3(.083,.137,.19),vec3(.478,.605,.684),sky.x);
     pigment=mix(valleyAir(lit,at),mix(lit,haze,.65),.19+.73*reach);
    }
    #ifdef INSPECT_TURF
     if(rawTurf)pigment=c;
    #endif
    coarse=upland;
    mark=vec4(load.xy,weight,crest);
    gl_Position=projectionMatrix*viewMatrix*vec4(at,1.);
   }`,
  fragmentShader:`
   ${coverageGLSL}
   uniform sampler2D ink;
   varying vec4 mark;
   varying float coarse;
   varying vec3 pigment;
   void main(){
    vec4 tuft=texture2D(ink,mark.xy,1.31+.32*coarse);
    float edge=abs(fract(mark.x*4.)-.5);
    float mask=tuft.a*(1.-smoothstep(.26,.46,edge))*smoothstep(.07,.32,mark.w);
    float opacity=brushCoverage(mask*mark.z,.38);
    float dab=tuft.r/max(.19,tuft.a);
    gl_FragColor=vec4(pigment*mix(.87+.29*dab,.91+.11*dab,coarse),opacity);
   }`
 })
 const mesh=new T.Mesh(geometry,material)
 mesh.name='远坡草带'
 scene.add(mesh)
 // Cull only once the final stroke in the padded cell has faded.
 // The same optical scale drives the grass shader and cropped cameras.
 const level=geometry.attributes.upland
 cells.add(mesh,10,1.5,ids=>{
  const range=ids.some(i=>level.getX(i))?uplandEnd:meadowEnd
  return (eye,box)=>box.distanceToPoint(eye.position)*angleScale.value<range
 })
}
