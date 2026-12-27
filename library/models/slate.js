import * as T from 'three'
import {light,lightGLSL} from '../../src/lighting/light.js'
import {stone,paintStop,meadowGreen} from '../../src/materials/creek-palette.js'
import {valleyLight} from '../../src/materials/valley.js'
import {facetedRock,writeRock} from '../../src/environment/rock-planes.js'
import {pigmentAtlas,rockGLSL} from '../../src/materials/gouache.js'

// Slate top at y=0. The shallow bevel and the much deeper, splayed foot
// belong to the same stone. Batches can be built with measured world cuts.
function stonePaint(){
 // A small volume supplies independent moss patches. No projection
 // direction is privileged, even where the rock turns a sharp corner.
 const size=32,data=new Uint8Array(size**3)
 let seed=994
 for(let i=0;i<data.length;i++){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  data[i]=seed>>>24
 }
 const pores=new T.Data3DTexture(data,size,size,size)
 pores.format=T.RedFormat
 pores.wrapS=pores.wrapT=pores.wrapR=T.RepeatWrapping
 pores.magFilter=T.LinearFilter
 pores.minFilter=T.LinearMipmapLinearFilter
 pores.generateMipmaps=true
 pores.needsUpdate=true
 const mat=new T.ShaderMaterial({
  uniforms:{...light,pores:{value:pores},brush:{value:pigmentAtlas(817,true)}},side:T.DoubleSide,
  vertexShader:`
   varying vec3 world,n,stone,local,localNormal;
   attribute vec3 mottling;
   void main(){
    world=(modelMatrix*vec4(position,1.)).xyz;
    local=position;
    localNormal=normal;
    stone=mottling;
    n=normalize((vec4(normalMatrix*normal,0.)*viewMatrix).xyz);
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
   }`,
  fragmentShader:`
   ${lightGLSL}
   ${rockGLSL}
   uniform sampler2D brush;
   uniform highp sampler3D pores;
   ${valleyLight}
   varying vec3 world,n,stone,local,localNormal;
   void main(){
    vec3 p=local;
    // Average small changes of slope within the same plane. Creases are
    // carried by split vertex normals, never by the triangle diagonal.
    vec3 axis=normalize(n);
    // Shading can soften a small corner. Projection must still follow
    // the actual face or the top brush runs down a vertical wall.
    vec3 plane=normalize(cross(dFdx(p),dFdy(p)));
    vec3 orient=normalize(localNormal);
    plane*=sign(dot(plane,orient));
    vec3 w=rockWeight(normalize(mix(orient,plane,.78)));
    vec2 mass=rockMark(brush,p,w,vec2(.067,.086));
    vec2 mark=rockMark(brush,p,w,vec2(.153,.191));
    vec2 fleck=rockMark(brush,p,w,vec2(.477,.553));
    float grain=.51*mark.r+.33*mass.g+.16*fleck.g;
    float weight=.26*mass.r+.24*grain+.14*mark.g+.09*fleck.r+.17*stone.x+.1*stone.y;
    float steppe=.58*weight+.14*paintStep(.475,.042,weight)+.09*paintStep(.574,.047,weight);
    vec3 shale=mix(${paintStop(stone,.07)},${paintStop(stone,.43)},smoothstep(.08,.516,steppe));
    vec3 ink=mix(shale,${paintStop(stone,.78)},smoothstep(.442,.846,steppe));
    ink+=vec3(-.037,-.01,.036);
    float seam=paintStep(.702,.061,.58*mark.r+.36*fleck.g+.06*mass.r);
    ink+=vec3(.091,.092,.089)*seam;
    float cover=stone.z*smoothstep(.29,.92,orient.y)*smoothstep(.32,.99,stone.y);
    float island=texture(pores,.064*p).r;
    float pad=texture(pores,.204*p+.23).r;
    float chips=texture(pores,.39*p-.17).r;
    float fuel=.47*island+.23*pad+.129*chips+.171*fleck.r+.414*cover;
    float moss=paintStep(.771,.016,fuel)*smoothstep(.157,.66,orient.y);
    vec3 mossInk=mix(${paintStop(meadowGreen,.217)},${paintStop(meadowGreen,.623)},.41*chips+.36*mark.r+.23*pad);
    float split=paintStep(.572,.015,.42*pad+.35*fleck.g+.23*mark.r);
    ink+=.045*(split-.129);
    ink=mix(ink,mossInk,moss);
    float sun=max(0.,dot(beam,axis));
    float shade=shadowAt(world+axis*.052);
    float gap=isOrthographic?1.:opening(world);
    float key=(1.-shade)*(.72*sun+.28*sun*sun)*gap;
    vec3 color=ink*mix(vec3(.402,.461,.672),vec3(1.147,1.106,1.096),key);
    float bounce=.626+(.421+.136*(1.-gap))*max(0.,axis.y);
    color*=mix(bounce,1.,key)*(.797+.201*stone.y);
    color+=vec3(.153,.127,.075)*key*max(0.,grain-.54);
    gl_FragColor=vec4(valleyAir(wash(color,key,0.),world),1.);
   }`
 })
 mat.addEventListener('dispose',()=>pores.dispose())
 return mat
}

export function slateBed(cuts){
 const pos=[],normals=[],tints=[],ids=[]
 for(const [x,y,z,rx,h,rz,bearing,seed,tilt=.04,lean=.13,lichens=.7,pitch=.036+.046*Math.sin(seed*.44)] of cuts){
  const c=Math.cos(bearing),s=Math.sin(bearing)
  const faces=facetedRock(seed,(u,t,v)=>{
   const dx=rx*u+lean*h*(1-t),dz=rz*v
   return new T.Vector3(x+dx*c+dz*s,y+h*(t-1)-dx*tilt-dz*pitch,z-dx*s+dz*c)
  })
  writeRock(faces,ids,({p,local},normal)=>{
   const i=pos.length/3
   pos.push(p.x,p.y,p.z)
   normals.push(normal.x,normal.y,normal.z)
   tints.push(.51+.16*Math.sin(.831*seed+2.75*local.x-1.72*local.z),local.y,lichens)
   return i
  })
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
 g.setAttribute('mottling',new T.Float32BufferAttribute(tints,3))
 g.setIndex(ids)
 const mesh=new T.Mesh(g,stonePaint())
 mesh.name='青黛岩台'
 mesh.userData.solidOccluder=true
 return mesh
}
export function slate(seed=817){
 return slateBed([[0,0,0,2.78,1.12,1.64,.072,seed,.023,.36,.85],
 [1.66,-.32,.79,1.34,.77,1.19,.29,seed+46,.27,.13,.98],
 [-1.39,-.46,1.57,1.46,.82,.61,-.114,seed+3,.07,.36,.9],
 [.29,-.75,1.84,.83,.55,.6,.23,seed+27,.26,.31,.66]])
}
