import * as T from 'three'
import {light,lightGLSL} from '../../lighting/light.js'
import {dabGLSL} from '../../materials/grain.js'
import {valleyLight} from '../../materials/valley.js'

const {sin,cos,PI,max}=Math
const V=(x,y,z)=>new T.Vector3(x,y,z)
const tau=PI*2

// Both figures share the valley's sunlight and the moving cloud opening.
// The irregular planes in the wool are local to the garment.
function wool(){
 return new T.ShaderMaterial({
  side:T.DoubleSide,uniforms:{...light},
  vertexShader:`
   attribute vec3 dye;
   varying vec3 world,axis,colorant,local;
   void main(){
    colorant=dye; local=position;
    axis=normalize((vec4(normalMatrix*normal,0.)*viewMatrix).xyz);
    world=(modelMatrix*vec4(position,1.)).xyz;
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
   }`,
  fragmentShader:`
   ${lightGLSL}
   ${dabGLSL}
   ${valleyLight}
   varying vec3 world,axis,colorant,local;
   void main(){
    vec3 face=normalize(cross(dFdx(world),dFdy(world)));
    vec3 n=normalize(mix(axis*sign(dot(axis,face)),face,.34));
    vec2 p=vec2(local.x+.76*local.z,local.y-.45*local.z);
    float flecks=dab(p*vec2(41.,21.));
    float wool=dab(p*vec2(13.,5.)+.24*flecks);
    float shade=shadowAt(world+.019*n);
    float lightness=dot(n,beam)+.086*(wool-.5);
    float exposure=opening(world)*(1.-.89*shade);
    float sun=exposure*clamp(.084+.94*lightness,0.,1.);
    vec3 pigment=colorant*(.92+.122*wool+.05*flecks);
    vec3 cold=pigment*vec3(.472,.511,.619)+vec3(.007,.012,.023);
    vec3 lit=pigment*vec3(1.19,1.13,.987);
    vec3 ink=mix(cold,lit,sun)+.04*smoothstep(.45,.76,sun)*wool;
    vec3 c=wash(ink,sun,0.);
    if(lampCount>0)c+=nearby(world,n)*.46;
    gl_FragColor=vec4(valleyAir(c,world),1.);
   }`
 })
}

// One indexed mesh per traveller. A closed cross section follows the
// limb's tangent. Split shells leave room for arms and a raised knee.
function tailor(){
 const positions=[],dyes=[],faces=[]
 function vertex(v,c){
  dyes.push((c>>16)/255,((c>>8)&255)/255,(c&255)/255)
  positions.push(v.x,v.y,v.z)
  return positions.length/3-1
 }
 function sew(color,rings,split=false,roof=false){
  const n=rings[0].length
  let lower
  rings.forEach((ring,j)=>{
   const upper=ring.map(p=>vertex(p,color))
   const cap=(!split&&(!j||j===rings.length-1))||(roof&&j===rings.length-1)
   const centre=cap?vertex(ring.reduce((p,q)=>p.add(q),V()).multiplyScalar(1/n),color):0
   for(let i=0;i<n-(split?1:0);i++){
    const k=(i+1)%n
    if(j)faces.push(lower[i],upper[i],lower[k],lower[k],upper[i],upper[k])
    if(cap)faces.push(centre,upper[j?k:i],upper[j?i:k])
   }
   lower=upper
  })
 }
 // A station holds its centre and one or two half-widths in metres.
 function tube(color,path,n=9,vertical=false){
  const rings=path.map(([x,y,z,a,b=a],j)=>{
   const dir=vertical?V(0,1,0):V(...(path[j+1]||path[j])).sub(V(...(path[j-1]||path[j]))).normalize()
   const zAxis=(Math.abs(dir.x)>.93?V(0,0,1):V(1,0,0)).cross(dir).normalize()
   const xAxis=dir.clone().cross(zAxis)
   return Array.from({length:n},(_,i)=>{
    const angle=tau*i/n
    return V(x,y,z).addScaledVector(xAxis,a*sin(angle)).addScaledVector(zAxis,-b*cos(angle))
   })
  })
  sew(color,rings)
 }
 function wrap(color,rows,fold,trim,hood=false){
  // The two front edges can part independently. Folds continue from
  // the shoulder to the irregular hem, which lies flat when seated.
  const rings=rows.map(([x,y,z,w,d,left,right=left],j)=>{
   const fall=1-j/(rows.length-1)
   return Array.from({length:33},(_,i)=>{
    const a=right+(tau-left-right)*i/32
    const ripple=sin(9*a+fall*.84)+.54*cos(14*a-.51)+.36*sin(5*a+fall*1.46)
    const radius=1+fold*(.35+.65*fall)*ripple
    const edge=max(0,cos(a))
    const drop=fold*fall*(.18*sin(3*a)+.083*cos(9*a))
    return V(x+w*radius*sin(a),y+(y>.06?drop:0),z-d*radius*cos(a)-.017*edge*edge)
   })
  })
  if(!hood&&trim&&rows[0][1]>.41){
   const edge=t=>rings[0].map((p,i)=>p.clone().lerp(rings[1][i],t))
   const lo=edge(.058),hi=edge(.138)
   sew(color,[rings[0],lo],true)
   sew(trim,[lo,hi],true)
   sew(color,[hi,...rings.slice(1)],true)
  }else sew(color,rings,true,hood)
  if(!trim)return
  for(const i of [0,32]){
   const seam=(hood?rings.slice(0,-1):rings).map(r=>{
    const p=r[i]
    return [p.x+.0015*(i?-1:1),max(p.y,.004),p.z-.001,.004]
   })
   tube(trim,seam,5)
  }
 }
 function finish(material){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setAttribute('dye',new T.Float32BufferAttribute(dyes,3))
  g.setIndex(faces)
  g.computeVertexNormals()
  const mesh=new T.Mesh(g,material)
  mesh.userData.solidOccluder=true
  return mesh
 }
 return {tube,wrap,finish}
}

const leather=0x49332a,boot=0x32282a,glove=0x60483a,leggings=0x38343b,brass=0xb08855
const sage=0x504f3e,pine=0x3c4136,heather=0x743f4a,berry=0x542938

// A deep hood, scarf and small planes of exposed face. Both travellers
// look through an open cowl, with a different tilt of the head.
function cowl({tube,wrap},seated){
 const x0=seated?-.024:.006,z0=seated?-.133:-.058,top=seated ? .95 : 1.75
 const dark=seated?0x412733:0x322e29,cloth=seated?berry:pine
 const lining=seated?0x301e2a:0x302823
 const at=([x,y,z,...r])=>[x+x0+(seated ? .082 : 0)*(y+.22),y+top,z+z0,...r]
 const body=(c,p,n=12)=>tube(c,p.map(at),n,true)
 body(lining,[[0,-.289,0,.069,.081],[0,-.17,0,.102,.095],[0,-.066,0,.095,.105],
  [0,-.036,0,.061,.072]])
 const skin=seated?0xa2694b:0x966749
 body(skin,[[0,-.219,-.064,seated ? .029 : .037,.034],[0,-.187,-.056,seated ? .054 : .061,.051],
  [0,-.142,-.048,.075,.063],[0,-.107,-.039,.073,.066],[0,-.052,-.019,.035,.035]],16)
 body(skin,[[0,-.166,-.106,.012,.012],[0,-.156,-.109,.014,.022],[0,-.121,-.103,.006,.008]],6)
 for(const sign of [-1,1]){
  const eye=(x,y,z,r,b=r)=>at([sign*x,y,z,r,b])
  tube(0xb28d72,[eye(.015,-.13,-.108,.001),eye(.03,-.13,-.105,.002,seated ? .002 : .0045),
   eye(.047,-.129,-.096,.001)],6)
  tube(0x301e20,[eye(.014,-.131,-.109,.001),eye(.03,-.126,-.106,.0017),
   eye(.045,-.128,-.098,.0017),eye(.052,-.129,-.094,.0007)],5)
  body(0x2f1f1b,[[sign*.03,-.134,-.106,.002,.001],[sign*.03,-.131,-.106,.004,.003],
   [sign*.03,-.126,-.106,.003,.002]],6)
  tube(0x442623,[eye(.012,-.114,-.107,.001),eye(.024,-.112,-.105,.0033),
   eye(.039,-.113,-.1,seated ? .0024 : .0037),eye(.056,-.119,-.093,.001)],5)
  if(seated)tube(0x412523,[eye(.046,-.082,-.096,.012),eye(.067,-.133,-.081,.009),
   eye(.065,-.172,-.09,.007),eye(.071,-.206,-.086,.002)],6)
 }
 tube(0x62372c,[at([-.021,-.182,-.102,.001]),at([0,-.185,-.108,.0025]),at([.021,-.182,-.102,.001])],5)
 wrap(dark,[[0,-.282,.02,.151,.145,.13],[0,-.231,.03,.132,.15,.63],
  [0,-.158,.016,.115,.151,.78],[0,-.101,.002,.109,.157,.64],
  [0,-.064,0,.094,.151,.45],[0,-.028,.006,.072,.103,.16],
  [0,-.008,.012,.042,.058,.046],[0,0,.017,.01,.016,.018]].map(at),.022,lining,true)
 body(cloth,[[0,-.327,0,.125,.118],[0,-.291,-.012,.151,.156],
  [0,-.25,-.024,.139,.146],[0,seated?-.205:-.225,-.031,.104,.115]],16)
 body(dark,[[0,-.297,-.031,.142,.138],[0,-.273,-.03,.152,.149],
  [0,-.264,-.035,.149,.139]],15)
 // Small brass pin on the folded scarf.
 body(brass,[[.064,-.308,-.154,.006,.006],[.064,-.294,-.156,.014,.011],
  [.064,-.281,-.16,.008,.006]],7)
}

function standing(pattern){
 const {tube,wrap}=pattern
 for(const s of [-1,1]){
  const x=.119*s,z=-.033*s
  tube(leggings,[[x,.264,z,.068,.067],[x,.492,z-.034,.078,.083],[x*.86,.71,z,.096,.096],
   [x*.71,.942,0,.115,.122]],11)
  tube(boot,[[x,0,z-.041,.062,.126],[x,.034,z-.049,.066,.133],
   [x,.074,z-.041,.064,.122],[x,.118,z,.052,.067],[x,.18,z,.056,.064],
   [x,.295,z-.013,.072,.081],[x,.344,z-.019,.071,.077]],12,true)
  for(const y of [.135,.286]){
   const w=y<.2 ? .059 : .078
   tube(leather,[[x,y,z-.006,w,w+.011],[x,y+.032,z-.008,w+.005,w+.013]],10,true)
  }
 }
 tube(0x454137,[[0,.708,-.01,.227,.176],[0,.857,-.006,.222,.17],[0,1.053,-.022,.169,.136],
  [.007,1.275,-.034,.193,.141],[.007,1.389,-.043,.219,.122],[.006,1.454,-.049,.098,.081]],16,true)
 tube(leather,[[0,1.009,-.02,.177,.148],[0,1.077,-.02,.177,.148]],14,true)
 tube(brass,[[0,1.019,-.164,.034,.009],[0,1.064,-.164,.034,.009]],8,true)
 // The open side falls behind the forearm holding the staff.
 wrap(sage,[[-.023,.27,.064,.341,.299,.36,.68],[-.026,.416,.063,.339,.281,.34,.67],
  [-.022,.731,.052,.313,.243,.27,.91],[-.013,.942,.036,.292,.214,.21,1.15],
  [0,1.111,.005,.266,.191,.19,1.38],[.009,1.267,-.021,.261,.176,.18,1.26],
  [.014,1.377,-.042,.244,.157,.17,.38],[.009,1.437,-.051,.164,.129,.14],
  [.004,1.476,-.056,.094,.082,.19]],.063,0x87714c)
 tube(pine,[[-.17,1.348,-.047,.083],[-.219,1.108,-.072,.076],[-.18,.998,-.152,.076],
  [-.128,.974,-.192,.051]],10)
 tube(glove,[[-.147,.987,-.182,.047],[-.094,.963,-.21,.048],[-.045,.958,-.228,.025]],9)
 tube(pine,[[.147,1.353,-.032,.062],[.211,1.304,-.044,.084],[.253,1.088,-.065,.072],
  [.271,1.052,-.111,.074],[.287,1.041,-.207,.06],[.292,1.052,-.241,.043]],11)
 tube(leather,[[.285,1.041,-.193,.071],[.296,1.062,-.269,.056]])
 tube(glove,[[.292,1.056,-.256,.044],[.308,1.071,-.309,.05,.05],
  [.304,1.074,-.337,.043,.043],[.303,1.076,-.35,.026,.031]])
 for(const y of [1.045,1.066,1.087,1.108]){
  tube(glove,[[.346,y,-.318,.012],[.325,y,-.348,.013],[.291,y-.004,-.351,.011],
   [.274,y-.008,-.335,.009]],5)
 }
 tube(glove,[[.264,1.063,-.29,.022],[.26,1.1,-.312,.021],[.292,1.11,-.336,.014]],7)
 tube(0x493629,[[.336,0,-.236,.016],[.328,.414,-.27,.019],[.317,.61,-.286,.021],
  [.303,1.079,-.313,.02],[.304,1.273,-.321,.022],[.304,1.336,-.315,.027],
  [.318,1.398,-.323,.031],[.324,1.419,-.32,.016]],8,true)
 tube(0x312828,[[.336,0,-.236,.02],[.335,.067,-.242,.021]],8,true)
 tube(0x75543a,[[.307,.927,-.304,.023],[.304,1.209,-.319,.024]],8)
 for(const [x,y,z] of [[.307,.943,-.305],[.304,1.19,-.318],[.304,1.302,-.319]]){
  tube(brass,[[x,y,z,.026],[x,y+.012,z,.026]],8)
 }
 wrap(0x474938,[[.006,1.199,-.012,.304,.212,.26,.86],[.011,1.304,-.032,.31,.209,.21,.52],
  [.011,1.4,-.044,.253,.177,.13],[.004,1.463,-.051,.137,.137,.17]],.048,0x766142)
 cowl(pattern,false)
}

function sitting(pattern){
 const {tube,wrap}=pattern
 // The right shin folds underneath the left knee. Both soles touch
 // the ledge and the wrists rest on the higher of the two knees.
 tube(leggings,[[.091,.128,0,.105],[.212,.118,-.136,.106],[.307,.096,-.258,.094],
  [.272,.091,-.315,.084],[.119,.085,-.372,.067]],11)
 tube(boot,[[.188,.091,-.354,.073],[.069,.082,-.384,.062],[-.036,.055,-.394,.052]])
 tube(boot,[[-.054,0,-.406,.111,.051],[-.054,.042,-.406,.116,.059],
  [-.049,.081,-.402,.112,.06],[-.014,.108,-.389,.049,.051]],10,true)
 tube(leggings,[[-.089,.121,.021,.109],[-.136,.252,-.163,.099],[-.154,.369,-.322,.091],
  [-.13,.351,-.381,.087],[-.027,.195,-.494,.068]],11)
 tube(boot,[[-.083,.27,-.453,.074],[.038,.129,-.544,.056],[.093,.087,-.558,.051]])
 tube(leather,[[-.061,.249,-.47,.077],[-.04,.222,-.487,.075]],10)
 tube(boot,[[.098,0,-.569,.104,.052],[.098,.039,-.569,.112,.06],[.092,.076,-.563,.109,.06],
  [.075,.115,-.554,.067,.048]],10,true)
 tube(berry,[[-.007,.012,.031,.179,.149],[-.013,.117,.016,.214,.168],
  [-.019,.269,-.037,.171,.134],[-.021,.481,-.079,.181,.13],
  [-.022,.59,-.099,.195,.125],[-.023,.662,-.117,.121,.099]],14,true)
 wrap(heather,[[-.019,0,.009,.334,.259,1.92,1.76],[-.023,.042,.017,.324,.251,1.85,1.67],
  [-.03,.128,.024,.297,.218,1.64,1.57],[-.038,.221,.006,.282,.208,1.43,1.42],
  [-.038,.381,-.039,.26,.198,1.21,1.33],[-.03,.497,-.067,.248,.186,.91,1.08],
  [-.024,.591,-.097,.232,.153,.55,.48],[-.02,.663,-.113,.14,.102,.21]],.074,0x966252)
 tube(berry,[[-.156,.58,-.107,.066],[-.202,.458,-.187,.069],[-.232,.415,-.276,.07],
  [-.188,.452,-.374,.061],[-.072,.453,-.413,.047]])
 tube(glove,[[-.093,.454,-.412,.044],[-.033,.45,-.43,.042],[.008,.421,-.45,.029]])
 tube(berry,[[.132,.579,-.09,.073],[.186,.444,-.168,.07],[.222,.367,-.246,.073],
  [.174,.349,-.318,.068],[.079,.39,-.385,.052]])
 tube(glove,[[.101,.379,-.368,.047],[.041,.409,-.413,.041],[-.011,.407,-.436,.034]])
 wrap(0x653441,[[-.018,.446,-.064,.278,.23,.84,.73],[-.023,.557,-.076,.27,.199,.33,.42],
  [-.025,.616,-.099,.233,.168,.19],[-.023,.675,-.123,.139,.122,.17]],.06,0x90574c)
 cowl(pattern,true)
}

export function travellers(){
 const pair=new T.Group(),material=wool()
 pair.name='临溪旅人'
 for(const [pose,x,yaw,name] of [[standing,0,-.31,'扶杖旅人'],[sitting,1.06,-.235,'小憩旅人']]){
  const pattern=tailor()
  pose(pattern)
  const person=pattern.finish(material)
  person.name=name
  person.position.x=x
  person.rotation.y=yaw
  pair.add(person)
 }
 return pair
}
