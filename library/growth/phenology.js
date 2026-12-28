import {palette} from '../../src/materials/batches.js'

// Shared pigments and leaf habits. Time values are illustrative, not dates.
export const spring=palette('173c31 245538 387238 539037 75ad40 94c650 aedb69 c8ed8b')
export const summer=palette('132f2a 1e4431 2d5c36 437636 5e903c 7aaa47 9cc55d b9df7b')
export const golden=palette('4b3323 775222 9e721f bf9324 e5b431 f3ce4b f7dc80 fceda5')
export const bronze=palette('392520 50312a 70412e 875234 a16740 b98056 d1a477 e2c088')
export const frosty=palette('182830 253639 314541 415b4c 566c50 78875c 9ba675 c1c688')
export const petal=palette('5a2e3c 7b4153 a3626b c67b79 e79a94 f4b8a9 f5d8bf fff2df')

const conifers=new Set(['mist-fir','pine','sun-pine','spruce','blue-spruce','fir','juniper','redwood','black-pine','windswept-pine'])
export const evergreenTree=key=>conifers.has(key)
export const oldOakLeaf=(key,rank,level,age=1)=>key==='oak'&&rank<.18-.12*age&&level<.68

// Vertical travel under gravity with linear drag, normalized at touchdown.
const travelAt=u=>u-(1-Math.exp(-5*u))*.2
const touchdown=travelAt(1)
export const descent=u=>travelAt(u)/touchdown
