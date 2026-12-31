import {buildHouses} from '../models/hamlet/settlement.js'
import {lanePiece} from '../models/lane.js'

import {courtyardPiece} from '../models/alley.js'

export const builders={
 alley:courtyardPiece,
 lane:lanePiece,
 house:(asset,params,content)=>buildHouses(content,asset.id.slice(6),params)
}
