import {buildHouses} from '../models/hamlet/settlement.js'
import {lanePiece} from '../models/lane.js'

import {courtyardPiece} from '../models/alley.js'

import {railFence} from '../models/hamlet/snow-farm.js'
export const builders={
 railFence:(a,p,content)=>railFence(content,p.seed),
 alley:courtyardPiece,
 lane:lanePiece,
 house:(asset,params,content)=>buildHouses(content,asset.id.slice(6),params)
}
