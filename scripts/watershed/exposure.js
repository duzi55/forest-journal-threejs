import {skyAccess as diffuse} from '../../src/scenes/stump-valley/massif-study/exposure.js'
import {appendStone} from './scarp.js'
export function skyAccess(geometry){
 diffuse(geometry)
 if(geometry.userData.strata)appendStone(geometry)
}
