import {headwaters} from './headwaters.js'
import * as T from 'three'
import {scene,capture,resetSeed} from '../../materials/batches.js'
import {paint} from '../../materials/brush.js'
import {visibleIndices} from '../../core/visible-indices.js'
import {slopeLevels} from '../../environment/slope-levels.js'
import {daleSurface} from '../../environment/dale.js'
import {valleyBrook} from '../../environment/valley-brook.js'
import {rockSurfaces} from '../../environment/rock-habitat.js'
import {windSwath} from '../../environment/wind-swath.js'
import {meadowStands} from './meadow.js'
import {recipe} from '../../../library/catalog.js'
import {extent,land,waterMargin,turf,bareStone,canopy} from './land.js'

const {smoothstep:s}=T.MathUtils
const {abs,sin,cos}=Math
function verge(x,z){
 const heart=(z+18.97-.292*(x+1.393)+.15*sin(4.91*x))
 return 1-s(Math.hypot((x+1.65)/2.17,heart/1.16),.34,1.16)
}
function cover(x,z){
 const lip=waterMargin(x,z)
 if(lip<.02)return 0
 const pool=(1-s(abs(x+1.82),4.9,10.1))*(1-s(abs(z+43.37),1.1,4.5))
 const shade=canopy(x,z)
 const glade=(1-s(z,-15,-7))*s(z,-25,-19)*s(x,-6,-2)*(1-s(x,5,10))
 const tuft=s(sin(2.38*z+.91*x+.651*sin(1.85*x))+.86*cos(2.25*x-.91*z),-.83,.96)
 const fresh=.817+.161*sin(.71*x+.41*z)+.118*cos(1.18*z-.51*x)
 // Leave gaps between long wind rows. Dense crests take the
 // fine silhouette while the underlying soil joins the short rows.
 const row=sin(2.85*z-.68*x+.87*sin(1.25*x+.7*z))+.53*cos(1.67*z+1.07*x)
 const stands=(.59+.46*s(row,-.88,.71))*fresh*(1-.33*shade)*(1-.86*pool)*(1-glade*(.73-.65*tuft))
 return s(lip,.066,.49)*bareStone(x,z)*Math.min(1,stands+.91*verge(x,z))
}
// Dense sections at the two bends. Keep long, gently tilted planes in
// the distance and spend the saved vertices on the cut and gravel bar.
const sampling=[
 [[-43,43],[-23,32],[-15,17],[16,194],[38,61],[96,55]],
 [[-77,102],[-54,64],[-15,247],[15,74],[48,34]]
]
// Taller stands trace the moist bench above the short, eroded bank.
function stature(x,z){
 const line=z+.13*x+.57*sin(.62*x)+.236*cos(1.04*x)
 const ribbon=(1-s(abs(line+24.03),1.39,3.8))*s(x,3,8)*(1-s(x,19,25))
 const veil=(1-s(abs(line+25.95),.6,2.91))*s(x,5,12)*(1-s(x,21,30))
 const silhouette=1-s(abs(waterMargin(x,z)-1.19),.17,1.38)
 const clumps=s(sin(1.72*x-.46*z+.88*cos(.65*z))+.46*cos(.83*x+2.73*z),-.73,1.11)
 const fringe=s(z,-25,-18)*(1-s(z,-11,-5))*(1-s(abs(x),1.6,7.4))
 return .72+1.34*verge(x,z)+(.66+1.02*clumps)*ribbon+.47*veil+
  .39*silhouette+1.1*fringe*clumps+.29*clumps
}
export function buildGround(){
 const base=recipe('nature.dale')
 const ground=daleSurface({bounds:extent,segments:sampling,floorY:land,tone:turf,margin:waterMargin,
  cover,seed:base.params.seed,strokeScale:base.params.strokeScale,
  bands:{detail:[18,39],merge:[24,43]}})
 ground.mesh.material.defines.STREAM_BANK=1
 ground.mesh.userData.recipe=base
 scene.add(ground.mesh)
 return ground
}
// Map both banks before planting the rock shelves and the grass below them.
export function buildBanks(ground,cells=visibleIndices()){
 const water=new T.Group(),grass=new T.Group()
 water.name='银蓝山溪'
 grass.name='风痕草甸'
 scene.add(water,grass)
 water.userData.recipe=recipe('nature.valley-brook')
 grass.userData.recipe=recipe('plant.wind-swath')
 const creek=capture(water,()=>{
  resetSeed(528)
  return valleyBrook({heightAt:ground.heightAt,brush:paint(),...water.userData.recipe.params})
 })
 cells.add(creek.water,7,.54)
 const upper=headwaters(creek.water,ground)
 water.add(upper)
 cells.add(upper,26,.16)
 return {cells,water,grass,creek,chart:rockSurfaces(scene)}
}
export function swathSite(surface,bed){
 function occupied(x,z,y,h,w,lean){
  if(x< -9||x>19||z< -35||z> -8)return false
  const check=(dx,dz,limit)=>(surface(x+dx,z+dz)?.y??-Infinity)>limit
  return check(0,0,y+.016)||check(lean*h*.53,.069,y+.052)||check(0,w*.18,y+.059)
 }
 const groundCover=bed?(x,z)=>cover(x,z)*bed.cover(x,z):cover
 return {bounds:[-62,-119,69,28],tone:turf,occupied,
   cover:groundCover,
   stature:bed?(x,z)=>stature(x,z)*bed.stature(x,z):stature}
}
export function buildTerrain(ground=buildGround(),bed,banks=buildBanks(ground)){
 const {cells,water,grass,creek,chart:{surface}}=banks
 // Capture soil pigment at the toe before generating terrain levels.
 const {position,pigments}=ground.mesh.geometry.attributes
 for(let i=0;i<position.count;i++){
  const x=position.getX(i),y=position.getY(i),z=position.getZ(i)
  if(x< -14||x>19||z< -36||z> -8)continue
  const hit=surface(x,z)
  if(hit&&hit.y>y) pigments.setX(i,pigments.getX(i)-.24)
 }
 const slope=slopeLevels(ground.mesh)
 const site=swathSite(surface,bed)
 const wind=capture(grass,()=>windSwath(ground,grass.userData.recipe.params,
  site))
 capture(grass,()=>meadowStands(ground,cells,wind.ink,site.cover))
 return {ground,water,grass,creek,update(seconds,camera){
  slope(camera)
  if(grass.visible)wind(camera)
  cells.update(camera)
  if(water.visible)creek.update(seconds,camera)
 }}
}
