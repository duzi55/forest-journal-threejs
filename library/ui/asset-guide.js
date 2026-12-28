import {guideFor} from '../guides/index.js'
import {icon} from './icons.js'

export function renderGuide(root,asset){
 const {intro,reference,title,stages}=guideFor(asset)
 const symbol=asset.category==='tree'?'plant':asset.category
 root.innerHTML=`<p>${intro}</p>
  ${reference?`<small>${reference}</small>`:''}
  ${stages?`<details>
   <summary>${icon(symbol,18)}${title}<small>${stages.length} 个阶段</small>${icon('down',16)}</summary>
   <ol>${stages.map(([label,body])=>`<li><b>${label}</b><span>${body}</span></li>`).join('')}</ol>
  </details>`:''}`
 return stages
}
