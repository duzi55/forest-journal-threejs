import {creditLabel,creditDocument} from '../../library/scene-credits.js'

// Render text rather than interpolating third-party titles into HTML.
export function renderSceneCredit(root,credit){
 if(!root)return
 root.replaceChildren()
 root.hidden=!credit
 root.open=false
 if(!credit)return
 const summary=document.createElement('summary')
 summary.className='credit-label'
 summary.textContent=creditLabel(credit)
 const content=document.createElement('div')
 content.className='credit-body'
 for(const source of [credit.entrance,credit]){
  if(!source)continue
  const p=document.createElement('p')
  p.textContent=source.detail
  content.append(p)
 }
 if(credit.account){
  const account=document.createElement('p')
  account.textContent='原图水印：小红书号 '+credit.account
  content.append(account)
 }
 if(credit.url){
  const source=document.createElement('a')
  source.href=credit.url
  source.target='_blank'
  source.rel='noopener noreferrer'
  source.textContent=credit.title+' · '+credit.publisher+'（原帖）'
  content.append(source)
 }
 const note=document.createElement('p')
 note.className='credit-rights'
 note.textContent='本场景为实时三维研究与演示。署名不代表原画授权；未经许可不得将原画及高度对应的复刻用于商业发行。'
 content.append(note)
 const doc=document.createElement('a')
 doc.href=creditDocument
 doc.target='_blank'
 doc.rel='noopener noreferrer'
 doc.textContent='全部场景出处与使用边界'
 content.append(doc)
 root.append(summary,content)
}
