import {highlandTrees} from '../../presets/风格化的树/highland.js'
import {treeForms} from '../models/trees.js'
import {honeyCrown} from '../../presets/风格化的树/honey-crown.js'

export const builders={...treeForms,highland:(a,params)=>highlandTrees([{id:a.id,params}]),honeyCrown}
