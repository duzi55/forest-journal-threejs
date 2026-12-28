import {treeGrowth} from './trees.js'
import {plantGrowth} from './plants.js'
import {grassGrowth} from './grass.js'
import {wolfGrowth} from './wolf.js'

function bind(model,asset){
 if(asset.category==='tree')return treeGrowth(model,asset)
 if(asset.category==='animal')return wolfGrowth(model,asset)
 if(asset.category==='plant')return asset.kind==='grassland'?grassGrowth(model,asset):plantGrowth(model,asset)
 throw Error('此素材没有生长模型 '+asset.id)
}

// The stage also accepts a simple season name for a static preview.
// During playback carry the year and the lifetime in the same sample.
export function createGrowth(model,asset){
 const growth=bind(model,asset)
 return {
  set(age,state='auto'){
   if(typeof state==='string')growth.set(age,state)
   else if(state.decline>=1)growth.set(age,'auto',1)
   else growth.set(age,state.season,state.decline,state.transition,state.settled)
  },
  dispose(){growth.dispose()}
 }
}
