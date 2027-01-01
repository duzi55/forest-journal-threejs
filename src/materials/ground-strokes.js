import * as T from 'three'
import {capture,resetSeed} from './batches.js'
import {paint} from './brush.js'
import {dryStroke} from './dry-stroke.js'

// A brush load has thickness, pigment and a tilt across its stroke. The
// physical terrain mesh and the material use the same marks in ground coordinates.
// One swatch spans 6 x 12 metres. Only the lengthwise edges wrap.
export function groundStrokes(seed,place){
 const n=768,unit=n/6
 const sheet=document.createElement('canvas')
 sheet.width=n;sheet.height=n*2
 const ctx=sheet.getContext('2d',{willReadFrequently:true})
 ctx.fillStyle='#808080'
 ctx.fillRect(0,0,n,n*2)
 const r=(a=0,b=1)=>a+(b-a)*((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const sweep=dryStroke(ctx,-3,0,unit,.019,r,true)
 // Use the same torn tips as the woodland path. Give each tile one load
 // of paint, so the bristles stay part of the raised or depressed stroke.
 const tips=capture(null,()=>{resetSeed(seed);return paint()})
 const atlas=tips.image.getContext('2d')
 atlas.globalCompositeOperation='source-atop'
 const color=(h,t,a)=>'rgb('+[h,t,a].map(x=>Math.round(128+125*x)).join(',')+')'
 for(let i=0;i<16;i++){
  const height=r(-.96,.96)
  atlas.fillStyle=color(height,r(-.97,.97),r(-.98,.98))
  atlas.fillRect(i%4*128,(i>>2)*128,128,128)
 }
 function mark(x,z,w,h,a,value,tone,tilt,opacity,split=false){
  const ink=color(value,tone,tilt),tile=!split&&r()<.37?Math.floor(r(0,16)):-1
  const start=seed
  for(const t of [z,z<6?z+12:z-12]){
   if(t<-w||t>12+w)continue
   seed=start
   if(tile<0)sweep(x,t,w,h,a,ink,opacity)
   else{
    ctx.save()
    ctx.globalAlpha=opacity
    ctx.translate((x+3)*unit,t*unit)
    ctx.rotate(a)
    ctx.drawImage(tips.image,tile%4*128,(tile>>2)*128,128,128,-w*unit*.6,-h*unit*.6,w*unit*1.2,h*unit*1.2)
    ctx.restore()
   }
  }
 }
 place(mark,r)
 tips.dispose()
 // Average each vertex footprint before displacing it. This removes sub-grid
 // spikes without losing the sharp, broken ends in the finished pigment.
 const coarse=document.createElement('canvas')
 const size=coarse.width=156
 coarse.height=size*2
 const field=coarse.getContext('2d')
 field.imageSmoothingQuality='high'
 field.drawImage(sheet,0,0,size,size*2)
 const {data}=field.getImageData(0,0,size,size*2)
 const sample=(i,j)=>data[4*((j+size*2)%(size*2)*size+i)]
 function height(u,z){
  if(Math.abs(u)>2.93)return 0
  const x=(.5+u/6)*size-.5,t=(z/12-Math.floor(z/12))*size*2-.5
  const i=Math.floor(x),j=Math.floor(t),s=x-i,v=t-j
  const a=(1-s)*sample(i,j)+s*sample(i+1,j)
  const b=(1-s)*sample(i,j+1)+s*sample(i+1,j+1)
  return ((1-v)*a+v*b-128)/128
 }
 const map=new T.CanvasTexture(sheet)
 map.flipY=false
 map.wrapT=T.RepeatWrapping
 map.anisotropy=4
 return {map,height}
}
