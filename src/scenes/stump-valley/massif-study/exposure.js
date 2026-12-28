import {BufferAttribute} from 'three'

// Estimate the part of the local sky occluded by surrounding rock.
// The samples are relative to the tangent plane, not the world horizon.
// This affects diffuse skylight only. The sun uses the live depth map.
export function skyAccess(geometry){
 const {position,normal}=geometry.attributes
 const width=geometry.userData.rowLength
 const height=position.count/width
 const access=new Float32Array(position.count).fill(1)
 const rays=[[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,-1]]
 const distances=[1,2,4,7,12,21,36]
 if(width)for(let i=0;i<access.length;i++){
  const x=position.getX(i),y=position.getY(i),z=position.getZ(i)
  if(y< -5)continue
  const a=normal.getX(i),b=normal.getY(i),c=normal.getZ(i)
  const ix=i%width,iz=Math.floor(i/width)
  let total=0
  for(const [dx,dz] of rays){
   let horizon=0
   for(const r of distances){
    const u=ix+r*dx,v=iz+r*dz
    if(u<0||u>=width||v<0||v>=height)break
    const j=u+width*v
    const l=position.getX(j)-x,m=position.getY(j)-y,n=position.getZ(j)-z
    const length=Math.sqrt(l*l+m*m+n*n)
    if(length>53)break
    const sine=(l*a+m*b+n*c)/length
    horizon=Math.max(horizon,(sine-.065)*(1-length/56))
   }
   total+=horizon
  }
  access[i]=Math.max(.27,1-1.61*total/rays.length)
 }
 geometry.setAttribute('skyAccess',new BufferAttribute(access,1))
}
