// Lay thin broken impressions under each of the sixteen maple silhouettes.
// Work in the brush atlas once, before it is shared by the canopy and shadow.
import {roller} from './house-paint.js'
export function mapleWash(texture){
 const canvas=texture.image,step=canvas.width/4
 const c=canvas.getContext('2d'),r=roller(8132)
 const source=document.createElement('canvas')
 source.width=source.height=step
 const ctx=source.getContext('2d')
 for(let row=0;row<4;row++)for(let i=0;i<4;i++){
  const x=step*i,y=step*row
  ctx.clearRect(0,0,step,step)
  ctx.drawImage(canvas,x,y,step,step,0,0,step,step)
  c.save();c.translate(x,y)
  c.beginPath();c.rect(2,2,step-4,step-4);c.clip()
  c.clearRect(0,0,step,step)
  // Damp edge, irregular pools of pigment and a short dry drag.
  for(let j=0;j<12;j++){
   const a=2.4*j,b=r(4,14)
   c.globalAlpha=r(.055,.141)
   c.drawImage(source,Math.cos(a)*b,Math.sin(a)*b)
  }
  c.globalAlpha=.59;c.drawImage(source,0,0)
  for(let j=0;j<68;j++){
   const u=r(4,175),v=r(4,175),w=r(7,29)
   c.globalAlpha=r(.22,.65)
   c.drawImage(source,u,v,w,w*.76,u+r(-16,16),v+r(-17,17),w,w*.76)
  }
  c.globalCompositeOperation='source-atop'
  for(let j=0;j<44;j++){
   const grey=Math.floor(r(45,230))
   c.fillStyle='rgb('+grey+','+grey+','+grey+')'
   c.globalAlpha=r(.09,.31)
   c.beginPath()
   c.ellipse(r(16,176),r(16,176),r(5,39),r(1,14),r(-1.2,-.6),0,Math.PI*2)
   c.fill()
  }
  c.restore()
 }
 texture.needsUpdate=true
 return texture
}
