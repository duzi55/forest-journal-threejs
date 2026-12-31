import {buildHouses} from '../models/hamlet/settlement.js'
import {lanePiece} from '../models/lane.js'

export const builders={
 lane:lanePiece,
 house:(asset,params,content)=>buildHouses(content,asset.id.slice(6),params)
}
