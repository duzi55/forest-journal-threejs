import * as T from 'three'
import {coatSurfaces} from '../../materials/shower.js'
import {light} from '../../lighting/light.js'
import {sunFilter} from '../../lighting/sun-filter.js'
import {lowBank} from '../../environment/valley-clouds.js'
import {wind} from '../../environment/wind.js'

// Local centres, three radii and bank angle in the sky. A raised front
// and the lower broken scud overlap as the observer approaches the ridge.
export const lobes=[
 // A broad stratocumulus shelf and the rising turrets on its leading rim.
 [-65.5,7,23.3,41,9,47,.03,.39],[-67,9,-28,31,10,21,.13,.47],
 [-51.3,11,-39,17,6.6,13,.08,.33],[-46,-3.1,-28,12,6.1,14,.1,-.19],
 [-66,5.23,-61,22,5.3,15,.08,.44],[-51,11.7,-54,14,8.3,9,-.24,-.07],
 [-30,.7,10.3,25,5.2,15.5,.12,.46],[-23.3,-2.3,1.7,16,2.76,6.31,-.06,.21],
 [-14.1,5.2,11.64,11.4,3.52,5.31,.14,-.27],[-31.1,3.3,43.6,28,8.6,23,.17,.33],
 [-37,4.2,62,35,7.4,23,.037,.39],[-8,11.5,53,22,7.9,15,-.09,.16],
 // A second, higher bank recedes to the north. Leave open sky between
 // the banks. Small outliers trail downwind at different heights.
 [76,10,-28,31,12,36,-.21,.34],[69,8,-53,21,9.5,23,.11,-.4],
 [48,7.1,-17,18,8.1,18,.16,-.19],[46,-3.7,-21,11,4.14,13,.11,.22],
 [53,3.8,5.2,23,6.46,22,-.13,.19],[36.1,-4.6,2.3,17.9,4.6,6.7,-.1,.29],
 [28.3,6.2,8.91,19,4.46,6.1,.13,.23],[43.8,-1.2,22,17,6.1,12.7,-.13,.13],
 [32,-3.6,39.6,27,10.3,19,-.11,-.19],[22,2.1,69,31,10,24,-.08,.46],
 [-8.1,7.3,11.62,12.7,3.65,4.42,-.17,.15],[-10.4,-3.3,16.8,15.3,4.75,7.1,.18,.41],
 [7.9,3.17,20.68,14.3,4.81,5.32,-.07,.19],[14.1,3.5,26.4,10,6.1,8.7,.05,-.06],
 [-18,-5.1,-41,7.7,4.3,8,.15,.53],[-14.1,-4.7,-48,5.4,2.66,5,.07,.21],
 // Thin trailing shreds between the broad decks.
 [7.6,1.4,16.84,11.7,1.49,1.63,-.08,.14],
 [21.1,3.5,-20,16.2,1.52,3.43,.14,.24],
 [-20.4,3.1,-23.9,16.7,1.48,4.13,-.15,-.29],
 [27.2,.8,-11.4,13.2,3.4,6.8,-.05,.17],
 [16.8,-1.3,-1.04,9.8,1.8,3.13,.09,-.22]
]

export function overhead(world){
 const params={seed:5821,opticalDepth:1.34,cloudCover:1,cloudShade:.83}
 const root=new T.Group()
 root.name='溪谷低云'
 // The first break in the morning light falls beyond the right bend.
 // Move the whole bank, including its visible rim and its density field.
 root.position.set(-83.5,96,-28.25)
 const bank=lowBank(root,params,lobes,9.35)
 world.add(root)
 let time=0,last=0,x=0,z=0
 // Cloud drift is carried by the bank itself. At zero wind both the
 // brushwork and its projected column of moisture stand perfectly still.
 function update(seconds){
  time+=(seconds-last)*wind.value/.3
  last=seconds
  const dx=8.29*Math.sin(.024*time),dz=4.21*Math.sin(.028*time)
  root.position.x+=dx-x
  root.position.z+=dz-z
  x=dx;z=dz
  const storm=bank.brush.material.uniforms.storm?.value??0
  bank.cloud.update(seconds,null,{wind:wind.value,opticalDepth:params.opticalDepth+2.1*storm})
  root.updateMatrixWorld(true)
 }
 update(0)
 return {...bank,update}
}

export function valleySun(scene,ground,banks,weather){
 const sun=sunFilter(scene,ground.mesh.material,{
  banks,beam:light.beam,center:[0,5,-55],span:252,size:384,
  // Warm direct sun, with a cooler diffuse sky under the moving banks.
  // Wood, water, grass and rock all receive the same illuminants.
  key:[1.276,1.018,.862],ambient:[.511,.524,.561]
 })
 if(weather)coatSurfaces(sun,scene,weather)
 return sun
}
