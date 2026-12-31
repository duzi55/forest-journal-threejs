import * as T from 'three'
import {light,lightGLSL} from '../../src/lighting/light.js'

// The facade occupies z = 0, with the masonry behind it. Keep a small
// bevel on the corners to catch light when looking down the lane.
export function limeWall({seed,patina=0}){
 const wall=new T.Shape()
 wall.moveTo(-3,-.23)
 for(const [x,z] of [[3,-.23],[3,-.025],[2.992,-.009],[2.974,0],[-2.98,0],[-2.998,-.014],[-3,-.027]])
  wall.lineTo(x,z)
 wall.closePath()
 const geometry=new T.ExtrudeGeometry(wall,{depth:4.85,bevelEnabled:false})
 geometry.rotateX(Math.PI/2)
 geometry.translate(0,4.8,0)
 const material=new T.ShaderMaterial({
  defines:{WOODLAND_GROUND:1},uniforms:{...light,salt:{value:seed%101},patina:{value:patina},courtSeasons:{value:new T.Vector4(1,0,0,0)}},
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
   uniform float salt,patina;
   uniform vec4 courtSeasons;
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
    vec2 q=mix(vec2(local.x+local.z,local.y),vec2(p.x+p.z,p.y),patina)+salt;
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
    // Offset along the plaster, retaining a broad, broken fringe at leaf shadows.
    float pool=blot(q*vec2(2.1,1.62))-.5;
    water+=patina*vec3(.047*daub,.26*pool+.047*(c-.5),.18*pool+.12*(b-.5)+.07*(c-.5));
    vec2 slope=receiverSlope(axis);
    float shadow=shadowAt(water+.023*axis,0.,slope);
    if(patina>0.)shadow=mix(shadow,shadowAt(mix(water,p,.62)+.034*axis,0.,slope),.25);
    float value=clamp(shadow+(.21*(c-.5)+.67*daub)*shadow,0.,1.);
    float sun=(1.-value)*(.86+.14*lightness);
    paint=wash(paint,sun,0.);
    paint*=mix(vec3(1.),vec3(.785,.801,.86)-.11*pigment,value*(.27+.73*sky.x));
    if(patina>0.){
     // Broad strokes run down the plaster. Broken edges, lichen and pigment
     // stay at the same coordinates while the sun moves across the wall.
     vec2 st=vec2(p.x+p.z,p.y);
     vec2 warped=st+vec2(.014,.075)*daub;
     float streak=blot(warped*vec2(2.4,1.33));
     float reed=blot(warped*vec2(19.,5.85))-.5;
     float sponge=blot(warped*vec2(7.,4.));
     float chalk=.32*daub+.21*reed+.36*(streak-.5)+.13*(sponge-.5);
     float skirt=height+.26*chalk+.21*daub+.036*(d-.5);
     float washLine=1.-smoothstep(.06,.95,skirt);
     float peat=1.-smoothstep(-.07,.57,skirt+.42*daub);
     float rim=smoothstep(4.23,4.85,height+.27*chalk);
     float seam=smoothstep(2.82,3.,abs(local.x)+.063*chalk);
     float grain=.53*daub+.34*reed+.22*(sponge-.5);
     vec3 lime=vec3(.966,.96,.953)+.049*lightness+.19*chalk;
     lime-=vec3(.11,.109,.095)*max(0.,grain+.22)*(.21+value);
     lime-=vec3(.33,.31,.28)*rim*(.38+.8*sponge+.42*reed);
     lime-=(.14+.27*grain)*washLine+.043*seam;
     lime-=.34*max(0.,chalk+.09)*smoothstep(.18,.71,washLine);
     float flake=smoothstep(.05,.29,peat+.31*chalk+.17*reed);
     lime=mix(lime,vec3(.48,.49,.43)+.36*grain,flake*(.24+.58*streak));
     float chip=blot(st*vec2(35.,19.)+.67*daub)-.5;
     float moss=1.-smoothstep(.026,.164,height+.22*reed+.184*(sponge-.55)+.43*daub+.12*chip);
     vec3 green=mix(vec3(.115,.153,.084),vec3(.47,.56,.193),.63*streak+.35*b+.49*reed);
     green=mix(green,vec3(.31,.285,.164)+.2*grain,.49*courtSeasons.z+.77*courtSeasons.w);
     lime=mix(lime,green,moss*.935);
     lime*=.71+.29*smoothstep(-.015,.09,height+.025*grain);
     vec3 paper=wash(lime,sun,0.)*mix(vec3(1.),vec3(.873,.863,.855)+.174*chalk-.105*max(0.,lightness),value*sky.x);
     paper-=sky.x*value*vec3(.048,.052,.052)*smoothstep(.035,.58,lightness);
     paint=mix(paint,paper,patina);
    }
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
