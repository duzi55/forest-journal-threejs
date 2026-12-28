// The survey and all four springs share a vertical datum. Compress the
// lower fan into the pass behind the two spurs, preserving both outlets.
import {MathUtils} from 'three'
import {bankAt as lower} from '../../environment/valley-brook.js'
import survey from './western-pass.json'
const {smoothstep:s,lerp}=MathUtils
export function project(x,z,h){
 const a=Math.min(z,125),t=(z-a)/195
 // A resistant bed dips east across the western divide. Compress the
 // eroded rock above it in both the survey grid and the cliff mesh.
 // The highest spring is at 40 m. Every channel keeps its original grade.
 const west=s(x,-157,-106)*(1-s(x,-29,23))
 const lip=83-.135*(x+70)+.066*(z+11)
 // The spur east of the feeder descends into the saddle. Use the
 // same grade for the bedrock and its cap, clear of the source channel.
 const spur=s(x,94,131)*s(z,-24,19)*(1-s(z,52,91))
 const dip=spur*(.37+.11*s(x,135,184))*Math.max(0,h-9)
 const crest=h-.86*west*Math.max(0,h-lip)-dip
 return [lerp(.94027*x+.34043*a-142,.55*x-57,t),
  lerp(-.34043*x+.94027*a-453,-241,t),.82*crest+2+5.85*(1-s(h,0,65))]
}

// Survey the low saddle west of the snags. Both the bed and the water
// sample these sections. Only the lateral curve uses cubic interpolation.
const stations=[
 [-216,-66,3.87,1.78],[-207,-54,3.8,1.51],[-193,-50,3.72,1.56],
 [-186,-43,3.68,1.81],[-175,-42,3.61,1.51],[-164,-36,3.53,1.63],
 [-150,-38,3.42,1.52],[-141,-34,3.36,1.49],[-132,-33,3.29,1.27],
 [-124,-27,3.2,1.24],[-117,-25,3.12,1.12],[-108,-29,3,1.23],
 [-101,-27,2.92,1.02],[-95,-22,2.83,1.15],[-87,-21,2.73,.87],
 [-80,-16,2.64,.81],[-74,-15,2.54,.73],[-69,-13,2.44,.64],
 [-66,-13.1,2.38,.55],[-64,-12.81,2.28,.28]
]
export function bankAt(z){
 if(z>=-64)return lower(z)
 let k=1
 while(stations[k][0]<z)k++
 const [a,x,y,w]=stations[k-1],[b,u,v,r]=stations[k]
 const len=b-a,t=Math.max(0,(z-a)/len),d=u-x
 const [prev,p]=stations[k-2]??stations[0],[next,q]=stations[k+1]??stations[k]
 const m=(u-p)/(b-prev)*len,n=(z< -66?(q-x)/(next-a):.18)*len
 const slope=(m+t*(2*(3*d-2*m-n)+3*t*(m+n-2*d)))/len
 return {x:x+t*(m+t*(3*d-2*m-n+t*(m+n-2*d))),y:lerp(y,v,t),
  half:lerp(w,r,t)*Math.sqrt(1+.29*slope*slope),slope}
}

// Point order is [x,z,water elevation,half width]. Keep the exact shared
// stations at both confluences in the survey and at the valley junction.
const [trunk,west,east,outer]=survey.streams.map((line,i)=>line.map(([x,z,h],k)=>
 [...project(x,z,h),k===0?.5:i===0?(z>=124?1.61:z>=65?1.28:.95):i===3?1.11:.88]))
const join=[-66,-216,3.87,1.78]
trunk.push([-52,-232,4,1.53],[-61,-225,3.93,1.45],join)
outer.push([-120,-235,4.03,1.12],[-105,-236,3.99,1.22],[-90,-226,3.94,1.28],[-77,-224,3.91,1.33],join)
const meadow=[join]
for(let j=1;j<=608;j++){
 const z=-216+j*.25,{x,y,half}=bankAt(z)
 meadow.push([x,z,y,half])
}
// Round the bends in plan only. Keep every surveyed junction and use
// linear grade between stations so a curve can never introduce backflow.
function bends(line){
 const out=[line[0]]
 for(let j=1;j<line.length;j++){
  const a=line[j-1],b=line[j],pre=line[j-2]??a,post=line[j+1]??b
  const span=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1])
  const len=span(a,b),count=Math.ceil(len/2.8)
  const m=len/(len+span(a,pre)),n=len/(len+span(post,b))
  for(let k=1;k<count;k++){
   const t=k/count
   const point=a.map((v,i)=>i<2?lerp(v,b[i],t*t*(3-2*t))+
    t*(1-t)*((1-t)*m*(b[i]-pre[i])-t*n*(post[i]-v)):lerp(v,b[i],t))
   point[3]*=1+.13*Math.sin(.42*point[0]+.16*point[1])+.07*Math.sin(.69*point[1])
   out.push(point)
  }
  out.push(b)
 }
 return out
}
export const courses=[...[trunk,west,east,outer].map(bends),meadow]
