import {Vector3} from 'three'
import survey from './western-pass.json'

// Compute normals after projecting into the valley. A long sliver should
// not outweigh an entire shoulder. Area weighting favours broad planes,
// while keeping a separate fan on the underside of an overhang.
export function headwall(project,points,bands,ids,rockwork){
 const first=points.length/3,normals=[]
 for(const [depth,coords,faces] of survey.cliffs){
  const positions=[],incident=[],planes=[]
  for(let i=0;i<coords.length;i+=3){
   const [x,z,y]=project(coords[i],coords[i+2],coords[i+1])
   positions.push(new Vector3(x,y,z))
   incident.push([])
  }
  for(let i=0;i<faces.length;i+=3){
   const a=positions[faces[i]],b=positions[faces[i+1]],c=positions[faces[i+2]]
   const area=b.clone().sub(a).cross(c.clone().sub(a))
   const plane={area,n:area.clone().normalize()}
   planes.push(plane)
   for(let j=i;j<i+3;j++)incident[faces[j]].push(plane)
  }
  const splits=positions.map(()=>[])
  for(const [i,v] of faces.entries()){
   const {n}=planes[Math.floor(i/3)],axis=new Vector3()
   for(const other of incident[v]){
    const dot=n.dot(other.n)
    if(dot>-.4)axis.addScaledVector(other.area,dot>.39?1:.09)
   }
   axis.normalize()
   const shared=splits[v].find(s=>axis.dot(s.axis)>.9999)
   if(shared){ids.push(shared.id);continue}
   const id=points.length/3
   splits[v].push({axis,id})
   ids.push(id)
   points.push(...positions[v].toArray())
   bands.push(3-depth/166,.48,0,0)
   rockwork.push(0,0,.08)
   normals.push(...axis.toArray())
  }
 }
 return axis=>axis.array.set(normals,first*3)
}
