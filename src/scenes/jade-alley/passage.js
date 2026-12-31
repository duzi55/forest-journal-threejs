import {Group,MathUtils} from 'three'
import {mason,V} from '../../../library/models/hamlet/mason.js'
import {OAK,ROCK} from '../../materials/house-paint.js'

// The library gate is a single batch. Split it only in the walkable alley,
// before the sun pass takes its copy of the simplified caster geometry.
export function passage(root){
 const gate=root.getObjectByProperty('isMesh',true)
 const {geometry,material,userData}=gate
 const {position,paint}=geometry.attributes
 const frame=mason(gate,material,1,'门洞')
 const black=0x07090a
 // Return the jambs into the wall and continue the stone sill to the yard.
 frame.block(0,.437,-.13,1.54,.114,.258,0x494540,ROCK)
 frame.block(0,.4835,.016,1.53,.029,.032,black,OAK)
 frame.block(0,3.0185,-.113,1.53,.085,.29,black,OAK)
 const leaves=[-1,1].map(side=>{
  frame.block(side*.7345,1.737,.016,.061,2.478,.032,black,OAK)
  frame.block(side*.744,1.737,-.129,.042,2.478,.258,0x15191e,OAK)
  const hinge=new Group()
  hinge.position.x=side*.704
  gate.add(hinge)
  const panel=mason(hinge,material,1,side<0?'左扇':'右扇')
  // Replace the original solid backing with two independently moving halves.
  panel.block(side*.352,1.737,.016,.704,2.478,.032,black,OAK)
  return {hinge,panel}
 })
 frame.finish()

 // Each face in the batch has private vertices. Identify the backing by its
 // corners and the boards, stiles and brush marks by their common envelope.
 const part=new Uint8Array(position.count),ink=paint.array
 for(let i=0;i<part.length;i++){
  if(ink[i*4+3]!==OAK)continue
  const x=position.getX(i),u=Math.abs(x),y=position.getY(i),z=position.getZ(i)
  if(Math.abs(u-.765)<1e-5&&Math.abs(Math.abs(y-1.765)-1.296)<1e-5&&
    Math.abs(Math.abs(z-.016)-.016)<1e-5)part[i]=3
  else if(u>.005&&u<.709&&y>.4979&&y<2.9761&&z>.014&&z<.079)part[i]=x<0?1:2
 }
 const point=i=>V().fromBufferAttribute(position,i)
 function split(g){
  const index=g.index.array,keep=[],lod=[0,0,0]
  for(let i=0;i<index.length;i+=3){
   const a=index[i],b=index[i+1],c=index[i+2],id=part[a]
   if(!id||part[b]!==id||part[c]!==id){
    keep.push(a,b,c)
    if(g===geometry)for(let j=0;j<3;j++)if(i<userData.lod[j])lod[j]=keep.length
   }else if(g===geometry&&id!==3){
    const {panel}=leaves[id-1],k=a*4
    const color=ink[k]<<16|ink[k+1]<<8|ink[k+2]
    panel.level(i>=userData.lod[1]?2:0,()=>panel.face([point(a),point(b),point(c)],color,OAK))
   }
  }
  g.setIndex(keep)
  if(g===geometry)userData.lod=lod
 }
 split(geometry)
 split(userData.draft)
 for(const {hinge,panel} of leaves)panel.finish().position.x=-hinge.position.x
 const [left,right]=leaves.map(({hinge})=>hinge)
 return function open(t){
  const angle=MathUtils.smoothstep(t,0,1)*Math.PI*.5
  left.rotation.y=angle
  right.rotation.y=-angle
 }
}
