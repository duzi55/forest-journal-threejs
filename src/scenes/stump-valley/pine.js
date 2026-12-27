import * as T from 'three'
import {V,palette,r,scene,resetSeed} from '../../materials/batches.js'
import {canopyAtlas,renderMarks} from '../../materials/brush.js'
import {light,lightGLSL,paletteRow} from '../../lighting/light.js'
import {dabGLSL} from '../../materials/grain.js'

const {cos,sin,PI,floor,sqrt}=Math
const needles=palette('0f1921 192326 253531 364731 546030 888539 ada24d d3be6b')

// A crooked trunk growing out over the ledge. The main forks are laid out
// as spatial curves. Tapered twigs end at the centres of the needle sprays.
export function pineOverhang(){
 const bark=[],uv=[],indices=[]
 const offsets=[],ink=[],direction=[],shape=[],normal=[],side=[]
 resetSeed(4749)
 const row=paletteRow(needles)
 function stem(knots){
  const points=knots.map(([x,y,z])=>V(x,y,z))
  const curve=new T.CatmullRomCurve3(points)
  const count=(points.length-1)*3,parts=knots[0][3]>.19?11:6
  const span=curve.computeFrenetFrames(count,false)
  let arc=0,base=r(0,42),prev
  for(let j=0;j<=count;j++){
   const t=j/count,center=curve.getPointAt(t)
   const u=curve.getUtoTmapping(t)*(points.length-1),k=Math.min(points.length-2,floor(u))
   const size=T.MathUtils.lerp(knots[k][3],knots[k+1][3],u-k)
   if(prev)arc+=center.distanceTo(prev)
   prev=center
   for(let i=0;i<=parts;i++){
    const a=2*PI*i/parts,taper=size*(1+.147*sin(a*3+base+j*.32)+.057*cos(a+1.71*j))
    const p=center.clone().addScaledVector(span.normals[j],taper*cos(a)).addScaledVector(span.binormals[j],taper*sin(a))
    const b=bark.length/3
    bark.push(p.x,p.y,p.z)
    uv.push(base+2.1*i/parts,arc)
    if(j&&i)indices.push(b-parts-2,b-parts-1,b,b-parts-2,b,b-1)
   }
  }
 }
 function spray(x,y,z,w,h){
  const count=6+floor(w*5)
  for(let j=0;j<count;j++){
   const turn=2.4*j,d=sqrt(j/count)
   const u=w*d*cos(turn),v=w*d*sin(turn)*.77
   const px=x+u,pz=z+v,py=y+h*(.39-.54*d+r(-.33,.47))
   const a=w*r(.133,.344),b=h*r(.235,.63),tint=r(.019,.212)
   for(let i=0;i<24;i++){
    const f=r(-1,1),s=sqrt(1-f*f),dx=s*cos(i*2.4),dz=s*sin(i*2.4)
    const width=a*r(.67,1.27)
    offsets.push(px+dx*a,py+f*b,pz+dz*a*.91)
    normal.push(dx,f,dz,0)
    side.push(u/w,v/w)
    direction.push(cos(turn),.12,sin(turn),0)
    ink.push(row,tint+.14*f,r(-.057,.049))
    shape.push(width,width*r(.37,.79),r(-.43,.34),floor(r(0,16)))
   }
  }
 }
 function fan(start,end,w,h){
  const [x,y,z]=end
  const dx=x-start[0],dz=z-start[2]
  stem([[...start,w*.104],[x-dx*.58,y+r(-.39,.14),z-dz*.57,w*.067],[x-dx*.18,y-.12,z-dz*.26,w*.026],[x,y,z,.005]])
  for(let i=0;i<4;i++){
   const t=r(-.89,1.17),s=r(-.87,.87)
   const a=x+w*t,b=y+h*r(-.24,.62),c=z+w*s
   stem([[x-.21*dx,y-.117,z-.22*dz,.031],[x+w*t*.68,b-.067,z+w*s*.43,.019],[a,b,c,.003]])
   spray(a,b,c,w*r(.31,.6),h*r(.46,.76))
  }
  spray(x,y,z,w,h)
 }
 stem([[-11.6,8.14,-16.42,.99],[-11.06,10.61,-16.37,.86],[-10.43,12.94,-16.34,.69],[-9.67,15.03,-16.17,.5],
  [-9.11,17.34,-16.5,.32],[-8.3,19.66,-17.11,.096],[-8.44,20.83,-17.28,.014]])
 stem([[-11.14,10.33,-16.49,.476],[-9.64,11.57,-16.83,.416],[-9.15,12.14,-16.64,.359],
  [-8.65,13.46,-16.44,.285],[-8.12,14.24,-16.74,.21],[-6.89,14.58,-16.68,.071],[-5.3,14.46,-16.19,.01]])
 stem([[-8.89,13.13,-16.53,.181],[-7.79,13.28,-16.49,.137],[-7.31,12.91,-16.44,.117],
  [-6.2,12.67,-16.22,.079],[-5.42,12.46,-16.28,.048],[-4.49,12.52,-16.31,.008]])
 stem([[-9.43,15,-16.32,.31],[-8.17,14.73,-16.58,.239],[-7.14,14.76,-16.42,.18],
  [-5.56,14.42,-16.37,.123],[-4.74,14.65,-16.68,.09],[-3.84,14.51,-16.4,.013]])
 for(const [a,b,w,h] of [
  [[-10.58,10.89,-16.48],[-8.87,10.76,-17.24],.82,.24],
  [[-10.61,11.74,-16.29],[-10.16,12.32,-18.29],.95,.43],
  [[-9.14,12.18,-16.71],[-7.96,11.85,-17.54],.44,.23],
  [[-8.35,13.28,-16.52],[-6.94,12.32,-16.29],.56,.31],
  [[-6.14,12.64,-16.2],[-4.68,12.52,-16.38],1.19,.43],
  [[-7.63,13.16,-16.49],[-6.29,13.19,-17.83],.94,.321],
  [[-9.69,14.53,-16.22],[-9.24,14.39,-17.51],1.42,.61],
  [[-9.89,14.15,-16.25],[-8.22,14.39,-15.59],1.32,.71],
  [[-8.28,14.25,-16.7],[-6.24,14.17,-16.71],1.15,.55],
  [[-7.71,14.48,-16.67],[-6.23,13.97,-17.62],.79,.28],
  [[-6.19,14.59,-16.68],[-5.06,14.55,-15.73],1.41,.62],
  [[-5.43,14.45,-16.59],[-3.49,14.63,-16.6],1.12,.43]
 ])fan(a,b,w,h)
 for(let j=0;j<12;j++){
  const a=j*2.4,l=3.46-j*.098,y=15+.31*j,x=-9.68+.099*j
  fan([x,y,-16.64],[x+cos(a)*l,y+.88,-16.63+sin(a)*l],1.26-j*.026,.56)
 }
 // Follow the top breaks of the same outcrop as the undergrowth.
 stem([[-11.16,10.35,-16.4,.43],[-10.6,9.38,-16.07,.32],[-10.04,8.81,-15.56,.213],
  [-9.48,8.44,-15.7,.131],[-9.23,8.11,-15.36,.086],[-8.72,7.46,-15.38,.019]])
 stem([[-11.18,10.05,-16.08,.367],[-10.98,9.45,-15.67,.283],[-10.89,8.94,-15.19,.178],
  [-10.26,8.58,-14.55,.125],[-10.08,8.26,-13.95,.063],[-9.73,7.91,-13.79,.014]])
 stem([[-10.69,9.41,-16.36,.224],[-10.22,8.99,-16.8,.162],[-9.71,8.76,-16.95,.095],
  [-9.44,8.37,-17.29,.035]])
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(bark,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(indices)
 g.computeVertexNormals()
 const mat=new T.ShaderMaterial({
  uniforms:{...light},side:T.DoubleSide,
  vertexShader:`
   varying vec3 world,axis;
   varying vec2 fibre;
   void main(){
    world=(modelMatrix*vec4(position,1.)).xyz;
    axis=(vec4(normalMatrix*normal,0.)*viewMatrix).xyz;
    fibre=uv;
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
   }`,
  fragmentShader:`
   ${lightGLSL}
   ${dabGLSL}
   varying vec3 world,axis;
   varying vec2 fibre;
   void main(){
    vec3 n=normalize(axis);
    float sun=max(0.,dot(beam,n))*(1.-shadowAt(world+.044*n))*sunThrough(world);
    vec2 p=fibre*vec2(6.,1.69);
    float load=dab(p+.4*dab(p*.59));
    float chip=mix(.5,dab(p*vec2(3.,1.6)+load*.46),1.-smoothstep(.08,.51,fwidth(p.x)));
    float grain=.57*load+.43*chip;
    float edge=max(.027,.54*fwidth(grain));
    float level=.49*grain+.29*smoothstep(.367-edge,.367+edge,grain)+.22*smoothstep(.636-edge,.636+edge,grain);
    vec3 bark=mix(vec3(.057,.069,.091),vec3(.169,.181,.184),level);
    bark+=vec3(.217,.167,.091)*sun*(.73+.46*load)+.039*smoothstep(.57,.77,level);
    gl_FragColor=vec4(wash(bark,sun,0.),1.);
   }`
 })
 const trunk=new T.Mesh(g,mat)
 trunk.name='崖松 · 横枝'
 trunk.userData.treePart='trunk'
 scene.add(trunk)
 const crown=renderMarks(offsets,ink,direction,shape,canopyAtlas(),true,true,normal,side,true)
 crown.name='崖松 · 针叶'
 return trunk
}
