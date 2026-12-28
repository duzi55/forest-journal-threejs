// Adapt an unmodified Three.js build. The role and its attribute contract,
// never the position in scene.children, determine each native resource.
export function collectCamp(objects){
 const roles={}
 const solid=new Set(['Wood','Bank','Flowers','Tent'])
 function register(role,object){
  if(roles[role])throw Error('camp: duplicate '+role)
  roles[role]=object
 }
 let flames=0
 for(const o of objects){
  const a=o.geometry.attributes,d=o.userData
  if(d.treePart==='wood')register('Wood',o)
  else if(d.treePart==='crown')register('Crown',o)
  else if(d.grass)register('Grass'+o.geometry.index.count,o)
  else if(d.billboard&&o.isInstancedMesh)register('Lights',o)
  else if(d.solidOccluder&&a.emission)register('Tent',o)
  else if(a.cloudNormal)register('Cloud',o)
  else if(a.stoneDist)register('Brook',o)
  else if(a.anchor&&a.ink)register(d.fixed?'Marks':'Fringe',o)
  else if(a.flex&&a.color)register(a.flex.array.some(v=>v<0)?'Bank':'Flowers',o)
  else if(a.uv&&a.color&&o.material.uniforms?.brush)register('Rug',o)
  else if(o.material.isMeshBasicMaterial&&!o.isInstancedMesh){
   if(!flames++)register('Flame',o)
  }else throw Error('camp: unknown batch '+Object.keys(a))
 }
 if(flames!==10)throw Error('camp: unexpected flame count '+flames)
 for(const role of [...solid,'Lights','Crown','Cloud','Brook','Fringe','Marks','Rug','Grass45','Grass120','Grass255']){
  const o=roles[role]
  if(!o)throw Error('camp: missing '+role)
  const a=o.geometry.attributes
  const required=solid.has(role)?{position:3,color:3,flex:1}:
   role.startsWith('Grass')?{anchor:3,profile:4,patchData:4,blades:1}:
   role==='Brook'?{position:3,stoneDist:1,uv:2}:
   a.anchor?{anchor:3,ink:3,shape:4,direction:4}:{position:3,uv:2}
  if(role==='Crown')Object.assign(required,{leafNormal:4,radial:2})
  for(const [k,size] of Object.entries(required)){
   if(a[k]?.itemSize!==size||!a[k].count)throw Error(role+': invalid '+k)
  }
 }
 return roles
}
