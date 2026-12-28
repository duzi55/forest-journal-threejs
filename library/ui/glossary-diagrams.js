// Vector explanations are rendered only for the active term. Both panels
// belong to one labelled SVG. The same drawing stacks vertically on narrow
// screens, keeping text and callouts legible without relying on zoom.
const ink='#23493f',pine='#385f51',slate='#536574',bone='#fffdf3',sun='#e7b356',rust='#a94927'
const box=(x,y,w,h,fill,r=0)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`
const dot=(x,y,r,fill,stroke='none')=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${stroke}"/>`
const path=(d,fill,stroke='none',w=1,dash='')=>`<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${w}" stroke-dasharray="${dash||'none'}"/>`
const line=(d,c=ink,w=1.5,dash='')=>path(d,'none',c,w,dash)
const tag=(x,y,s,fill=ink,cls='')=>`<text x="${x}" y="${y}" fill="${fill}" class="${cls}">${s}</text>`
const note=(x,y,s)=>tag(x,y,s,ink,'note')
const move=(x,y,body,scale=1,angle=0)=>`<g transform="translate(${x} ${y}) rotate(${angle}) scale(${scale})">${body}</g>`
const each=(count,fn)=>Array.from({length:count},(_,i)=>fn(i)).join('')
const rand=i=>{const n=Math.sin(i*108.572+4.54)*883.7;return n-Math.floor(n)}
function arrow(x,y,u,v,color=rust,w=2){
 const angle=Math.atan2(v-y,u-x)*180/Math.PI
 return line(`M${x} ${y}L${u} ${v}`,color,w)+move(u,v,path('M0 0L-8 -4 -7 0 -8 4Z',color),w/2,angle)
}
function callout(x,y,u,v,name){
 return line(`M${x} ${y}L${u} ${v}`,bone,3)+line(`M${x} ${y}L${u} ${v}`,ink,1.4)+dot(x,y,3.25,rust,bone)+note(u,v+4,name)
}
function gradient(id,start,end){
 return `<linearGradient id="guide-${id}" x2="0" y2="1"><stop stop-color="${start}"/><stop offset="1" stop-color="${end}"/></linearGradient>`
}
const defs=`<defs>${gradient('earth','#b8915d','#846243')}${gradient('hill','#839e70','#516e4c')}
 ${gradient('sky','#c5dcdb','#f6e8c7')}${gradient('shade','#aec0c0','#455f66')}
 <linearGradient id="guide-mask"><stop stop-color="#faf9ec"/><stop offset="1" stop-color="#323e43"/></linearGradient>
 <linearGradient id="guide-faces" x2=".78" y2=".62"><stop stop-color="#d9dfce"/><stop offset=".55" stop-color="#96aaa5"/><stop offset="1" stop-color="#506775"/></linearGradient>
 <pattern id="guide-checker" width="26" height="26" patternUnits="userSpaceOnUse"><rect width="26" height="26" fill="#c9d7c8"/><path d="M0 0H13V13H0ZM13 13H26V26H13Z" fill="#81a194"/></pattern>
 </defs>`
const paint=key=>'url(#guide-'+key+')'
const grassColors=['#4f794f','#79964b','#a2b154','#d4c667','#edcf70']
function tuft(x,y,k,seed){
 return move(x,y,each(10,i=>{
  const o=i*3-15,h=9+rand(i*2+seed)*16,c=grassColors[Math.floor(rand(i+seed)*5)]
  return path(`M${o-4} 1Q${o-3} ${-h*.45} ${o+i*.86+2} ${-h}Q${o+1} ${-h*.45} ${o+3} 0Z`,c)
 }),k)
}
function marks(x,y,n,width,height,colors,angle,seed,jitter=15){
 return each(n,i=>{
  const t=i+seed,dx=x+rand(t*3)*width,dy=y+rand(t*3+1)*height
  const piece=path('M-10 0L-5 -1.7 6 -1.2 10 0 1 1.5 -6 1Z',colors[i%colors.length])
  return move(dx,dy,piece,.38+rand(t*3+2)*.76,angle+(rand(t*7)-.5)*jitter)
 })
}
function groundSky(){
 return box(12,9,376,117,paint('sky'),8)+dot(315,29,14,'#fff1bf')+
  path('M12 62L47 47 71 51 126 32 152 48 181 44 233 64 286 46 319 50 388 25V85H12Z','#acc3b5')+
  path('M12 60Q154 30 258 69Q330 49 388 46V99H12Z','#809d80')+
  path('M12 75Q106 87 230 72T388 59V118Q388 126 380 126H20Q12 126 12 118Z',paint('hill'))
}

function intersection(mixed){
 const slope='M13 98Q81 83 142 80T262 85Q343 89 387 76'
 const wood=move(107,102,
  path('M0 4L9 -29 58 -36 160 -30 175 -35 162 -21 223 -16 197 -8 211 -5 176 2 53 5Z','#745740')+
  path('M10 -27L58 -36 160 -30 175 -35 161 -21 219 -16 182 -14 40 -13Z','#c09b66')+
  path('M17 -22L101 -28 71 -22 42 -21 29 -16 139 -19 86 -14 39 -14Z','#ebc486')+
  path('M34 -7L127 -12 114 -6 162 -4 71 -2Z','#a57d50')+
  line('M20 -9L76 -14 103 -12M97 -26L157 -26M135 -8L189 -11','#513f35',2),1,-18)
 return box(12,10,376,113,paint('sky'),7)+wood+
  path(slope+'V119Q387 126 380 126H20Q13 126 13 119Z',paint('earth'))+
  line('M20 97Q83 82 142 80T262 85Q342 89 380 77','#859957',7)+
  line('M26 110L52 106 64 109 93 103M258 112L290 108 315 111 370 104','#d0b782',2)+
  (mixed?marks(149,75,15,66,13,['#6a7742','#86914a','#afa961'],-15,18)+
   each(9,i=>tuft(112+i*15,83+rand(i)*7,.63+rand(i+5)*.53,i+12))+callout(201,77,281,101,'草色过渡'):
   line('M92 82L187 80',rust,3)+line('M192 80L122 103 106 105 109 82',bone,1.5,'4 3')+callout(160,81,92,37,'相交的边线'))
}
function blending(mixed){
 if(!mixed)return box(22,30,94,69,'#849a52',7)+marks(30,36,47,78,57,grassColors,-20,178)+
  box(157,30,86,69,paint('mask'),5)+box(284,30,94,69,slate,7)+marks(295,36,43,70,56,['#475265','#728284','#84918b'],14,64)+
  arrow(122,65,150,65)+arrow(278,65,250,65)+note(69,119,'草皮')+note(200,119,'权重图')+note(331,119,'岩石')
 return box(16,16,368,107,paint('shade'),8)+marks(215,28,63,150,86,['#44565a','#6a7879','#8b9e98'],23,47,35)+
  path('M24 16H292L270 20 278 25 240 31 264 38 229 47 206 45 213 53 179 61 201 63 162 78 190 78 176 88 128 91 149 99 97 104 118 114 83 123H24Q16 123 16 115V24Q16 16 24 16Z','#809649')+
  marks(40,25,70,123,48,grassColors,-20,44)+marks(63,52,55,152,44,['#627e48','#869a59','#74825d','#879b77'],-16,11,44)+
  each(11,i=>tuft(68+i*13,105-i*5,.58+rand(i)*.51,i+7))+callout(203,64,291,92,'交界带')
}
function field(overhang){
 if(overhang)return path('M25 126V58L70 31 124 27 141 17 218 34 282 31 316 49 303 67 241 63 197 69 164 86 176 104 282 101 379 106V126Z',paint('earth'))+
  path('M25 65V53L70 26 126 21 142 11 219 28 291 25 318 46 281 37 204 40 141 25 72 35Z','#719055')+
  line('M241 12V123',ink,1.5,'4 4')+each(3,i=>dot(241,[30,63,102][i],4.5,rust,bone))+
  callout(241,63,336,83,'同处三层')+tuft(99,25,.52,1)
 const at=(i,j)=>[42+i*30+j*19,66-i*3+j*8-41*Math.exp(-((i-4)**2+(j-2)**2)/5)]
 let out=''
 for(let j=0;j<5;j++)for(let i=0;i<8;i++){
  const p=at(i,j),q=at(i+1,j),r=at(i+1,j+1),s=at(i,j+1)
  out+=path(`M${p}L${q} ${r} ${s}Z`,['#92ac71','#a9bc78','#759560','#92ac71'][Math.max(0,Math.floor(p[1]/30))]||'#92ac71',bone,1)
 }
 const [x,y]=at(4,2)
 return out+line(`M${x} ${y}V120`,rust,2,'3 3')+dot(x,120,3.5,ink)+callout(x,y,295,24,'一个高度')
}
function smoothing(smooth){
 const ridge='M16 110L64 82 81 82 112 37 152 29 181 31 205 44 219 77 263 98 309 98 378 68'
 const round='M16 110C59 95 96 36 149 35S225 96 279 96S348 78 378 68'
 const profile=smooth?round:ridge
 return path(profile+'V126H16Z',paint('earth'))+line(profile,'#718754',6)+
  (smooth?line(ridge,rust,1.7,'4 4')+callout(220,75,306,40,'旧轮廓'):
   callout(180,31,254,20,'坡肩')+callout(262,98,312,70,'坡脚')+tuft(124,32,.68,11))
}
function stretching(repair){
 const rows=repair?3:1
 let out=''
 for(let i=0;i<9;i++){
  const x=62+i*26,c=(i%2)
  out+=path(`M${x} 42l45 -24h26l-45 24Z`,c?'#d9c999':'#8ba383')
  for(let j=0;j<rows;j++)out+=box(x,42+78*j/rows,26,78/rows,(i+j)%2?'#537c70':'#b0c6a8')
 }
 out+=path('M296 42L341 18V96L296 120Z','#576c6d')+line('M303 46L333 30M303 75L333 59M303 103L333 87','#a9bcb4',1.3)
 return out+(repair?line('M166 68H192V94H166Z','#ffd56e',3)+callout(192,81,244,81,'方格'):
  line('M166 42H192V120H166Z','#ffd56e',3)+callout(192,80,244,80,'长条'))
}

function triplex(blend){
 const face=blend?'M122 47L147 26 214 18 271 36 286 48 217 77 173 68Z':'M106 46L193 11 288 47 199 80Z'
 const left=blend?'M122 47L173 68 217 77 190 122 123 107 103 89Z':'M106 46L199 80 199 128 106 92Z'
 const right=blend?'M217 77L286 48 298 76 262 111 190 122Z':'M199 80L288 47 288 93 199 128Z'
 let out=path(face,'#d7c284',bone)+path(left,'#79a18f',bone)+path(right,'#657d90',bone)
 if(blend)return out+marks(154,33,24,90,19,['#ac9e62','#f0d298'],3,308)+marks(129,72,24,60,28,['#467964','#96b5a6'],24,36)+
  marks(230,75,17,42,22,['#475f75','#829aa1'],-24,53)+path('M177 68L215 73 247 61 226 86 193 100 201 84Z','#8d9b87')+
  callout(210,76,85,26,'按朝向混合')
 return out+each(5,i=>line(`M${126+i*15} ${40-i*6}l92 34M${120+i*16} ${92+i*5.7}v-34M${214+i*15} ${113-i*6}v-32`,'#e2ebe0',1.2))+
  arrow(81,27,140,49)+note(48,25,'顶面')+arrow(75,87,129,83)+note(47,89,'侧面')+arrow(329,88,267,79)+note(355,90,'侧面')
}
function aliasing(filtered){
 const colors=['#233f45','#faf0bf']
 const strip=(y,step,n,sample)=>each(n,i=>box(29+i*step,y,step+.12,30,sample(i)))
 // 25 periods across 32 pixels. A single point aliases to seven
 // cycles; integrating the source over each pixel reduces that contrast.
 const value=x=>Math.sin(2*Math.PI*25*x)
 const rgb=t=>{
  const k=filtered?Array.from({length:32},(_,i)=>value((t+i/32)/32)).reduce((s,v)=>s+v,0)/32:value((t+.5)/32)
  return `rgb(${119+81*k},${150+81*k},${133+52*k})`
 }
 return strip(20,6.8,50,i=>colors[i%2])+strip(81,340/32,32,rgb)+
  each(32,i=>line(`M${29+i*340/32} 80v32`,bone,.5))+
  arrow(112,55,112,75)+arrow(285,55,285,75)+note(200,69,filtered?'按范围平均':'每格只取一点')+
  line('M29 19H369V50H29ZM29 80H369V112H29Z',ink,.8)
}
function mipmap(distance){
 if(distance)return groundSky()+path('M196 57L228 57 359 126 45 126Z','#b59763')+
  path('M175 67L251 69 282 86 131 86Z','#cbad77')+
  marks(152,98,12,126,23,['#e2ca8a','#8e704d'],2,96)+
  callout(220,63,284,30,'远处小图')+callout(144,107,74,87,'近处大图')
 const sample=(x,w,label)=>{
  const y=63-w/2
  return move(x,y,box(0,0,100,100,paint('sky'),4)+dot(28,25,16,'#f6d68e')+
   path('M0 63L42 24 57 49 74 34 100 63V100H0Z','#759394')+
   path('M0 78Q31 44 100 68V100H0Z','#799952')+
   path('M66 77L78 51 90 77H85L94 88H61L72 77Z',pine)+
   path('M27 100L57 68 45 87 47 100Z','#e4c987'),w/100)+tag(x+w/2,126,label)
 }
 return sample(25,92,'128 × 128')+arrow(133,63,156,63)+sample(167,46,'64 × 64')+
  arrow(224,63,247,63)+sample(256,23,'32 × 32')+arrow(287,63,312,63)+sample(329,11.5,'16 × 16')
}
function anisotropic(filtered){
 const ellipse=(r,c,opacity)=>`<ellipse cx="195" cy="69" rx="118" ry="${r}" transform="rotate(-11 195 69)" fill="${c}" fill-opacity="${opacity}" stroke="${c}" stroke-width="1.8"/>`
 const samples=filtered?each(7,i=>dot(102+i*31,87-i*6,4.5,rust,bone)):dot(195,69,4.5,rust,bone)
 return box(16,14,368,111,paint('checker'),8)+
  (filtered?'':dot(195,69,52,'#f3e4aed9',rust))+ellipse(15,ink,.26)+samples+
  (filtered?callout(226,63,286,103,'沿长轴取样'):callout(219,115,295,98,'圆形采样'))+
  note(88,34,'覆盖范围')+line('M112 42L137 66',ink,1.4)
}
function lod(far){
 if(far)return groundSky()+path('M18 87Q70 71 132 78T286 72L369 69Q300 89 207 85T20 102Z','#c9c669')+
  path('M43 119L80 99 155 89 117 102 159 94 211 96 129 109Z','#6d864e')+
  marks(38,78,23,255,11,['#aeb856','#d8ce6f','#b4b254'],-8,201)+
  marks(54,115,12,147,9,['#738844','#7f944e','#849757'],-10,82,16)+
  path('M284 79Q292 70 299 75Q297 61 310 64Q324 53 329 68Q337 64 341 72L350 79Z','#395e45')
 return box(12,9,376,117,paint('sky'),8)+path('M12 91Q65 57 149 77T388 47V118Q388 126 380 126H20Q12 126 12 118Z',paint('hill'))+
  each(15,i=>tuft(49+i*20,89+7*Math.sin(i*.9),1.1+rand(i)*1.15,i+16))+
  each(8,i=>tuft(61+i*38,116-rand(i)*11,i%2?2.2:2.67,i+29))+
  path('M20 125L11 91 47 107 38 89 83 111 69 82 111 119 101 89 121 112 143 87 137 121 208 101 183 125Z','#48673e')
}
function flicker(filtered){
 return each(3,i=>{
  const x=30+117*i,visible=i!==1
  const color=filtered?'#9eaa70':visible?'#edcf66':'#395749'
  return move(x,0,
   tag(53,22,'第 '+(i+1)+' 帧')+box(0,31,105,53,'#395749',5)+
   each(6,j=>line(`M${16*j+8*(i%2)} 82l9 -49`,'#edcf66',4))+
   (filtered?box(40,43,24,30,'#fff2b477'):'')+line('M40 43H64V73H40Z',bone,1.6)+
   (!filtered?dot(52,58,2.4,rust,bone):'')+
   line('M40 74L32 97M64 74L74 97',slate,1,'3 3')+box(31,97,43,26,color,4)+
   tag(53,115,filtered?'稳':visible?'亮':'暗',filtered||visible?ink:bone))
 })
}
function flat(smooth){
 const faceted=!smooth
 const shell='M59 102L90 43 154 17 239 25 301 51 334 98 295 119 146 125Z'
 const faces=[['M59 102L90 43 159 70Z','#81968b'],['M90 43L154 17 159 70Z','#bdc8b6'],
  ['M154 17L239 25 159 70Z','#ece0be'],['M159 70L239 25 258 69Z','#afbaa9'],
  ['M159 70L258 69 146 125Z','#788d8a'],['M59 102L159 70 146 125Z','#9caea2'],
  ['M239 25L301 51 258 69Z','#7d908c'],['M301 51L334 98 258 69Z','#506875'],
  ['M146 125L258 69 295 119Z','#566e76']]
 return path(shell,paint('faces'))+ (faceted?faces.map(([d,c])=>path(d,c)).join(''):'')+
  (faceted?line('M90 43L159 70 258 69 334 98M154 17L159 70 146 125M239 25L258 69 295 119','#f3eee2',1.2):
   line('M90 43L159 70 258 69 334 98M154 17L159 70 146 125M239 25L258 69 295 119','#d9dfce',.9,'3 3'))+
  callout(199,70,307,19,faceted?'面与面分明':'跨面过渡')
}

function shadows(clean){
 const boulder=path('M90 97L135 62 197 53 242 76 271 103 194 121 119 115Z','#627771')+
  path('M90 97L135 62 197 53 242 76 163 94Z','#c4be89')+path('M163 94L242 76 271 103 194 121Z',slate)
 return groundSky().replace(dot(315,29,14,'#fff1bf'),'')+dot(54,28,13,'#ffe07c')+
  each(6,i=>move(54,28,line('M16 0L21 0','#b7852e',2),1,i*60))+
  arrow(88,39,132,60,'#b57a2c')+path('M125 111L216 92 339 100 371 117 178 122Z','#364f45')+boulder+
  (clean?callout(290,110,313,48,'真实投影'):
   each(7,i=>line(`M${138+i*10} ${66-i*1.8}l${i<4?19:15} ${i<4?23:14}`,'#6a6b55',3.5))+
   callout(188,73,286,25,'错误暗带'))
}
function conflict(clear){
 const plane='M62 48L197 16 333 44 205 81Z'
 const lower=move(25,clear?36:9,path(plane,'#d8a55d','#9c7139',1.2))
 const top=path(plane,'#60887f','#346453',1.2)
 if(clear)return lower+line('M62 48L87 84M333 44L358 80M205 81L230 117',slate,1.3,'4 3')+top+
  arrow(58,55,77,81)+note(74,104,'保留间隔')
 const noisy='M113 53L170 37 154 64ZM171 45L222 29 204 55ZM167 65L236 53 213 78ZM254 38L306 43 251 61ZM225 47L256 38 239 50Z'
 return move(0,15,lower+top+path(noisy,'#eeb367'))+callout(225,74,302,111,'两层交替露出')
}
function bevel(cut){
 const profile=cut?'M33 106V55L56 32H118':'M33 106V32H118'
 const front=cut?'M157 57H297V115H157Z':'M157 45H297V115H157Z'
 const side=cut?'M297 57L351 29V86L297 115Z':'M297 45L351 16V86L297 115Z'
 const top=cut?'M165 41L211 16H351L305 41Z':'M157 45L211 16H351L297 45Z'
 return path(profile+'V106Z','#c8d3c2')+line(profile,pine,3)+
  (cut?line('M33 55V32H56',slate,1.5,'3 3')+line('M33 55L56 32',rust,5):dot(33,32,4,rust))+
  note(78,116,'剖面')+
  path(front,'#859a94')+path(side,'#4a626d')+path(top,'#c7d0b6')+
  (cut?path('M165 41H305L297 57H157Z','#efbe63')+path('M305 41L351 16V29L297 57Z','#b59057'):
   line('M157 45H297L351 16',rust,2.4))+
  callout(236,cut?50:45,245,92,cut?'新增斜面':'原来的锐边')
}
function normals(weighted){
 // At the start of the bevel the two face normals are (0,-1) and
 // (1,-1)/sqrt(2). The long face has the larger influence on the right.
 const angle=weighted?.10:Math.PI/8,u=236+65*Math.sin(angle),v=85-65*Math.cos(angle)
 return path('M30 85H236L276 125H30Z','#acbcae')+path('M236 85L276 125H265L225 85Z','#deae64')+
  line('M30 85H236L276 125',pine,2.7)+line('M236 22V85L283 38',slate,1.4,'4 3')+
  arrow(95,85,95,33,pine,2)+arrow(165,85,165,33,pine,2)+arrow(236,85,u,v,rust,3.4)+
  dot(236,85,4,rust,bone)+note(130,109,'宽面')+note(338,107,'斜面')+
  line('M310 103L258 106',ink,1.5)+callout((u+236)/2,(v+85)/2,333,37,weighted?'偏向宽面':'平均方向')
}
function triangulation(fractured){
 const outline='M46 111L78 78 110 44 168 21 225 30 276 59 336 73 352 100 306 119 222 125 96 121Z'
 const right='M168 21L225 30 276 59 336 73 352 100 306 119 222 125 200 124 184 68Z'
 const cap='M78 78L110 44 168 21 184 68 146 74Z'
 const front='M78 78L146 74 184 68 200 124 222 125 96 121 46 111Z'
 const ridge='M168 21L184 68 200 124'
 const base=path(outline,'#7d908c')+path(right,'#506775')+path(front,'#a9bcb4')+
  path(cap,'#c7d0b6')+line(outline,pine,2)
 if(fractured)return base+line(ridge,bone,2.8)+line(ridge,pine,1.5)+callout(188,82,300,22,'主棱')
 const A=[84,79],B=[184,68],C=[198,122],D=[60,113],rows=4,cols=5
 const at=(u,v)=>[0,1].map(k=>Math.round(((1-u)*(1-v)*A[k]+u*(1-v)*B[k]+(1-u)*v*D[k]+u*v*C[k])*10)/10)
 let facets='',diags=''
 for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
  const p=at(i/cols,j/rows),q=at((i+1)/cols,j/rows),r=at((i+1)/cols,(j+1)/rows),s=at(i/cols,(j+1)/rows)
  const alt=(i+j)%2
  facets+=path(`M${p}L${q} ${s}Z`,alt?'#96aaa5':'#bdc8b6',bone,.7)+
   path(`M${q}L${r} ${s}Z`,alt?'#506875':'#7d908c',bone,.7)
  diags+=line(`M${q}L${s}`,bone,2.6)+line(`M${q}L${s}`,sun,1.5)
 }
 const [tx,ty]=at(.5,1.5/rows)
 return base+facets+diags+callout(tx,ty,58,24,'对角线')
}
function grain(mixed){
 const rock=path('M30 87L69 31 151 13 242 25 317 18 365 69 346 117 224 124 102 121Z','#667980')+
  path('M30 87L69 31 151 13 242 25 317 18 268 53 124 69Z','#9ba797')+
  path('M268 53L317 18 365 69 346 117 270 92Z','#415c66')+
  path('M30 87L124 69 195 101 270 92 346 117 224 124 102 121Z','#4e626d')
 const palette=['#718345','#a5a858','#6e853e','#96a355','#425d43']
 if(!mixed)return rock+'<clipPath id="guide-stone"><path d="M30 87L69 31 151 13 242 25 317 18 365 69 346 117 224 124 102 121Z"/></clipPath><g clip-path="url(#guide-stone)">'+each(8,j=>each(6,i=>{
  const x=68+i*41+rand(i+j*2)*6,y=33+j*9+rand(i+j)*6
  return move(x,y,path('M-21 0L-4 -2.2 22 0 -3 1.5Z',palette[(i+j)%5]),1.04,-12)
 }))+'</g>'+arrow(124,79,266,49,'#ffdf8c',2.8)
 return rock+path('M70 32L150 14 202 23 176 46 143 51 143 68 96 66 56 73Z','#718549')+
  marks(76,35,41,89,25,palette,-15,21,42)+marks(210,36,22,61,15,palette,-8,44,54)+
  marks(275,63,24,35,36,['#35594a','#5a7343','#73863a'],43,18,64)+
  marks(104,76,17,68,28,['#708574','#506654','#465d50'],19,65,40)+
  line('M62 78L155 69 183 85 203 94M267 68L271 92 324 110','#354d4e',1.7)
}

function weather(later){
 const x=later?80:219
 return box(15,7,370,117,paint('sky'),9)+dot(194,22,10,'#e8a744')+
  each(8,i=>move(194,22,line('M0 -12V-16','#bd8031',1.4),1,i*45))+
  box(15,98,370,28,'#e5cf80',3)+
  path(`M${x+1} 58l16 66h106l-16-66Z`,'#839594')+
  box(x+16,98,107,28,'#506548',3)+
  each(41,i=>{
   const a=22+i*8.9
   return move(a,106+rand(i)*15,path('M0 0l-4-8 4 5 5-9-2 9 5-3-3 6Z',a<x+16||a>x+123?'#fff2ad':'#839857'))
  })+each(5,i=>{
   const a=77+i*58
   return arrow(a,30,a+24,96,a>x&&a<x+115?'#536976':'#bf822e',1.9)
  })+move(x,25,path('M0 31Q-2 19 14 19Q19 3 36 12Q54-9 68 10Q82 6 87 19Q107 14 108 32Q103 39 78 36L24 39Q4 37 0 31Z','#eef3ef')+
   path('M0 30Q16 18 32 26Q47 7 62 23Q84 16 91 24L108 31Q97 40 77 37Q43 41 20 38Z','#869faf'))+
  note(x+73,84,'云影')+arrow(x+76,20,x+24,20,ink,1.7)
}

function cookie(turn){
 const k=turn?-1:1,foot=200+53*k,star=200-33*k
 return box(21,5,358,119,paint('sky'),10)+
  dot(star,20,11,'#efb44b','#bc8134')+
  each(8,i=>move(star,20,line('M0 -13V-17','#cd882a',1.8),1,i*45))+
  path(`M${star+8*k} 15L${foot+34*k} 105H${foot-34*k}L${star-8*k} 25Z`,'#fff3bf')+
  path('M25 49Q38 34 51 43Q65 23 83 41Q106 33 123 45L170 45 175 52 155 58H38Q25 58 25 49Z','#6c8699')+
  path('M225 47L258 41Q268 28 288 39Q312 23 329 39Q357 34 372 47L363 57 239 58 229 54Z','#6c8699')+
  box(21,104,358,22,'#506849',3)+box(foot-35,104,70,22,'#dbbc63')+
  each(44,i=>{
   const x=25+i*8
   return move(x,107+rand(i)*13,path('M0 0L-4 -7 1 -3 6 -12 4 -4 9 -7 4 0Z',Math.abs(x-foot)<34?'#fff2a1':'#91a060'))
  })+arrow(200,51,foot,98,'#ba6d28',2.7)+
  note(turn?298:101,85,'同一片草')+note(200,51,'云隙')
}

// Each pair explains one concept. The captions name what to look for on
// both sides and remain part of the image when it is saved or reflowed.
const drawings={
 'volumetric-cloud-shadows':[weather,'云遮住右侧，左侧有直射光','太阳方向固定，云和影子一起左移'],
 'light-cookie':[cookie,'左上方来光，亮斑落在右边','云隙不动，转动太阳，亮斑移向左边'],
 'mesh-terrain-intersection':[intersection,'木头进了土，交线却像刀切','用地色和短草打断硬边'],
 'terrain-layer-blending':[blending,'权重控制每种材质占多少','草色逐渐让位给岩面'],
 'heightfield':[field,'网格上每个位置只记一个高度','悬挑有多层表面，需补独立模型'],
 'terrain-smoothing':[smoothing,'坡肩和坡脚有清楚的转折','过度平滑，转折被磨圆'],
 'texture-stretching':[stretching,'方格在陡面上被拉长','换个方向投影，恢复方格'],
 'triplanar-mapping':[triplex,'沿三个方向分别取样','按表面朝向混合三组颜色'],
 'texture-aliasing':[aliasing,'细纹被误读成宽条纹','先做过滤，假条纹减弱'],
 'mipmapping':[mipmap,'同一张贴图预先做成几种大小','近处用大图，远处用小图'],
 'anisotropic-filtering':[anisotropic,'斜看时，像素覆盖的区域又窄又长','沿长边多取几次，细节更稳定'],
 'level-of-detail':[lod,'走近能看清成簇的草尖','远处只留明暗色带'],
 'temporal-aliasing':[flicker,'细线移动，采样点忽明忽暗','综合像素内的亮度，减少闪烁'],
 'flat-shading':[flat,'每个面单独受光，棱角分明','平滑法线，明暗跨面过渡'],
 'shadow-acne':[shadows,'受光面出现错误的自阴影','调整阴影偏移，保留真实投影'],
 'z-fighting':[conflict,'两个面挨得太近，露出杂斑','给表面明确的前后层次'],
 'bevel':[bevel,'两个面直接相接，轮廓锐利','切出窄斜面，让边缘接住光'],
 'weighted-normals':[normals,'两面等权，小斜面拉偏法线','宽面权重大，受光更平整'],
 'texture-directionality':[grain,'笔触齐刷刷朝一个方向','笔触顺着岩面转折，长短有别'],
 'triangulation-artifacts':[triangulation,'网格对角线露出成排三角形','平滑小折角，保留岩体主棱']
}

export function diagram(term){
 const entry=drawings[term.id]
 if(!entry)return ''
 const [draw,left,right]=entry
 const panel=(body,label)=>body+tag(200,150,label,ink,'draw-caption')
 return `<figure class="term-picture">
  <svg xmlns="http://www.w3.org/2000/svg" role="img" aria-labelledby="term-figure-title" data-diagram="${term.id}" viewBox="0 0 800 165">
   <title id="term-figure-title">${term.name}图解。${left}。${right}。</title>
   ${defs}
   <g>${panel(draw(false),left)}</g>
   <path class="draw-rule" d="M400 15V150" stroke="#d7dcca"/>
   <g class="draw-next" transform="translate(400 0)">${panel(draw(true),right)}</g>
  </svg>
 </figure>`
}

function arrange(root){
 const svg=root.querySelector('[data-diagram]')
 if(!svg)return
 const narrow=root.clientWidth<650
 svg.setAttribute('viewBox',narrow?'0 0 400 330':'0 0 800 165')
 svg.querySelector('.draw-rule').setAttribute('d',narrow?'M21 165H379':'M400 15V150')
 svg.querySelector('.draw-next').setAttribute('transform',narrow?'translate(0 165)':'translate(400 0)')
}
let resize
export function fitDiagram(root){
 arrange(root)
 resize??=new ResizeObserver(entries=>entries.forEach(entry=>arrange(entry.target)))
 resize.observe(root)
}
