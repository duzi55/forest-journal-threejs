import {openGrown,shelterBelt} from './trees.js'
import {snowFarm,snowTree} from '../../../library/scenes.js'
import {assemble} from '../../core/assemble.js'
import {scene} from '../../materials/batches.js'
import {treeForms} from '../../../library/models/trees.js'
import {withFoliage} from '../../../library/models/tree-foliage.js'
import {buildHouses} from '../../../library/models/hamlet/settlement.js'
import {mason,V,tint,houseDetail} from '../../../library/models/hamlet/mason.js'
import {housePaint,CHALK,OAK} from '../../materials/house-paint.js'
import {rails,wing} from '../../../library/models/hamlet/snow-farm.js'

const builders={foliage:withFoliage(treeForms),house:(a,p,c)=>buildHouses(c,a.id.slice(6),p)}
const {sin,cos}=Math
const barriers=[]
export function blocked(x,z,y){
 for(const {u,v,c,s,w,d,h} of barriers){
  const a=(x-u)*c-(z-v)*s,b=(x-u)*s+(z-v)*c
  if(Math.abs(a)<w&&Math.abs(b)<d&&y<h)return true
 }
 return false
}
function box(u,v,yaw,w,d,h){
 barriers.push({u,v,c:cos(yaw),s:sin(yaw),w:w/2+.16,d:d/2+.16,h:h+.136})
}
export function homestead(y){
 barriers.length=0
 shelterBelt(assemble('tree.spruce-ink',{height:4.6,radius:1.81,density:.57,seed:4302},builders),y)
 const {x,z,yaw,id,params}=snowFarm
 const model=assemble(id,params,builders)
 // Assemble centres the bounding box for the gallery. In the lane the
 // root and both collision boxes follow the long ridge of the farmhouse.
 model.content.position.x=model.content.position.z=0
 model.root.position.set(x,y(x,z)-.487,z)
 model.root.rotation.y=yaw
 scene.add(model.root)
 box(x,z,yaw,5.71,15.37,y(x,z)+6.37)
 box(snowTree.x,snowTree.z,0,.56,.62,y(snowTree.x,snowTree.z)+4.5)
 box(x+cos(yaw)*wing.x+sin(yaw)*wing.z,z+cos(yaw)*wing.z-sin(yaw)*wing.x,
  yaw,wing.w+.29,wing.d+.33,model.root.position.y+model.content.position.y+wing.h+wing.rise+.32)
 const walls=mason(scene,housePaint(),421,'横木院墙')
 function wall(x0,x1,z,height){
  const w=x1-x0,c=(x0+x1)*.5,b=y(c,z)-.16
  box(c,z,0,w,.39,b+height+.23)
  walls.block(c,b+height/2,z,w,height,.163,0x352f2e,OAK)
  const count=Math.ceil(w/.235)
  for(let i=0;i<count;i++){
   const h=height+walls.r(-.04,.04)
   walls.box(x0+(i+.5)*w/count,b+h/2,z+.094,w/count-.009,h,.098,tint(0x514640,walls.r(.74,1.19)))
  }
  for(let i=0;i<w;i+=2)walls.box(x0+i,b+height*.5,z+.21,.146,height+.13,.157,0x453632)
  walls.block(c,b+height+.036,z,w+.094,.128,.298,0x4c413c,OAK)
  walls.block(c,b+height+.157,z,w+.142,.127,.337,0xf4eee5,CHALK)
 }
 wall(5.89,16.2,-48.6,1.75)
 wall(-19.5,-11.46,-64.3,.81)
 walls.finish()
 const fence=mason(scene,housePaint(),167,'覆雪木栅')
 function run(x,z,yaw,n,len,buried=.685){
  box(x,z,yaw,len,.191,y(x,z)+.79)
  fence.at(x,0,z,yaw,()=>rails(fence,len,n,u=>y(x+cos(yaw)*u,z-sin(yaw)*u)-buried))
 }
 run(-1.595,-8.51,1.653,5,6.44,.574)
 run(1.63,-7.96,1.567,4,4.36)
 run(-4.00,-5.29,.032,3,4.49)
 run(4.36,-5.29,.083,3,5.52)
 run(-17,-45,.17,9,19)
 run(14.46,-32,-.372,8,16.26)
 // The taller gate heads are split planks, surrounded by lower split rails.
 for(const side of [-1,1]){
  const u=side*1.32,z=-5.24,b=y(u,z)
  box(u+side*.756,z,0,1.86,.24,b+1.01)
  fence.at(u,b-.537,z,.042*side,()=>{
   const h=side>0?1.042:1.01
   fence.cyl(V(0,-.472,0),V(.013,h,.022),.097,.079,0x423635,OAK,9)
   fence.cyl(V(.013,h,.022),V(.013,h+.041,.022),.088,.064,0xe6e5df,CHALK,9)
   for(const v of [.37,.715]){
    fence.bar(V(0,v,0),V(side*1.96,v-.084,.082),.138,.106,0x594939)
    fence.bar(V(0,v+.067,0),V(side*1.96,v-.015,.082),.151,.061,0xede7dc,CHALK)
   }
   if(side<0){
    fence.bar(V(0,.801,.036),V(-1.36,.826,.082),.094,.101,0x3b302c)
    fence.bar(V(0,.867,.036),V(-1.36,.902,.082),.124,.046,0xeee8e3,CHALK)
    fence.bar(V(.198,1.294,0),V(-.91,.419,0),.098,.134,0x604f44)
    fence.bar(V(.198,1.377,0),V(-.91,.503,0),.089,.162,0xf5ede2,CHALK)
   }else for(let i=0;i<6;i++){
    const h=fence.r(.88,1.03)
    fence.box(.176+i*.13,h*.5,-.06,.116,h,.078,tint(0x654e40,fence.r(.6,1.27)))
   }
  })
 }
 fence.finish()
 const tree=assemble(snowTree.id,snowTree.params,builders,null,true)
 openGrown(tree)
 const crown=tree.content.children.find(o=>o.userData.treePart==='crown')
 // Dormant wood remains a full caster, including the fine tips.
 crown.visible=false;crown.userData.shadowSource=false
 tree.content.position.set(0,0,0)
 tree.root.rotation.y=2.77
 tree.root.scale.set(1.37,1.022,1.16)
 tree.root.position.set(snowTree.x,y(snowTree.x,snowTree.z)-.14,snowTree.z)
 scene.add(tree.root)
 scene.traverse(({material})=>{
  if(material?.uniforms?.paintAtlas)material.defines.SNOW_LIGHT=1
 })
 return houseDetail(model.root)
}
