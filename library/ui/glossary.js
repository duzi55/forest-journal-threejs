import {icon as I} from './icons.js'
import {terms,aliases} from './glossary-terms.js'
import {examples,photos} from './glossary-examples.js'
import {diagram,fitDiagram} from './glossary-diagrams.js'

const $=selector=>document.querySelector(selector)
const url=id=>'#glossary/'+id
const byId=new Map(terms.map(t=>[t.id,t]))
const normalize=text=>text.toLowerCase().replace(/[^\p{L}\p{N}]/gu,'')
const photo=async(image,stage)=>(await import(`./examples/${image}-${stage}.webp`)).default
const flags=['调整前','左右对照','调整后']

// Prefer direct name matches. Searching a symptom or the description of a
// case can lead to several plausible terms without changing the taxonomy.
const index=terms.map(term=>{
 const {name,english,synonyms,symptom,definition,practice,check,cases=[]}=term
 return {term,keys:[name,english,synonyms,symptom,definition,practice,check,
  ...cases.flatMap(id=>[examples[id].title,examples[id].test])].filter(Boolean).map(normalize)}
})
function search(word){
 if(!word)return terms
 const hits=[]
 for(const {term,keys} of index){
  const rank=keys.findIndex(key=>key.includes(word))
  if(rank>=0)hits.push({term,rank})
 }
 return hits.sort((a,b)=>a.rank-b.rank).map(hit=>hit.term)
}

function menu(matches,active,filtering){
 const aside=$('aside'),prev=aside.querySelector('.term-index')?.scrollTop||0
 const title=`术语目录 <small>${matches.length}</small>`
 const links=matches.map(t=>`<a href="${url(t.id)}" ${active===t?'class="sel" aria-current="location"':''}>
  <span>${t.name}</span><small lang="en">${t.english}</small></a>`).join('')
 aside.innerHTML=`<h2>${title}</h2>
  <button class="term-toggle" aria-controls="term-index" aria-expanded="false" type="button">
   ${I('list',18)}${title}<span>${active?.name||''}</span>${I('down',17)}
  </button>
  <div id="term-index" class="term-index" role="navigation" aria-label="术语目录">${links}</div>`
 const list=$('#term-index'),toggle=$('.term-toggle')
 const reveal=()=>{
  const row=list.querySelector('.sel')
  if(!row||!list.clientHeight)return
  if(row.offsetTop<list.scrollTop)list.scrollTop=row.offsetTop
  const end=row.offsetTop+row.offsetHeight
  if(end>list.scrollTop+list.clientHeight)list.scrollTop=end-list.clientHeight
 }
 const expand=open=>{
  toggle.setAttribute('aria-expanded',open)
  if(open)reveal()
 }
 list.scrollTop=filtering?0:prev
 reveal()
 toggle.disabled=!active
 toggle.onclick=()=>expand(toggle.getAttribute('aria-expanded')!=='true')
 if(filtering&&matches.length>1&&toggle.offsetHeight)expand(true)
}

function markers(selected){
 // The three original marks are relative to the source crop. Selecting a
 // mark navigates to its own term, even when a photo has several uses.
 const nearby=Object.values(examples).filter(t=>t.image===selected.image&&t.mark)
 const circles=nearby.map(t=>{
  const [x,y,w,h]=t.mark
  return `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${h}" class="${t===selected?'lit':''}"/>`
 }).join('')
 const links=nearby.map((t,i)=>{
  const [,,,,x,y]=t.mark
  return `<a style="left:${100*x/502}%;top:${100*y/193}%" href="${url(t.topic)}" aria-label="第 ${i+1} 处，${byId.get(t.topic).name}" ${t===selected?'aria-current="true"':''}>${i+1}</a>`
 }).join('')
 return `<div class="spotlight"><svg viewBox="0 0 502 193" aria-hidden="true">${circles}</svg>${links}</div>`
}
function comparison(figure,t){
 figure.innerHTML=`<div class="comparison" style="aspect-ratio:${photos[t.image].aspect}">
   <img alt="调整后，${photos[t.image].alt}"><img alt="调整前，${photos[t.image].alt}">
   <div class="split-line" hidden>
    <span>调整前</span><span>调整后</span>
    <i>${I('left',13)}${I('arrow',13)}</i>
    <input type="range" min="0" max="100" value="50" aria-label="拖动分界线，左边是调整前，右边是调整后">
   </div>
   ${t.mark?markers(t):''}
   <div class="pair-note" role="status">正在载入对照图…</div>
  </div>
  <figcaption>
   <div role="group" aria-label="画面对照">${flags.map(label=>`<button type="button">${label}</button>`).join('')}</div>
   ${t.mark?'<label><input type="checkbox" checked>标记</label>':''}
  </figcaption>
  <p class="compare-help"></p>`
 const get=s=>figure.querySelector(s)
 const [next,old]=figure.querySelectorAll('img')
 const controls=figure.querySelectorAll('button'),toggle=get('input[type=checkbox]')
 const split=get('.split-line'),range=get('input[type=range]'),hint=get('.compare-help')
 const update=()=>{
  get('.comparison').style.setProperty('--edge',range.value+'%')
  range.setAttribute('aria-valuetext','调整前占左侧 '+range.value+'%')
 }
 function select(index){
  controls.forEach((button,i)=>button.setAttribute('aria-pressed',index===i))
  split.hidden=index!==1
  old.hidden=index===2
  next.hidden=index===0
  old.style.clipPath=index===1?'inset(0 calc(100% - var(--edge)) 0 0)':''
  if(toggle){
   toggle.checked=index===0
   toggle.disabled=index!==0
   get('.spotlight').hidden=!toggle.checked
  }
  hint.textContent=index===1?'拖动分界线，或用方向键微调。':toggle?.checked?'点击图中编号，查看对应的现象和修法。':'切换前后画面，观察同一位置的变化。'
 }
 if(toggle)toggle.onchange=()=>{
  get('.spotlight').hidden=!toggle.checked
  hint.textContent=toggle.checked?'点击图中编号，查看对应的现象和修法。':'勾选标记，定位调整前的三处问题。'
 }
 controls.forEach((button,i)=>{button.onclick=()=>select(i)})
 range.oninput=update
 update()
 select(0)
 // Only load the chosen comparison. Late image loads always target their
 // original figure, even after the user has opened a different entry.
 Promise.all([photo(t.image,'before'),photo(t.image,'after')]).then(async ([before,after])=>{
  old.src=before
  next.src=after
  await Promise.all([old.decode(),next.decode()])
  get('.pair-note').hidden=true
 }).catch(()=>{get('.pair-note').textContent='对照图加载失败，请刷新后重试。'})
}

function casePanel(term,example,standalone){
 if(!example)return `<section class="term-test"><h3>怎么验证</h3><p>${term.check}</p></section>`
 const label=t=>t.sceneName+' · '+t.location
 const choices=term.cases.length===1?`<span>${label(example)}</span>`:
  `<div class="case-pick" role="group" aria-label="选择案例">${term.cases.map(id=>
   `<a href="${url(term.id)}/${id}" ${example===examples[id]?'aria-current="true"':''}>${label(examples[id])}</a>`).join('')}</div>`
 const scene=standalone?'':example.asset
  ?`<a class="scene-link" href="#asset/${example.asset}">查看素材 ${I('arrow',16)}</a>`
  :`<a class="scene-link" href="#scene/${example.scene}">进入场景 ${I('arrow',16)}</a>`
 return `<section class="case-panel">
  <div class="case-bar"><h3>案例对照</h3>${choices}${scene}</div>
  <div class="term-layout ${example.image}">
   <figure></figure>
   <div class="case-note"><h4>${example.title}</h4><p>${example.test}</p><p>${example.change}</p></div>
  </div>
 </section>`
}

export function glossary(route,query,standalone=false){
 const [,slug,choice]=route.split('/')
 const id=Object.hasOwn(aliases,slug)?aliases[slug]:slug
 const keyword=normalize(query),matches=search(keyword)
 const t=keyword?matches[0]:byId.get(id)||terms[0]
 const bar=$('.bar'),outlet=$('#entries'),reader=$('.results')
 const switching=t?.cases?.includes(choice)&&outlet.firstElementChild?.dataset.term===id
 document.title=(t?t.name+' · ':'')+'术语解释 · 林间集'
 $('#stats').textContent=keyword?'找到 '+matches.length+' 个术语':terms.length+' 个术语 · 中英对照'
 menu(matches,t,!!keyword)
 if(!switching)reader.scrollTop=0
 if(!t){
  bar.replaceChildren()
  outlet.innerHTML=`<div class="empty" role="status">${I('search',32)}<h3>没有匹配的术语</h3>试试「草尖」「横纹」或「LOD」。<br><a href="#glossary">查看全部术语</a></div>`
  return
 }
 const example=examples[t.cases?.includes(choice)?choice:t.cases?.[0]]
 bar.innerHTML=`<h2>${t.name}</h2><span lang="en">${t.english}</span>`
 outlet.innerHTML=`<article data-term="${t.id}">
  ${diagram(t)}
  <p class="term-definition">${t.definition}</p>
  <div class="term-notes">
   <section><h3>常见表现</h3><p>${t.symptom}</p></section>
   <section><h3>常用做法</h3><p>${t.practice}</p></section>
  </div>
  ${casePanel(t,example,standalone)}
  <section class="term-refs"><h3>参考资料</h3>${t.refs.map(([name,link])=>`<a href="${link}" rel="noopener noreferrer" target="_blank">${name}${I('external',15)}</a>`).join('')}</section>
  <section class="term-related"><h3>相关术语</h3>${t.related.map(id=>`<a href="${url(id)}">${byId.get(id).name}</a>`).join('')}</section>
 </article>`
 fitDiagram(outlet)
 if(example)comparison(outlet.querySelector('.term-layout figure'),example)
 if(switching&&$('.term-toggle').offsetHeight)outlet.querySelector('.case-panel').scrollIntoView({block:'start'})
}
