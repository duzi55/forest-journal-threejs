import {laneFixture} from './lane-fixtures.js'
import {lanePaving} from './lane-paving.js'
import {limeWall} from './lime-wall.js'

// Keep the gallery and scene on the same recipes without loading the entire
// hill town when the player enters a single street.
export function lanePiece(asset,p,content){
 const mesh=asset.id==='house.lime-wall'?limeWall(p)
  :asset.id==='house.lane-paving'?lanePaving(p):laneFixture(asset.id,p)
 content.add(mesh)
}
