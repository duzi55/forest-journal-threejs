import {palette} from './batches.js'
import {fir} from './brush.js'

// The original Creekside Camp colours. Keep a single unlit source for
// vertex-colour painters and the procedural ground, leaf and stone shaders.
export const moss=palette('203335 2d4738 42603a 56723d 738843 93a44f b5b764 d2c774 ebd686')
export const stone=palette('252d32 30373a 394343 4f554e 6e7060 8c8873 b2a388 cdb795 dfcba2')
export const meadowGreen=l=>fir(l).lerp(moss(l),.49)

// Display-space stops, baked into the program so level packages share
// the same pigments without a palette-row allocation or a texture read.
export function paintStop(ramp,t){
 const swatch=ramp(t).convertLinearToSRGB()
 return 'vec3('+swatch.toArray().map(v=>v.toFixed(5)).join(',')+')'
}
