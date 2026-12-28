// Recover the original sky.valley static density and baked anchor transform
// without a renderer. The original valley-clouds.js is bundled in memory with
// only the CPU math, deterministic random stream and focused stubs.
import {build} from 'esbuild'
import {deflateSync} from 'node:zlib'
import {readFileSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'

const root=fileURLToPath(new URL('../../../',import.meta.url))
const project=join(root,'godot-camp')
const outPath=join(project,'gallery','valley.json')
const valleyPath=join(root,'src','environment','valley-clouds.js')

const threeStub=`
export const RGFormat=1030
export const LinearFilter=1006
export const MathUtils={
 smoothstep(x,min,max){
  if(x<=min)return 0
  if(x>=max)return 1
  x=(x-min)/(max-min)
  return x*x*(3-2*x)
 },
 clamp(value,min,max){return Math.max(min,Math.min(max,value))}
}
export class Vector3{
 constructor(x=0,y=0,z=0){this.x=x;this.y=y;this.z=z}
 set(x,y,z){this.x=x;this.y=y;this.z=z;return this}
 clone(){return new Vector3(this.x,this.y,this.z)}
 *[Symbol.iterator](){yield this.x;yield this.y;yield this.z}
 copy(v){this.x=v.x;this.y=v.y;this.z=v.z;return this}
 negate(){this.x=-this.x;this.y=-this.y;this.z=-this.z;return this}
 add(v){this.x+=v.x;this.y+=v.y;this.z+=v.z;return this}
 addScalar(s){this.x+=s;this.y+=s;this.z+=s;return this}
 addScaledVector(v,s){this.x+=v.x*s;this.y+=v.y*s;this.z+=v.z*s;return this}
 sub(v){this.x-=v.x;this.y-=v.y;this.z-=v.z;return this}
 min(v){this.x=Math.min(this.x,v.x);this.y=Math.min(this.y,v.y);this.z=Math.min(this.z,v.z);return this}
 max(v){this.x=Math.max(this.x,v.x);this.y=Math.max(this.y,v.y);this.z=Math.max(this.z,v.z);return this}
 multiplyScalar(s){this.x*=s;this.y*=s;this.z*=s;return this}
 divideScalar(s){return this.multiplyScalar(1/s)}
 divide(v){this.x/=v.x;this.y/=v.y;this.z/=v.z;return this}
 ceil(){this.x=Math.ceil(this.x);this.y=Math.ceil(this.y);this.z=Math.ceil(this.z);return this}
 length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z)}
 normalize(){const l=this.length();return l?this.divideScalar(l):this}
 lerp(v,a){this.x+=(v.x-this.x)*a;this.y+=(v.y-this.y)*a;this.z+=(v.z-this.z)*a;return this}
}
export class Data3DTexture{
 constructor(data,width,height,depth){
  this.image={data,width,height,depth}
  this.format=RGFormat
  this.magFilter=LinearFilter
  this.minFilter=LinearFilter
  this.needsUpdate=false
 }
 dispose(){}
}
`

const batchesStub=`
import {Vector3} from 'three'
let state=1
export function resetSeed(seed){state=seed>>>0}
export function r(a=0,b=1){
 state=(Math.imul(state,1664525)+1013904223)>>>0
 return a+(b-a)*(state/4294967296)
}
export const V=(x=0,y=0,z=0)=>new Vector3(x,y,z)
export const scene={add(){}}
`

const weatherStub=`
export function cloudWeather(){throw new Error('cloudWeather is not used by the offline field tool')}
`
const paintStub=`
export function cloudPaint(){throw new Error('cloudPaint is not used by the offline field tool')}
`
const trailStub=`export const trailStyles=[]\n`

const stubs={
 three:threeStub,
 batches:batchesStub,
 weather:weatherStub,
 paint:paintStub,
 trail:trailStub
}

const entry=`
import {byId} from './library/catalog.js'
import {resetSeed} from './src/materials/batches.js'
import {updrafts,body,scumble} from './src/environment/valley-clouds.js'

const defaults=byId['sky.valley'].defaults
if(!defaults)throw new Error('missing sky.valley defaults')
const params={...defaults}
if(params.seed!==7257||params.billow!==1||params.cloudSpan!==12)
 throw new Error('unexpected sky.valley defaults: '+JSON.stringify({seed:params.seed,billow:params.billow,cloudSpan:params.cloudSpan}))
resetSeed(params.seed)
const cells=updrafts(params.billow)
const field=body(cells)
const strokes=scumble(field)
export {updrafts,body,scumble,params,field,strokes}
`

async function main(){
 const result=await build({
  stdin:{contents:entry,resolveDir:root,loader:'js',sourcefile:'valley-entry.js'},
  bundle:true,write:false,format:'iife',globalName:'ValleyEntry',platform:'node',target:'node18',logLevel:'silent',
  plugins:[{
   name:'valley-focused-imports',
   setup(b){
    b.onResolve({filter:/^three$/},()=>({path:'three',namespace:'valley'}))
    b.onResolve({filter:/(^|\/)batches\.js$/},()=>({path:'batches',namespace:'valley'}))
    b.onResolve({filter:/cloud-weather\.js$/},()=>({path:'weather',namespace:'valley'}))
    b.onResolve({filter:/cloud-paint\.js$/},()=>({path:'paint',namespace:'valley'}))
    b.onResolve({filter:/trail-styles\.js$/},()=>({path:'trail',namespace:'valley'}))
    b.onResolve({filter:/valley-clouds\.js$/},()=>({path:valleyPath,namespace:'valley-source'}))
    b.onLoad({filter:/.*/,namespace:'valley'},args=>({contents:stubs[args.path],loader:'js'}))
    b.onLoad({filter:/.*/,namespace:'valley-source'},args=>({
     contents:readFileSync(args.path,'utf8')+'\nexport {updrafts,body,scumble}\n',
     loader:'js'
    }))
   }
  }]
 })
 if(!result.outputFiles||result.outputFiles.length!==1)
  throw new Error('esbuild produced no in-memory valley bundle')
 const code=result.outputFiles[0].text
 const mod=new Function(code+'\nreturn ValleyEntry')()
 const {params,field,strokes}=mod
 if(!field||!field.fog||!strokes||!strokes.anchor)
  throw new Error('original valley field did not return field and strokes')

 const w=Math.round(field.w),h=Math.round(field.h),d=Math.round(field.d)
 if(!(w>0&&h>0&&d>0))throw new Error('invalid field dimensions')
 const raw=Buffer.from(field.fog.buffer,field.fog.byteOffset,field.fog.byteLength)
 if(raw.length!==w*h*d*2)throw new Error('unexpected RG density byte length: '+raw.length)
 const packed=deflateSync(raw,{level:9})

 const pad=field.pitch*.5
 const origin=[field.lo.x-pad,field.lo.y-pad,field.lo.z-pad]
 const invSize=[field.invSize.x,field.invSize.y,field.invSize.z]

 const anchors=strokes.anchor,count=anchors.length/3
 let minX=Infinity,minY=Infinity,minZ=Infinity
 let maxX=-Infinity,maxY=-Infinity,maxZ=-Infinity
 for(let i=0;i<anchors.length;i+=3){
  const x=anchors[i],y=anchors[i+1],z=anchors[i+2]
  if(x<minX)minX=x;if(x>maxX)maxX=x
  if(y<minY)minY=y;if(y>maxY)maxY=y
  if(z<minZ)minZ=z;if(z>maxZ)maxZ=z
 }
 const scale=params.cloudSpan*1000/(maxX-minX+.112)
 const centerX=(minX+maxX)/2,centerZ=(minZ+maxZ)/2
 const translation=[-centerX*scale,(-minY+.056)*scale,-centerZ*scale]
 const first=[
  anchors[0]*scale+translation[0],
  anchors[1]*scale+translation[1],
  anchors[2]*scale+translation[2]
 ]
 const expectedFirst=[-2235.8157,2531.4185,-2411.4995]
 console.log('anchors '+count+' expected 21274')
 console.log('first '+first.map(v=>v.toFixed(4)).join(', ')+' expected '+expectedFirst.join(', '))
 if(count!==21274)throw new Error('unexpected anchor count: '+count)
 for(let i=0;i<3;i++)if(Math.abs(first[i]-expectedFirst[i])>0.0005)
  throw new Error('unexpected first baked anchor: '+first.map(v=>v.toFixed(4)).join(', '))

 const data={
  seed:params.seed,
  billow:params.billow,
  cloudSpan:params.cloudSpan,
  width:w,height:h,depth:d,dims:[w,h,d],
  origin,invSize,
  encoding:'zlib',
  density:packed.toString('base64'),
  transform:{scale,translation}
 }
 const text=JSON.stringify(data)
 writeFileSync(outPath,text)
 console.log('field '+w+'x'+h+'x'+d+' origin '+origin.map(v=>+v.toFixed(5)).join(', ')+' invSize '+invSize.map(v=>+v.toFixed(5)).join(', '))
 console.log('wrote godot-camp/gallery/valley.json '+text.length+' bytes ('+packed.length+' zlib bytes)')
}

try{await main()}catch(error){
 console.error('Valley bake failed:',error?.stack||error)
 process.exitCode=1
}
