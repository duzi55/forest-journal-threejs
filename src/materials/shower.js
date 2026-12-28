import {rainGLSL} from '../environment/precipitation.js'
import {sunFilterGLSL} from '../lighting/sun-filter.js'

// Extend only the materials already receiving this scene's projected sun.
// Work on shader sources before compilation, including streamed tree LODs.
// Leave the shared gallery shaders, textures and model recipes untouched.
const pine=`
   if(shower.x>0.){
    float damp=filmAt(p,gap);
    paint*=mix(vec3(1.),vec3(.79,.91,.94),damp);
    paint=rainAir(paint,p,sky.x);
   }
`
// Small broken arcs in pigment space. Keep each impact at a fixed site.
// Filter with the projected footprint before the ring becomes subpixel.
const impacts=`
 float rainMarks(vec3 world,float scale,float grain,bool rock){
  float age=frontTime(world.xz);
  float rain=rainRate(age)*(1.-.83*rainSite(world.xz).z);
  vec2 p=world.xz*scale;
  vec2 cell=floor(p);
  float offset=fract(sin(dot(cell,vec2(13.35,19.3)))*793.21);
  float tick=age*(rock?2.31:1.54)+offset;
  float seed=fract(sin(dot(cell,vec2(51.4,88.6))+floor(tick))*4391.);
  vec2 q=fract(p)-.5+.26*(vec2(seed,fract(seed*9.1))-.5);
  float life=fract(tick);
  float radius=.017+(rock?.205:.306)*life;
  float dist=length(q)-radius;
  float width=max(.034,fwidth(dist));
  float arc=1.-smoothstep(.0,width,abs(dist));
  float gap=smoothstep(-.14,.08,q.x*(seed-.5)+.39*q.y+.079*grain);
  if(rock){
   // The broken lip of a splash on stone dies before it can spread.
   float lip=q.y*(offset-.5)+q.x*(seed-.5);
   gap=smoothstep(.002,.034,abs(lip)+.018*grain)*(1.-smoothstep(.49,.91,life));
  }
  float load=arc*gap*(1.-life)*smoothstep(seed,seed+.21,(rock?.71:1.18)*rain);
  return load*(1.-smoothstep(.072,.33,width));
 }
`
const slate=`
    if(shower.x>17.){
     float film=filmAt(world,direct);
     #ifdef WET_STONE
      film*=1.-drowned;
     #endif
     // Keep dark wet pigment on returns, lay the sky only on upward
     // shelves. Reuse their chipped edges and brush direction.
     vec3 eye=normalize(cameraPosition-world);
     float graze=1.-clamp(dot(eye,n),0.,1.);
     float shoulderWet=smoothstep(.42,.91,up+.07*flake);
     float pool=shoulderWet*film*(1.-moss);
     float mark=drag+.37*dab+.14*bedPaint;
     float broken=band(.066,mark)+.69*band(.217,mark+.15*tip.r);
     float skyInk=(.045+.145*broken)*(.54+graze);
     float glint=pow(max(0.,dot(n,normalize(beam+eye))),14.);
     paint*=mix(vec3(1.),vec3(.56,.68,.77),film*(1.-.62*moss));
     paint+=pool*(vec3(.68,.87,1.)*skyInk+vec3(.82,.71,.45)*glint*direct);
     paint+=pool*vec3(.56,.77,.85)*rainMarks(world,2.94,tip.g,true)*smoothstep(.52,.9,face.y);
    }
`
const rings=`
    if(shower.x>17.)paint=mix(paint,vec3(.76,.9,.91),rainMarks(world,2.24,ripples.g-.5,false));
`

function coat(shader){
 if(!shader.includes(sunFilterGLSL))return shader
 const wet=shader.includes('paint=wash(paint,direct,moss);')||shader.includes('gl_FragColor=vec4(waterLight')
 return shader.replace(sunFilterGLSL,()=>rainGLSL+(wet?impacts:'')+sunFilterGLSL)
  .replace('c=mix(c,radiance,scatter);','c=rainAir(mix(c,radiance,scatter),p,sky.x);')
  .replace('paint*=1.-vec3(.32,.265,.16)',pine+'$&')
  .replace('paint=wash(paint,direct,moss);',slate+'$&\n    paint=rainAir(paint,world,sky.x);')
  .replace('gl_FragColor=vec4(waterLight',rings+'$&')
  .replace('gl_FragColor=vec4(mix(pigment,valleyAir',`
    pigment*=mix(vec3(1.),vec3(.68,.74,.81),filmAt(world,opening(world))*.81);
    $&`)
  .replace('lit*=1.-.28*shelter;',`$&
     float film=filmAt(point,opening(point)*(1.-occlusion));
     lit*=mix(vec3(1.),vec3(.65,.76,.81),film*(.84+.16*chip));`)
}

export function coatSurfaces(sun,root,weather){
 function coatMaterial(m){
  if(!m?.defines?.SUN_FILTER||m.uniforms.shower===weather.uniforms.shower)return
  Object.assign(m.uniforms,weather.uniforms)
  if(m.uniforms.windPower)m.uniforms.windPower=weather.windPower
  m.vertexShader=coat(m.vertexShader)
  // The valley pines have RIGID_BOLE. Load just their outer sprays,
  // keeping the woody scaffold fixed and leaving calm weather untouched.
  if(m.defines.GRADED_SPRAYS&&m.defines.RIGID_BOLE){
   m.uniforms.squall=weather.squall
   m.vertexShader='uniform float squall;\n'+m.vertexShader.replace('sway=transpose(mat3(modelMatrix))',`
    float pull=squall*windPower*scale*(.51+.34*currentAt(flowAt))*smoothstep(.08,.61,shape.x*length(modelMatrix[0].xyz));
    sway+=vec3(.16,-.067,.07)*pull;
    $&`).replace('roll=scale*','roll=-.16*pull+scale*')
  }
  m.fragmentShader=coat(m.fragmentShader)
 }
 root.traverse(o=>coatMaterial(o.material))
 const bind=sun.bindMaterial
 sun.bindMaterial=m=>{bind(m);coatMaterial(m)}
}

export function rainCloud(material,storm){
 material.uniforms.storm=storm
 material.vertexShader='uniform float storm;\n'+material.vertexShader.replace(
  'ink=mix(white,wash(ink,lightness,0.),shadeStrength);',`$&
      vec3 slate=mix(vec3(.34,.434,.565),vec3(.702,.762,.796),smoothstep(.08,.87,lightness));
      ink=mix(ink,slate*(.45+.55*sky.x),storm*.92);`)
}
