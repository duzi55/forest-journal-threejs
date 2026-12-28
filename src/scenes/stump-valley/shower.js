import * as T from 'three'
import {wind} from '../../environment/wind.js'
import {light} from '../../lighting/light.js'
import {showerAt,showerClock,rainAt} from '../../environment/weather.js'
import {rainChart,rainBrush} from '../../environment/precipitation.js'

export function valleyShower(scene,surface,crowns){
 const clock=showerClock()
 const chart=rainChart({west:-74,north:-132,width:384,height:440,step:.4,surface,crowns})
 const shower={value:new T.Vector3()},windPower={value:wind.value},squall={value:0}
 const uniforms={shower,rainMap:{value:chart.map},rainDomain:{value:chart.domain}}
 const strokes=rainBrush({...uniforms,windPower,sky:light.sky})
 strokes.material.addEventListener('dispose',()=>chart.map.dispose())
 scene.add(strokes)
 let lastTravel=0,extra=0
 const sample=(time,position)=>rainAt(time,position.x,position.z,chart.cover(position))
 return {...clock,sample,uniforms,windPower,squall,
  update(seconds,sun,sky){
   const state=showerAt(clock.read(seconds))
   const {time,cloud,mist,gust,travel}=state
   shower.value.set(clock.age(seconds),cloud,mist)
   squall.value=gust
   windPower.value=wind.value*(1+.72*gust*(1-wind.value))
   strokes.visible=time>17&&time<87
   // The cool fill survives below cloud. Only the beam is strongly cut.
   sun.sunControl.value.x=1-.82*cloud
   sun.sunAmbient.value.set(.511-.093*cloud,.524-.018*cloud,.561+.046*cloud)
   sky.storm.value=cloud
   extra+=(travel-lastTravel)*(1-wind.value)
   lastTravel=travel
   return seconds+extra
  }}
}
