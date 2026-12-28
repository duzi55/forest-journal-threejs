import {MathUtils} from 'three'

// Dimensions are in reference pixels, not a fixed number of metres.
export const specimenBands=[[182,304],[90,148],[42,72]]

// A view offset crops an existing shot. It must not bring back individual
// blades or a new set of branches in a screenshot of part of that shot.
export function focalPixels(eye,bufferHeight){
 const view=eye.view
 const span=view?.enabled?view.height/view.fullHeight:1
 return .5*MathUtils.clamp(bufferHeight,740,1040)*eye.projectionMatrix.elements[5]*span
}

// Keep zoom useful without asking a telephoto shot to build an entire forest.
export function boundedSpan(pixels,range,start,limit){
 return range>0&&limit?Math.min(pixels,start*limit/range):pixels
}

// Ordered from fine to coarse. Each overlap is separate, so only adjacent
// levels contribute at once. A zero range is an orthographic gallery view.
export function detailLevel(pixels,bands,range=0,last=bands.length){
 let level=0
 for(let i=0;i<last;i++){
  const band=bands[i]
  const size=boundedSpan(pixels,range,band[0],band[2])
  if(size>=band[1])break
  level+=1-MathUtils.smoothstep(size,band[0],band[1])
 }
 return level
}
