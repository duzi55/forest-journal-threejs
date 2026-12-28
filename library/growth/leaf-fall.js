import {light} from '../../src/lighting/light.js'

const wave=i=>i*.61803398875%1
const mix=(x,y,t)=>x+(y-x)*t
const clamp=x=>Math.min(1,Math.max(0,x))
function smooth(x,a,b){
 const t=clamp((x-a)/(b-a))
 return t*t*(3-2*t)
}
// Displacement under gravity with linear drag, normalized at touchdown.
// A closed form keeps a falling leaf in the same place after a backward seek.
const travelAt=u=>u-(1-Math.exp(-5*u))*.2
const touchdown=travelAt(1)

// A brush mark represents a spray. Thin it as individual leaves separate.
// Reuse its own texture, anchor and shadow caster through the entire flight.
export function leafFall(model,crown,wood,{buds,h,dry,yellow,evergreen,key,limbs}){
 const {anchor,shape,ink,direction,leafNormal}=crown.geometry.attributes
 const {position,color}=wood.geometry.attributes
 const c=anchor.array,s=shape.array,p=position.array,d=direction.array
 const floor=-model.content.position.y-crown.position.y+.024
 const bark=color.array.slice(),rest=s.slice()
 const rooted=crown.material.defines?.ROOTED_SPRAYS
 const wind=crown.material.uniforms.windPower
 const needles=evergreen||key==='larch'
 const density=Math.min(1,780/anchor.count)
 let previous,weathered=false
 function save(){
  previous??={wood:new Float32Array(p.length),size:new Float32Array(s.length),ink:new Float32Array(ink.array.length)}
  previous.wood.set(p);previous.size.set(s);previous.ink.set(ink.array)
 }
 function dormant(season,t,i){
  if(season!=='winter'||evergreen)return false
  return !(key==='oak'&&wave(i*7)<.18-.12*t&&c[i*3+1]-floor<.68*h)
 }
 function ageWood(amount){
  if(!amount&&!weathered)return
  weathered=amount>0
  const fade=smooth(amount,.14,1)
  for(let j=1;j<bark.length;j+=3){
   color.array[j]=mix(bark[j],.27+.67*bark[j],fade)
   color.array[j+1]=bark[j+1]*(1-.24*fade)
  }
  color.needsUpdate=true
  for(const limb of limbs){
   if(!limb.fruit&&!limb.accent)continue
   const f=1-smooth(amount,limb.fruit?0:.46,limb.fruit?.32:.95)
   const j=limb.start
   for(let i=j+3;i<j+limb.bindings.length*3;i++)p[i]=mix(p[j+i%3],p[i],f)
  }
 }
 function apply(t,season,decline,transition,settled=0){
  const blend=transition?.progress??1,from=transition?.from
  if(transition){
   const q=smooth(blend,0,1)
   for(let j=0;j<p.length;j++)p[j]=mix(previous.wood[j],p[j],q)
  }
  ageWood(decline)
  if(!transition&&!decline&&(season!=='winter'||evergreen))return
  const power=wind?.value??0,beam=light.beam.value
  for(let i=0;i<buds.length;i++){
   const j=i*3,k=i*4
   if(!s[k])continue
   const rank=wave(i*13+7),turn=wave(i*23+9),tilt=wave(i*29+1)
   const bare=dormant(season,t,i)
   const height=Math.max(0,c[j+1]-floor),level=clamp(height/h)
   const exposure=clamp(.5+.5*(leafNormal.getX(i)*beam.x+leafNormal.getZ(i)*beam.z))
   // Wind and exposed spray tips advance release a little. These times
   // describe the illustration, not predicted dates or real mortality.
   // A front crosses neighbouring boughs together. Sample its phase at
   // readiness, before moving the anchor, so a seek replays the same gust.
   const ready=.24+.45*rank+.07*(1-level)-.04*exposure
   const front=ready*34-(c[j]*9+c[j+2]*3)/h-4*level
   const gust=power*(.57+.43*Math.cos(front))
   const release=ready-power*(.05+.028*Math.sin(front))
   let loss=bare?1:decline,soil=1
   if(transition){
    const wasBare=dormant(from,t,i)
    if(wasBare&&!bare){
     // Litter weathers on the ground. A *new* bud opens at the socket.
     // Never fly last autumn's leaves back up into a spring crown.
     if(decline>=release){
      // Already lost to permanent dieback. This shoot cannot resprout.
      loss=1
     }else if(blend<.32){
      loss=1;soil=1-smooth(blend,0,.32)
     }else{
      const age=blend-.26*rank
      s[k]*=smooth(age,.33,.66)
      s[k+1]*=smooth(age,.4,.74)
      d[k+1]+=.65*(1-smooth(age,.33,.74))
      const fresh=buds[i].row
      if(ink.array[j]>=fresh&&ink.array[j]<=fresh+2)ink.array[j]=mix(fresh,ink.array[j],smooth(age,.41,.74))
      else if(smooth(age,.41,.74)<turn)ink.array[j]=fresh
     }
    }else if(!wasBare){
     const q=bare?0:smooth(blend,.32*rank,.66+.34*rank)
     s[k]=mix(previous.size[k],s[k],q)
     s[k+1]=mix(previous.size[k+1],s[k+1],q)
     const old=previous.ink[j],next=ink.array[j],row=buds[i].row
     // Only blend directly inside the adjacent green-to-autumn ramp.
     // Other pigment rows in the shared atlas may belong to other species.
     ink.array[j]=Math.min(old,next)>=row&&Math.max(old,next)<=row+2?
      mix(old,next,q):q>turn?next:old
     if(bare)loss=Math.max(decline,blend)
    }
   }
   if(!loss)continue
   const duration=.115+.09*Math.sqrt(level)+.033*turn
   // When the age clock pauses, the season clock may still finish a
   // flight. Do not bring that litter back into the air on the next tick.
   let u=clamp((loss-release)/duration)
   if(release<=settled)u=1
   else if(transition&&release<=decline)u=mix(u,1,smooth(blend,0,.36))
   // Keep the original maple / larch colours while still on the tree.
   // A green summer canopy must first lose chlorophyll before shedding.
   const origin=from??season
   const autumn=origin==='autumn'||origin==='auto'&&!evergreen
   if(loss>release-.17-.07*turn&&(!autumn||u>.65))ink.array[j]=yellow
   if(loss>release-.08*tilt&&(!bare||turn<.42||u>.84))ink.array[j]=dry
   if(!u)continue
   const flutter=Math.sin(Math.PI*u),travel=travelAt(u)/touchdown
   const seed=6.2831853*turn
   const glide=Math.sqrt(level)*h*(needles?.055:.082)
   const sweep=flutter*Math.sin(seed+u*(10+6*tilt))
   const drift=power*2.3+gust*2.6
   c[j]+=glide*(travel*(Math.cos(seed)+drift)+.83*sweep+.65*gust*flutter)
   c[j+2]+=glide*(travel*(Math.sin(seed)+drift*.24)+.52*flutter*Math.cos(seed+u*11))
   c[j+1]=floor+height*(1-travel)+.025*height*flutter*flutter*Math.sin(seed+16*u)
   const flat=smooth(u,.83,1)
   const visible=wave(i*17+3)<density
   const opening=smooth(u,0,.26)
   const fraction=mix(1,visible?(needles?.24:.47)*(.67+.65*tilt):0,opening)
   const width=mix(1,(needles?.66:1)*(.69+.31*Math.cos(seed+u*(13+8*tilt))),opening)
   const retain=visible&&wave(i*19+16)<.36
   const litter=retain?soil*(t===1?1:Math.min(1,buds[i].length/(rest[k]||1))):0
   s[k]=mix(s[k]*fraction,rest[k]*(needles?.19:.27)*litter,flat)
   s[k+1]=mix(s[k+1]*fraction*width,rest[k+1]*(needles?.085:.15)*litter,flat)
   s[k+2]=mix(s[k+2]+(tilt-.5)*10*u+1.1*sweep,0,flat)
   d[k]=mix(d[k],Math.cos(seed),flat)
   d[k+1]=mix(d[k+1]+.83*sweep,0,flat)
   d[k+2]=mix(d[k+2],Math.sin(seed),flat)
   // The existing ground brush uses direction.xz as terrain slope.
   // Rooted needle sprays instead use a full 3D axis throughout.
   if(!rooted&&flat>.91){
    d[k]=d[k+2]=0
    d[k+3]=-1
    s[k+2]=seed
   }
  }
 }
 return {save,apply}
}
