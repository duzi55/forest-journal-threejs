const $=id=>document.getElementById(id)

// One open drawer at a time, for pointer, keyboard and programmatic changes.
const drawers={motionPanel:'motionToggle',weatherPanel:'weatherToggle',tracks:'music',panel:'settings'}
function showDrawer(id=null){
 for(const [name,trigger] of Object.entries(drawers)){
  const show=name===id
  if($(name).hidden===!show)continue
  $(name).hidden=!show
  $(trigger).setAttribute('aria-expanded',String(show))
  if(name==='tracks')$(trigger).setAttribute('aria-label',show?'收起音乐播放器':'展开音乐播放器')
 }
}
export function panel(show){
 if(show||!$('panel').hidden)showDrawer(show?'panel':null)
}

export function sceneConsole(canvas,flight,day){
 const root=$('sceneConsole'),toggle=$('consoleToggle'),body=$('consoleBody')
 const sway=$('sway'),jump=$('jump')
 function closeMenus(){
  showDrawer()
  day.close()
 }
 function expand(open){
  body.hidden=!open
  toggle.setAttribute('aria-expanded',String(open))
  toggle.title=open?'收起控制台':'展开控制台'
 }
 expand(!matchMedia('(max-width: 520px)').matches)
 toggle.onclick=()=>{
  closeMenus()
  expand(body.hidden)
  if(body.hidden)canvas.focus({preventScroll:true})
 }
 for(const id of ['motionPanel','weatherPanel','tracks']){
  $(drawers[id]).onclick=()=>showDrawer($(id).hidden?id:null)
 }
 $('editLight').addEventListener('click',()=>showDrawer())
 $('closeMusic').onclick=()=>showDrawer()
 document.addEventListener('pointerdown',e=>{
  if(!root.contains(e.target))showDrawer()
 })
 document.addEventListener('keydown',e=>{
  if(e.key!=='Escape'||e.defaultPrevented)return
  const open=Object.keys(drawers).find(id=>!$(id).hidden)
  if(!open)return
  e.preventDefault()
  showDrawer()
  const target=flight.active?canvas:$(drawers[open])
  target.focus({preventScroll:true})
 })
 function act(fn){
  fn()
  showDrawer()
  canvas.focus({preventScroll:true})
 }
 $('toggleFly').onclick=()=>act(flight.toggleFly)
 $('resetFree').onclick=()=>act(flight.reset)
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 sway.checked=!reduced.matches
 flight.setSway(sway.checked)
 sway.onchange=()=>flight.setSway(sway.checked)
 function mode(flying){
  const label=flying?'飞行':'步行'
  $('compactMode').textContent=$('motionMode').textContent=label
  $('toggleFly').textContent=flying?'切换步行':'切换飞行'
  jump.textContent=flying?'↑':'跳跃'
  jump.setAttribute('aria-label',flying?'上升，连点两次落地':'跳跃，连点两次飞行')
  document.querySelector('[data-lift="-1"]').hidden=!flying
  document.querySelector('.flightHint .keys').textContent=flying?'空格或 E 上升 · Q 下降 · 双击落地':'空格跳跃 · 双击飞行 · Shift 奔跑'
  document.querySelector('.flightHint .gestures').textContent=flying?'按住箭头升降 · 连点上升落地':'摇杆推满奔跑 · 连点跳跃飞行'
 }
 return {closeMenus,mode}
}
