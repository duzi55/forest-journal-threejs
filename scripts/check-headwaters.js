// Test the actual indexed surfaces after frustum selection, including
// shelves which can occlude a perfectly valid channel in the height field.
export function checkHeadwaters(T,scene,world,require){
 const eye=new T.PerspectiveCamera(80,1,1,2000)
 eye.position.set(-80,500,-240)
 eye.lookAt(-80,0,-240)
 eye.updateMatrixWorld()
 world.animate(0,eye)
 const upper=scene.getObjectByName('银溪 · 源沟与汇流')
 const {runs,stride}=upper.userData.channels,water=upper.geometry.attributes.position
 const brook=scene.getObjectByName('银溪 · 碎光与回水')
 require(upper.material===brook.material,'Split current or light at meadow seam')
 require(runs.length===5,'Missing feeder or collector')
 const bins=new Map(),samples=[],mid=stride>>1
 const point=i=>new T.Vector3().fromBufferAttribute(water,i)
 const end=k=>point(runs[k].end-stride+mid)
 const join=point(runs[4].start+mid)
 require(end(0).equals(join)&&end(3).equals(join),'Disconnected pass outlets')
 for(const k of [1,2]){
  let shared=false
  for(let i=mid;i<runs[0].end;i+=stride)if(point(i).equals(end(k)))shared=true
  require(shared,'Disconnected tributary '+k)
 }
 const p=brook.geometry.attributes.position
 require(end(4).equals(new T.Vector3().fromBufferAttribute(p,(p.count/561-1)/2)),'Disconnected meadow')

 for(const [k,{start,end}] of runs.entries()){
  for(let j=start+(stride>>1);j<end;j+=stride){
   if(j>start+mid)require(water.getY(j)<water.getY(j-stride),'Reverse flow at '+j)
   for(const off of k===4?[0,-mid,mid]:[0]){
    const x=water.getX(j+off),y=water.getY(j+off),z=water.getZ(j+off)
    const key=Math.floor(x/4)+Math.floor(z/4)*2048
    if(!bins.has(key))bins.set(key,[])
    const q={x,y,z,k,off,h:-Infinity}
    bins.get(key).push(q);samples.push(q)
   }
  }
 }
 for(const name of ['苍岭与高坡','青岚坡地']){
  const g=scene.getObjectByName(name).geometry,p=g.attributes.position
  for(let j=0;j<g.drawRange.count;j+=3){
   const i=g.index.getX(j),a=g.index.getX(j+1),b=g.index.getX(j+2)
   const x=p.getX(i),z=p.getZ(i),u=p.getX(a),v=p.getZ(a),s=p.getX(b),t=p.getZ(b)
   if(z> -56||z< -510||x>40||x< -280)continue
   const det=(u-x)*(t-z)-(v-z)*(s-x)
   if(Math.abs(det)<1e-9)continue
   for(let m=Math.floor(Math.min(x,u,s)/4);m<=Math.floor(Math.max(x,u,s)/4);m++)
   for(let n=Math.floor(Math.min(z,v,t)/4);n<=Math.floor(Math.max(z,v,t)/4);n++){
    const list=bins.get(m+n*2048)
    if(!list)continue
    for(const q of list){
     const l=((q.x-x)*(t-z)-(q.z-z)*(s-x))/det,r=((u-x)*(q.z-z)-(v-z)*(q.x-x))/det
     if(l< -1e-5||r< -1e-5||l+r>1.00001)continue
     q.h=Math.max(q.h,p.getY(i)*(1-l-r)+p.getY(a)*l+p.getY(b)*r)
    }
   }
  }
 }
 let shallow=Infinity,deep=0,stations=0
 for(const {h,y,x,z,off} of samples){
  if(off){require(h>=y,'Open bank near '+[x,z]);continue}
  const d=y-h
  require(d>.05&&d<.85,'Blocked or suspended channel near '+[x,z,d])
  shallow=Math.min(shallow,d)
  deep=Math.max(deep,d)
  stations++
 }
 return {stations,shallow,deep}
}
