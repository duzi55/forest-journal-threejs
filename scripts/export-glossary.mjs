// A single offline field guide with exactly the same entries as the gallery.
// node scripts/export-glossary.mjs [output.html] [illustrations.zip]
import {build,transform} from 'esbuild'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {dirname} from 'node:path'
import {options} from './options.mjs'

const dst=process.argv[2]||'dist-offline/glossary.html'
const read=path=>readFileSync('library/ui/'+path,'utf8')
const data=(path,mime)=>'data:'+mime+';base64,'+readFileSync('library/ui/'+path,'base64')
const script=await build({...options,stdin:{resolveDir:process.cwd(),contents:`
 import {glossary} from './library/ui/glossary.js'
 import {icon} from './library/ui/icons.js'
 const $=s=>document.querySelector(s),query=$('#query')
 document.body.classList.add('reading-terms')
 $('#content').classList.add('glossary')
 $('.brand').href='#glossary'
 $('.brand').title='查看全部术语'
 $('#find').innerHTML=icon('search',18)
 query.placeholder='搜索术语或现象'
 query.setAttribute('aria-label',query.placeholder)
 $('#eyebrow').textContent='VISUAL GLOSSARY'
 $('h1').textContent='术语解释'
 let path=location.hash||'#glossary'
 function render(){glossary(path,query.value.trim(),true)}
 function go(hash){
  path=hash
  query.value=''
  scrollTo(0,0)
  render()
 }
 query.oninput=render
 window.onhashchange=()=>go(location.hash)
 document.addEventListener('click',e=>{
  const link=e.target.closest('a[href^="#glossary"]')
  if(!link||e.metaKey||e.ctrlKey||e.shiftKey)return
  e.preventDefault()
  const hash=link.getAttribute('href')
  if(window===window.top&&['https:','http:','file:'].includes(location.protocol)&&location.hash!==hash)location.hash=hash
  else go(hash)
 })
 document.addEventListener('keydown',e=>{
  if(e.key==='/'&&document.activeElement!==query){e.preventDefault();query.focus()}
  if(e.key==='Escape'){query.value='';query.blur();render()}
 })
 render()
`}})
const css=await transform(read('style.css')+'\n@media(max-width:700px){.top{padding-bottom:10px}}',{loader:'css',minify:true})
const html=read('page.html').replace(/<nav .*?<\/nav>/,'').replace(/<dialog.*<\/dialog>/,'')
 .replace('/*style*/',()=>css.code.replace('FOREST_FONT',data('forest.woff','font/woff')).replace('FOREST_COVER',data('cover.webp','image/webp')))
 .replace('/*app*/',()=>script.outputFiles[0].text.replace(/<\/script/gi,'<\\/script'))
mkdirSync(dirname(dst),{recursive:true})
writeFileSync(dst,html+'\n<!--\n'+read('OFL.txt').replaceAll('--','—')+'\n-->')
console.log('离线术语解释页已导出',dst)

// Optional downloads are independent SVG files. Use the same renderer and
// definitions as the interactive page, without scripts, fonts or network.
if(process.argv[3]){
 const {zipSync,strToU8}=await import('fflate')
 const bundle=await build({...options,format:'esm',stdin:{resolveDir:process.cwd(),contents:`
  export {terms} from './library/ui/glossary-terms.js'
  export {diagram} from './library/ui/glossary-diagrams.js'
 `}})
 const {terms,diagram}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'))
 const xml=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
 const archive={}
 for(const [i,t] of terms.entries()){
  const drawing=diagram(t).match(/<svg[^>]*>([\s\S]*)<\/svg>/)?.[1]
  if(!drawing)throw Error(t.name+' 缺少专属图解')
  // Break on phrases so the definitions remain readable outside the site.
  const lines=[]
  let row=''
  for(const part of t.definition.match(/[^。，；]+[。，；]?/g)??[]){
   if(row&&row.length+part.length>50){lines.push(row);row=''}
   row+=part
  }
  if(row)lines.push(row)
  const height=250+lines.length*24
  const card=`<svg xmlns="http://www.w3.org/2000/svg" width="1680" height="${height*2}" viewBox="0 0 840 ${height}" fill="#23493f" role="img" aria-labelledby="term-figure-title">
   <style>
    text{font:500 13px "PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif}
    .name{font-size:22px;font-weight:700}.en{font:16px Georgia,serif;fill:#92612b}
    .explanation{font-size:14.5px}.draw-caption{font-size:14.5px;font-weight:600}
    .note{paint-order:stroke;stroke:#f4f4ea;stroke-width:5px;stroke-linejoin:round}
   </style>
   <rect width="840" height="${height}" fill="#fcfbf7"/>
   <text x="22" y="36" class="name">${xml(t.name)}</text>
   <text x="${38+22*t.name.length}" y="35" class="en">${xml(t.english)}</text>
   <text x="818" y="34" text-anchor="end">林间集 · 术语解释</text>
   <rect x="20" y="54" width="800" height="165" rx="12" fill="#f4f4ea" stroke="#e4e5d8"/>
   <g transform="translate(20 54)" stroke-linecap="round" stroke-linejoin="round" text-anchor="middle">${drawing}</g>
   ${lines.map((s,j)=>`<text x="22" y="${249+24*j}" class="explanation">${xml(s)}</text>`).join('\n')}
  </svg>`
  archive[String(i+1).padStart(2,'0')+'-'+t.name+'.svg']=strToU8(card)
 }
 mkdirSync(dirname(process.argv[3]),{recursive:true})
 writeFileSync(process.argv[3],zipSync(archive))
 console.log('独立矢量图已导出',terms.length,process.argv[3])
}
