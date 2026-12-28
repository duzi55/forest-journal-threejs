import {highlandTrees} from '../../presets/风格化的树/highland.js'
import {treeForms} from '../models/trees.js'
import {honeyCrown} from '../../presets/风格化的树/honey-crown.js'
import {windswept} from '../../presets/风格化的树/windswept.js'
import {withFoliage} from '../models/tree-foliage.js'

const forms={...treeForms,highland:(a,params)=>highlandTrees([{id:a.id,params,foliage:a.foliage}]),honeyCrown}
export const builders={...forms,foliage:withFoliage(forms),windswept}
