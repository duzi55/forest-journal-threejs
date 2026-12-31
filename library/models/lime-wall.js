import * as T from 'three'
import {light,lightGLSL} from '../../src/lighting/light.js'

// The facade occupies z = 0, with the masonry behind it. Keep a small
// bevel on the corners to catch light when looking down the lane.
export function limeWall({seed}){
 const wall=new T.Shape()
 wall.moveTo(-3,-.23)
 for(const [x,z] of [[3,-.23],[3,-.025],[2.992,-.009],[2.974,0],[-2.98,0],[-2.998,-.014],[-3,-.027]])
  wall.lineTo(x,z)
 wall.closePath()
 const geometry=new T.ExtrudeGeometry(wall,{depth:4.85,bevelEnabled:false})
 geometry.rotateX(Math.PI/2)
 geometry.translate(0,4.8,0)
 const material=new T.ShaderMaterial({
  defines:{WOODLAND_GROUND:1},uniforms:{...light,salt:{value:seed%101}},
  vertexShader:`
   varying vec3 p,n,local;
   void main(){
    p=(modelMatrix*vec4(position,1.)).xyz;
    local=position;
    n=normalize((vec4(normalMatrix*normal,0.)*viewMatrix).xyz);
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
   }`,
  fragmentShader:`
   ${lightGLSL}
   varying vec3 p,n,local;
   uniform float salt;
   float hash(vec2 p){
    vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
    q+=dot(q,q.yzx+31.32);
    return fract((q.x+q.y)*q.z);
   }
   float blot(vec2 q){
    vec2 b=floor(q),a=fract(q);
    a=a*a*(3.-2.*a);
    return mix(mix(hash(b),hash(b+vec2(1,0)),a.x),
               mix(hash(b+vec2(0,1)),hash(b+1.),a.x),a.y);
   }
   void main(){
    vec2 q=vec2(local.x+local.z,local.y)+salt;
    float height=local.y;
    float a=blot(q*vec2(3.7,2.2)),b=blot(q*vec2(17.,11.));
    float c=blot(q*vec2(49.,36.)),d=blot(q*112.);
    float daub=.42*a+.29*b+.21*c+.08*d-.5;
    float scuff=height+daub*.62+.037*(d-.5);
    float pigment=1.-smoothstep(-.14,.35,scuff);
    float base=1.-smoothstep(-.035,.084,scuff*.35+height*.96);
    float edge=1.-smoothstep(.002,.014,3.-abs(local.x)+.016*daub);
    float lightness=dot(beam,n);
    float tint=.966+.045*lightness+.024*daub+.008*(c-.5);
    vec3 paint=vec3(tint+.004,tint,tint+.008);
    paint=mix(paint,vec3(.764,.731,.689)+.27*daub,pigment*clamp(.66-(d-.5)*.87,0.,1.));
    paint=mix(paint,mix(vec3(.205,.208,.235),vec3(.606,.587,.55),smoothstep(.26,.82,c)),base);
    paint*=1.-.12*edge;
    vec3 axis=normalize(n);
    // Accumulate a broken pool of cool colour around the moving silhouette.
    vec3 water=p+vec3(.038*(b-.5),.12*daub,.028*(c-.5));
    float shadow=shadowAt(water+.023*axis,0.,receiverSlope(axis));
    float value=clamp(shadow+(.21*(c-.5)+.67*daub)*shadow,0.,1.);
    float sun=(1.-value)*(.86+.14*lightness);
    paint=wash(paint,sun,0.);
    paint*=mix(vec3(1.),vec3(.785,.801,.86)-.11*pigment,value*(.27+.73*sky.x));
    vec3 linear=sRGBTransferEOTF(vec4(max(vec3(0.),paint),1.)).rgb;
    if(lampCount>0)linear+=nearby(p,axis)*(.85-.83*sky.x);
    gl_FragColor=vec4(linear,1.);
    #include <colorspace_fragment>
   }`
 })
 const mesh=new T.Mesh(geometry,material)
 mesh.userData.solidOccluder=true
 return mesh
}
