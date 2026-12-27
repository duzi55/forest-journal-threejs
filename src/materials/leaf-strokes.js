import * as T from 'three'
import {light} from '../lighting/light.js'
import {breeze,clock,gust,wind} from '../environment/wind.js'
import {air,depthTint,texture} from './batches.js'

// Four neutral swatches running along a leaf. Large ragged strokes survive
// downsampling, small filaments and dry breaks appear on closer inspection.
function fibreAtlas(){
 let state=7345
 const rand=(a=0,b=1)=>a+(b-a)*((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
 return texture(512,(c,n)=>{
  c.fillStyle='#808080';c.fillRect(0,0,n,n)
  for(let j=0;j<4;j++){
   c.save()
   c.translate((j%2)*256,Math.floor(j/2)*256)
   c.beginPath();c.rect(0,0,256,256);c.clip()
   for(let i=0;i<214;i++){
    const x=rand(-8,262),y=rand(-8,285),w=i<36?rand(9,55):rand(1,8)
    const h=rand(7,116),gray=Math.floor(rand(31,218)),bend=rand(-11,11)
    c.fillStyle='rgb('+gray+','+gray+','+gray+')'
    c.globalAlpha=rand(.26,.74)
    c.beginPath()
    for(const side of [-1,1]){
     for(let k=0;k<=5;k++){
      const t=side>0?k/5:1-k/5
      c.lineTo(x+bend*t+side*w*rand(.21,.58),y-t*h)
     }
    }
    c.closePath();c.fill()
    for(let k=0;k<3;k++)c.fillRect(x+rand(-w,w),y,rand(.7,2.9),rand(-.8,.31)*h)
   }
   c.restore()
  }
 })
}

export function leafStrokes(){
 return new T.ShaderMaterial({
  side:T.DoubleSide,
  uniforms:{...light,air,seconds:clock,windPower:wind,gustPoint:gust,brush:{value:fibreAtlas()}},
  vertexShader:`
   ${breeze}
   uniform vec3 beam;
   attribute vec3 color,cool,warm;
   attribute vec3 stroke;
   varying vec3 world,axis,pigment;
   varying vec2 paper,along;
   varying float habit;
   void main(){
    world=(modelMatrix*vec4(position,1.)).xyz;
    axis=normalize((vec4(normalMatrix*normal,0.)*viewMatrix).xyz);
    float lightness=dot(axis,beam);
    // Angle bands pick pigments. The atlas only modulates brush grain.
    pigment=mix(cool,color,.2+.8*smoothstep(-.44,.18,lightness));
    pigment=mix(pigment,warm,smoothstep(.31,.91,lightness)*.84);
    paper=(vec2(mod(stroke.z,2.),floor(stroke.z*.5))+.018+.964*uv)*.5;
    along=uv;
    habit=stroke.y;
    vec3 point=world;
    if(stroke.x>0.){
     float turn=stroke.x*(currentAt(world)*windPower+puff(world));
     point+=vec3(turn,-.84*turn*turn,.39*turn);
    }
    gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
   }`,
  fragmentShader:`
   ${depthTint}
   uniform sampler2D brush;
   varying vec3 world,axis,pigment;
   varying vec2 paper,along;
   varying float habit;
   void main(){
    float stroke=texture2D(brush,paper).r-.5;
    float rib=abs(along.x-.5)*2.;
    float width=max(.025,fwidth(rib));
    float edge=smoothstep(.81-width,.925+width,rib+.148*stroke);
    float mid=1.-smoothstep(.015,.04+width,rib);
    float detail=1.-smoothstep(.14,.65,width);
    // Edge pigment is a cultivar stripe on both margins of a sword leaf.
    vec3 ink=pigment*(1.+1.04*stroke);
    if(habit>.5){
     ink*=1.+(.31*mid+.11*sign(along.x-.5))*detail;
     if(habit>1.5)ink=mix(ink,ink*1.26+vec3(.32,.317,.186),.85*edge*detail);
    }
    vec3 n=normalize(axis);
    gl_FragColor=vec4(illuminate(ink,world,0.,dot(n,beam),n),1.);
    #include <colorspace_fragment>
    gl_FragColor.rgb=aerial(gl_FragColor.rgb);
   }`
 })
}
