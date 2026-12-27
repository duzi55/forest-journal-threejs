import * as T from 'three'
import {V,TAU,r,palette,scene} from '../../src/materials/batches.js'
import {leafStrokes} from '../../src/materials/leaf-strokes.js'
import {fir,autumn} from '../../src/materials/brush.js'

const {sin,cos,PI}=Math
const axis=a=>V(cos(a),0,sin(a))
// Keep the same deep pine and wine shadows as the library's two signature trees.
const tint=(ramp,stops,amount)=>{
 const accent=palette(stops)
 return t=>ramp(t).lerp(accent(t),amount)
}
const lime=tint(fir,'102932 254232 455e2e 668236 95a236 cdbb4d f2da7c',.68)
const russet=tint(autumn,'231d28 341e29 462728 693830 9d5838 c78146 ecb96e',.83)
const evergreen=tint(fir,'11272e 123832 1f5043 396847 678747 9eaf55 e4ce75',.72)
const rush=tint(fir,'162630 1a3935 264a34 537333 87992e c4bf49 f4d770',.77)
const wax=tint(fir,'172735 1b363b 244941 39655b 668a81 a7ba9f daebcc',.91)
const straw=palette('39242a 57362a 765133 996737 c59148 e7bc65 ffdd95')
const bark=palette('291e24 48302c 69402c 8c5c36 a77948 cba165 e7c483')

// One indexed batch of bent ribbons, folded leaves and tapered twigs. All
// dimensions are in metres. assemble() supplies a seed and a local origin.
function brushBatch(){
 const arrays={position:[],normal:[],color:[],cool:[],warm:[],uv:[],stroke:[]},indices=[]
 function vertex(p,n,u,v,flex,habit,tile,ramp,value){
  arrays.position.push(...p)
  arrays.normal.push(...n)
  arrays.uv.push(u,v)
  arrays.stroke.push(flex,habit,tile)
  arrays.cool.push(...ramp(value-.26))
  arrays.color.push(...ramp(value))
  arrays.warm.push(...ramp(value+.27))
 }
 function join(j,stride){
  const a=j-stride,b=a+1
  indices.push(a,b,j,j,b,j+1)
 }
 function leaf(path,a,width,ramp,tone,flex,{cup=.17,twist=0,roll=0,habit=1,folds=2,axisBias,fan,base=.27}={}){
  const tile=Math.floor(r(0,4)),side=axis(a+PI/2),last=path.length-1
  for(let i=0;i<=last;i++){
   const t=i/last,p=path[i]
   const tangent=path[Math.min(i+1,last)].clone().sub(path[Math.max(i-1,0)]).normalize()
   const across=side.clone().applyAxisAngle(tangent,roll+twist*t)
   const up=across.clone().cross(tangent).normalize()
   const w=width(t)
   for(let j=0;j<=folds;j++){
    const u=j/folds,s=2*u-1
    const v=p.clone().addScaledVector(across,s*w).addScaledVector(up,cup*w*s*s)
    const n=up.clone().addScaledVector(across,-2*cup*s)
    // The upper face of an erect blade points into the rosette. Blend
    // its two-sided shading normal towards the outside of the fan, then
    // recover the upper face as the blade arches over. Keep the fold.
    if(fan)n.addScaledVector(fan,.31+1.31*Math.max(0,tangent.y))
    if(axisBias)n.add(axisBias)
    n.normalize()
    if(i&&j<folds)join(arrays.position.length/3,folds+1)
    vertex(v,n,u,t,typeof flex==='function'?flex(t):flex,habit,tile,ramp,tone+base*(t-.5))
   }
  }
 }
 function twig(path,w,flex){
  const tile=Math.floor(r(0,4)),tone=r(.29,.51)
  for(let i=0;i<path.length;i++){
   const t=i/(path.length-1)
   for(let j=0;j<=3;j++){
    const n=axis(j*TAU/3)
    if(i&&j<3)join(arrays.position.length/3,4)
    vertex(path[i].clone().addScaledVector(n,w*(1-.91*t)),n,j/3,t,flex(t),0,tile,bark,tone+.09*t)
   }
  }
 }
 function finish(name){
  if(!indices.length)return
  const g=new T.BufferGeometry()
  for(const [k,data] of Object.entries(arrays))g.setAttribute(k,new T.Float32BufferAttribute(data,k==='uv'?2:3))
  g.setIndex(indices)
  g.computeBoundingSphere()
  g.boundingSphere.radius+=.21
  const mesh=new T.Mesh(g,leafStrokes())
  mesh.name=name
  mesh.userData.solidOccluder=true
  scene.add(mesh)
 }
 return {leaf,twig,finish}
}

// Narrow leaves rise in several unequal fans. The sword leaves belong to
// one rosette, with shorter upright inner leaves and stiffer open outer ones.
function basal(batch,{plantHeight:h,density,splay},sword){
 const phase=r(0,TAU),count=Math.round((sword?27:181)*density)
 const steps=sword?12:9
 const fans=Array.from({length:sword?1:7},(_,i)=>{
  const angle=phase+i*2.4,base=axis(angle).multiplyScalar(sword?0:h*.08*Math.sqrt(i))
  return {angle,base,scale:!i?1:r(.66,.96),tint:r(-.1,.07)}
 })
 for(let i=0;i<count;i++){
  const age=(i+.4)/count,fan=fans[i%fans.length]
  const a=phase+i*2.39996+r(-.23,.23)
  const u=axis(a),v=axis(a+PI/2)
  const base=fan.base.clone().addScaledVector(u,h*age*(sword?.103:.079))
  const length=h*fan.scale*r(.82,1.09)
  const spread=(sword?.045+.97*age**.93:.051+.81*age**.89)*length*splay
  const rise=length*(sword?1-.91*age**1.37:1-.97*age**1.18)
  const bow=length*(sword?r(.026,.147):r(.27,.45))*age**.7
  const drift=h*r(-.148,.148)*age,lean=axis(fan.angle).multiplyScalar(h*(sword?.055:.087))
  const span=h*(sword?r(.046,.082):r(.013,.025))*(.81+.19*sin(PI*age))
  const path=[]
  for(let j=0;j<=steps;j++){
   const t=j/steps
   const out=spread*t*(sword?.87+.13*t:.23+1.08*t-.31*t*t)
   const point=base.clone().addScaledVector(u,out).addScaledVector(v,drift*t*t).addScaledVector(lean,t)
   point.y+=rise*t+bow*sin(PI*t)
   path.push(point)
  }
  const dry=age>.75&&r()<(sword?.12:.27)
  const ramp=dry?straw:sword?wax:rush
  const tone=r(.391,.602)-age*.098+(sword?0:fan.tint)
  // Long, nearly parallel edges distinguish these blades from pointed lawn tufts.
  const width=t=>span*(sword?.48+.62*sin(PI*t**.83):.8+.2*sin(PI*t))*(1-.967*t**(sword?5:7))
  batch.leaf(path,a,width,ramp,tone,t=>(sword?.019:.123)*h*t*t,{
   cup:sword?.34:.21,twist:r(-.72,.75),roll:r(-.28,.27),habit:sword&&!dry?2:1,
   fan:u,folds:sword?4:2,base:sword?.177:.346
  })
 }
}

// Keep related leaves in the same colour mass. Silhouette first, then
// short strokes on the outside of each lobe and wood visible through gaps.
function shrub(batch,{plantHeight:h,density,splay},form){
 const fine=form==='lime-mound',copper=form==='copper-bush'
 const w=h*splay*(fine?1.084:copper?.88:.694)
 const count=Math.round((fine?46:copper?29:18)*density)
 const phase=r(0,TAU)
 for(let i=0;i<count;i++){
  const f=Math.sqrt((i+.5)/count),a=phase+i*2.4+r(-.25,.25),u=axis(a)
  const cluster=sin(3*a+phase)+.63*cos(5*a)
  const span=w*f*(.878+(fine?.043:.091)*cluster)*r(.86,1.1)
  const tall=h*(.824-(fine?.55:copper?.41:.26)*f*f+(fine?.048:.082)*cluster)*r(.8,1.08)
  const start=axis(a+r(-.47,.47)).multiplyScalar(span*r(.066,.32))
  const joint=axis(a+r(-.45,.45)).multiplyScalar(span*r(.46,.81))
  joint.y=tall*(fine?.33:.444)
  const end=u.clone().multiplyScalar(span).setY(tall)
  const bend=t=>.041*t*t*tall
  batch.twig([start,joint,end],h*(fine?.008:copper?.01:.015),bend)
  const mass=r(-.082,.066)+.045*cluster
  const forks=fine?5:copper?6:5
  for(let k=0;k<forks;k++){
   const t=.09+.91*(k+1)/forks
   const base=t<.5?start.clone().lerp(joint,2*t):joint.clone().lerp(end,t*2-1)
   const b=a+k*2.4+r(-.28,.28),side=axis(b)
   const tip=base.clone().addScaledVector(side,w*r(.098,.265))
   tip.y+=h*r(.03,copper?.24:.177)
   const flex=q=>bend(t)+h*.016*q
   batch.twig([base,tip],h*(fine?.004:.006),flex)
   const dry=copper&&r()<.25
   const pairs=fine?6:copper?5:4
   const shade=axis(a).multiplyScalar(f*1.34).setY(.38)
   const tint=r(-.044,.048)+mass+.14*t
   const ramp=fine?lime:copper?(r()<.096?straw:russet):evergreen
   for(let j=0;j<pairs*2;j++){
    const v=(j+.77)/(pairs*2)
    if(dry&&v>.36)break
    const ang=b+(j%2?1:-1)*r(.68,1.64)+v*1.1
    const origin=base.clone().lerp(tip,v)
    const length=h*(fine?.208:copper?.113:.165)*r(.72,1.18)*(1.16-.38*v)
    const reach=length*(fine?.92:.98)*splay
    const dy=length*(fine?r(-.14,.59):r(-.43,.67))
    const half=length*(fine?.119:copper?.215:.282)
    const dir=axis(ang)
    const path=[],steps=fine?3:copper?4:5
    for(let n=0;n<=steps;n++){
     const g=n/steps,point=origin.clone().addScaledVector(dir,g*reach)
     point.y+=g*dy+sin(g*PI)*length*(fine?.099:.19)
     path.push(point)
    }
    const width=g=>half*(.041+sin(g*PI)**.64*(.69+.64*g))
    batch.leaf(path,ang,width,ramp,(fine?.306:copper?.328:.284)+tint+r(-.044,.043)+.042*v,
     q=>flex(v)+q*length*.046,{cup:.158,folds:fine?1:2,base:.138,
      twist:r(-.52,.48),roll:r(-.62,.61),axisBias:shade})
   }
  }
 }
}

export function borderPlant({form,name},params){
 const batch=brushBatch()
 if(form==='sword-rosette'||form==='ribbon-grass')basal(batch,params,form==='sword-rosette')
 else shrub(batch,params,form)
 batch.finish(name)
}
