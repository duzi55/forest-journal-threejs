import {wind} from '../environment/wind.js'
import {byId} from '../../library/catalog.js'
import {audioAsset} from '../../library/music.js'

const track=byId['music.snow-wind']
const key='grove.v1.snowWind'

// Wind is a looping ambience, independent of the selected score. Release
// it with this scene, including when the gallery reuses its player.
export function winterControls(request,now,resume){
 const $=id=>document.getElementById(id)
 const panel=$('snowPanel'),levels=[...$('snowLevel').children]
 const toggle=$('winterSound'),slider=$('winterVolume')
 let weather,clip,blocked=false,quiet=false,enabled=true
 try{
  const saved=JSON.parse(localStorage.getItem(key))
  if(saved){enabled=saved.on!==false;slider.value=saved.volume}
 }catch{}
 function sync(save=false){
  toggle.setAttribute('aria-pressed',String(enabled))
  $('winterLevel').textContent=slider.value+'%'
  levels.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===weather.choice)))
  if(save)try{localStorage.setItem(key,JSON.stringify({on:enabled,volume:slider.value}))}catch{}
 }
 function mix(){
  if(!clip)return
  const {element:a}=clip
  const gain=.28+.28*wind.value+.44*weather.squall.value
  a.volume=Number(slider.value)/100*gain
  if(!enabled||quiet||document.hidden||slider.value==='0'){
   if(!a.paused)a.pause()
  }else if(a.paused&&!a.error&&!blocked){
   a.play().catch(error=>{
    if(clip?.element===a&&error.name==='NotAllowedError')blocked=true
   })
  }
 }
 function retry(){
  if(blocked){blocked=false;mix()}
 }
 for(const event of ['click','keydown'])document.addEventListener(event,retry)
 document.addEventListener('visibilitychange',mix)
 toggle.onclick=()=>{
  enabled=!enabled
  if(enabled&&slider.value==='0')slider.value=slider.defaultValue
  sync(true);mix()
 }
 slider.oninput=()=>{enabled=slider.value!=='0';sync(true);mix()}
 levels.forEach((b,i)=>b.onclick=()=>{
  weather.set(now(),i)
  sync()
  resume()
  request()
 })
 return {
  attach(control){
   if(clip){clip.dispose();clip.element.remove();clip=null}
   weather=control
   panel.hidden=!control
   $('snowIcon').toggleAttribute('hidden',!control)
   if(!control)return
   blocked=quiet=false
   sync()
   clip=audioAsset(track)
   clip.element.loop=true
   panel.appendChild(clip.element)
  },
  update(paused,recording){
   if(!clip)return
   quiet=paused||recording
   mix()
  },
  quiet(){quiet=true;mix()}
 }
}
