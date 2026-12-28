import * as T from 'three'
import {light,lightGLSL} from '../lighting/light.js'
import {pigmentAtlas,daleGLSL} from '../materials/gouache.js'
import {valleyLight,meadowView} from '../materials/valley.js'
import {clock,wind,gust,breeze} from './wind.js'
import {air} from '../materials/batches.js'

const {sin,cos,max,min,hypot}=Math
const {smoothstep:s}=T.MathUtils

function daleMaterial(seed,plot,strokeScale,bands){
 return new T.ShaderMaterial({
  defines:plot?{}:{FADE_FINE_SHADOWS:1},
  uniforms:{...light,air,...meadowView(bands),seconds:clock,windPower:wind,gustPoint:gust,
   brush:{value:pigmentAtlas(seed)},samplePlot:{value:plot},study:{value:false},strokeScale:{value:strokeScale}},
  vertexShader:`
   ${breeze}
   attribute vec3 pigments;
   #ifdef SLOPE_LEVELS
    attribute vec3 slopePivot,slopeMoveA,slopeMoveB,slopeAxisA,slopeAxisB,slopeInkDeltaA,slopeInkDeltaB;
    uniform vec4 slopeRanges;
   #endif
   varying vec3 point,axis,field;
   varying vec3 local,localAxis;
   varying float moving;
   void main(){
    local=position;
    localAxis=normal;
    field=pigments;
    #ifdef SLOPE_LEVELS
     float d=distance(slopePivot,cameraPosition);
     vec2 m=smoothstep(slopeRanges.xz,slopeRanges.yw,vec2(d));
     local+=slopeMoveA*m.x+slopeMoveB*m.y;
     localAxis+=slopeAxisA*m.x+slopeAxisB*m.y;
     field+=slopeInkDeltaA*m.x+slopeInkDeltaB*m.y;
    #endif
    point=(modelMatrix*vec4(local,1.)).xyz;
    axis=(vec4(normalMatrix*localAxis,0.)*viewMatrix).xyz;
    moving=windPower*currentAt(point);
    gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
   }`,
  fragmentShader:`
   ${lightGLSL}
   ${valleyLight}
   uniform sampler2D brush;
   uniform bool samplePlot,study;
   #ifdef INSPECT_TURF
    uniform bool rawTurf;
   #endif
   uniform float strokeScale,angleScale;
   varying vec3 point,axis,field;
   varying vec3 local,localAxis;
   varying float moving;
   ${daleGLSL}
   void main(){
    vec3 up=normalize(axis);
    float fade=samplePlot?0.:tuftFade(distance(point,cameraPosition)*angleScale);
    // Evaluate the actual receiver plane before applying the broad
    // brushwork and smooth shading normals.
    vec3 surface=normalize(cross(dFdx(point),dFdy(point)));
    float occlusion=shadowAt(point+up*.052,fade,receiverSlope(surface));
    if(study){
     float l=(.54+.46*dot(up,beam))*(1.-.37*occlusion);
     gl_FragColor=vec4(mix(vec3(.238,.287,.348),vec3(.918,.888,.787),l),1.);
     return;
    }
    float bank,chip;
    vec3 pigment=slopeInk(brush,local/strokeScale,normalize(localAxis),field,moving,bank,chip);
    #ifdef STREAM_BANK
     float damp=1.-smoothstep(.081,.32,bank+.19*chip);
     pigment=mix(pigment,vec3(.19,.184,.151)+.118*chip,.84*damp);
    #endif
    #ifdef INSPECT_TURF
     if(rawTurf){gl_FragColor=vec4(pigment,1.);return;}
    #endif
    float face=dot(up,beam);
    float facing=mix(face,brokenPlane(face+.071*chip),.48);
    vec3 lit=meadowLight(pigment,facing,samplePlot?1.:opening(point),occlusion);
    #ifdef SUN_FILTER
     // Under the close grass the soil sees less of the sky. As the
     // tufts merge, their own wash takes over from this contact layer.
     float shelter=field.z*(1.-fade)*smoothstep(.06,.7,bank);
     lit*=1.-.28*shelter;
    #endif
    if(samplePlot&&bank<.045)discard;
    gl_FragColor=vec4(samplePlot?lit:valleyAir(lit,point),1.);
   }`
 })
}

// Keep a single surface from the high saddle to the bed. Re-sample the
// actual diagonal of each triangle for the feet of every rock and plant.
function axis(start,end,layout){
 const samples=Array.isArray(layout)?layout:[[end,layout]]
 const values=[start]
 for(const [next,intervals] of samples){
  const prev=values.at(-1)
  for(let i=1;i<intervals;i++)values.push(prev+(next-prev)*i/intervals)
  values.push(next)
 }
 if(values.at(-1)!==end)throw Error('地形采样与边界不一致')
 return Float32Array.from(values)
}
function cell(row,x){
 let lo=0,hi=row.length-1
 while(hi-lo>1){
  const m=(hi+lo)>>1
  if(x<row[m])hi=m
  else lo=m
 }
 return lo
}
export function daleSurface({bounds,segments,floorY,tone,margin,cover,bands,seed=5191,strokeScale=1,plot=false}){
 const [x0,z0,x1,z1]=bounds
 const xs=axis(x0,x1,segments[0]),zs=axis(z0,z1,segments[1])
 const nx=xs.length-1,nz=zs.length-1
 const g=new T.PlaneGeometry(x1-x0,z1-z0,nx,nz)
 const pos=g.attributes.position
 const pigments=new T.BufferAttribute(new Float32Array(pos.count*3),3)
 for(let i=0;i<pos.count;i++){
  const x=xs[i%(nx+1)],z=zs[Math.floor(i/(nx+1))]
  pos.setXYZ(i,x,floorY(x,z),z)
  pigments.setXYZ(i,tone(x,z),max(-1,min(margin(x,z),3)),cover(x,z))
 }
 g.setAttribute('pigments',pigments)
 g.computeVertexNormals()
 const mesh=new T.Mesh(g,daleMaterial(seed,plot,strokeScale,bands))
 mesh.userData.solidOccluder=true
 mesh.name='青岚坡地'
 function heightAt(x,z){
  if(x<x0||x>x1||z<z0||z>z1)return null
  const i=cell(xs,x),j=cell(zs,z)
  const k=j*(nx+1)+i,a=(x-xs[i])/(xs[i+1]-xs[i]),b=(z-zs[j])/(zs[j+1]-zs[j])
  const h0=pos.getY(k+1),h1=pos.getY(k+nx+1)
  return a+b<=1?pos.getY(k)*(1-a-b)+h0*a+h1*b:
   pos.getY(k+nx+2)*(a+b-1)+h0*(1-b)+h1*(1-a)
 }
 return {mesh,bounds,heightAt,metresPerUnit:1}
}

export function daleSample({seed,strokeScale,tone}){
 const margin=(x,z)=>6.5-hypot(x*.84,z)+.25*sin(x*1.18+.44*z)+.14*sin(z*3.34)
 const gulf=(x,z)=>s(Math.abs(x-.68*z+1.2*sin(.8*z)),.63,4.17)
 const fold=t=>.47*s(t,.03,.44)+.11*s(t,.43,1.21)+.42*s(t,1.18,1.65)
 const floorY=(x,z)=>{
  const tip=.075*sin(2.1*x-.96*z)+.08*cos(4.11*z+.78*x)
  const left=fold(-x-1.67-.46*z+.19*tip)*Math.max(0,1.63-.51*Math.abs(z-.21*x-.2))
  const right=fold(-z+.46*x-1.2+tip)*Math.max(0,1.5-.38*Math.abs(x+.21*z-2.6))
  return -.13*z+.08*sin(.68*x-.76*z)+.37*tip+left+right-.24*(1-s(margin(x,z),-.36,.71))
 }
 return daleSurface({bounds:[-8.4,-7.2,8.4,7.2],segments:[106,94],floorY,margin,cover:gulf,seed,strokeScale,plot:true,
  tone:(x,z)=>tone+.183*sin(.43*x+.61*z)+.12*cos(.99*z-.42*x)+.091*gulf(x,z)})
}
