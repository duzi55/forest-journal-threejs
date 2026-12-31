import {tiledEaves} from './court-tiles.js'
import {courtyardGate} from './court-gate.js'
import {wetAlley} from './wet-alley.js'

const parts={'house.tiled-eaves':tiledEaves,'house.courtyard-gate':courtyardGate,'house.wet-alley':wetAlley}
export function courtyardPiece(asset,p,content){
 content.add(parts[asset.id](p))
}
