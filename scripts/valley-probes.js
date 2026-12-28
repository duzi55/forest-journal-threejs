import {land} from '../src/scenes/stump-valley/land.js'

// Keep the proof page and the numerical readback on the same ground.
export const valleyProbes=[
 [15.97,-24.17], // bank
 [13.09,-28.16], // shoulder
 [2.2,-55.1]     // clearing
].map(([x,z])=>[x,land(x,z),z])
