import {Group} from 'three'
import {mason,V,tint} from './hamlet/mason.js'
import {OAK,ROCK} from '../../src/materials/house-paint.js'
import {greyRoof,tilePaint} from './court-tiles.js'

const lacquer=0x11161b,ebony=0x202428
export function courtyardGate({seed=123}={}){
 const root=new Group(),m=mason(root,tilePaint(),seed,'乌木院门')
 const {bar,block,brick,rod,level,r,pick,face}=m
 // Two worn stone treads. The second runs under the timber sill.
 for(const [h,w,d] of [[.19,2.087,1],[.38,1.908,.613]]){
  block(0,h-.119,d*.488,w-.034,.142,d*.976,0x727572,ROCK)
  brick(0,h-.026,d*.5,w,.052,d,0x99988e,ROCK,.052)
 }
 block(0,.437,.131,1.54,.114,.264,0x494540,ROCK)
 block(0,1.765,.016,1.53,2.592,.032,0x07090a,OAK)
 for(const s of [-1,1]){
  const x=s*.803
  brick(x,.521,.166,.262,.284,.337,0x737671,ROCK,.031)
  brick(x,.692,.166,.228,.064,.308,0x898881,ROCK,.05)
  block(x,1.917,.128,.187,2.424,.251,ebony,OAK)
  block(s*.716,1.761,.076,.039,2.527,.149,0x111418,OAK)
  // Wide vertical boards retain a thin exposed seam at the meeting stiles.
  for(let j=0;j<5;j++){
   const u=s*(.075+j*.141),z=r(.055,.063)
   const col=tint(pick([0x08101b,0x0e121a,0x0b0e13,0x101821]),r(.84,1.13))
   block(u,1.737,z-.02,.138,2.478,.04,col,OAK)
   level(2,()=>{
    for(let k=0;k<16;k++){
     const a=u+r(-.063,.063),b=r(.511,2.865),h=Math.min(2.96-b,.025+r()**2*.375)
     face([V(a,b,z+.001),V(a+r(.001,.006),b+h*.37,z+.001),
      V(a+r(-.005,.005),b+h,z+.001)],tint(col,r()<.56?.65:1.83),OAK)
    }
   })
  }
  block(s*.027,1.737,.069,.043,2.478,.018,0x10161b,OAK)
  // Stepped timber corbels carry the eaves purlin beyond the posts.
  block(x,3.047,.242,.215,.114,.479,ebony,OAK)
  block(x,3.14,.352,.266,.112,.705,0x303639,OAK)
  bar(V(x,2.692,.195),V(x,3.069,.58),.095,.132,0x27282a,OAK)
  bar(V(x,2.808,.191),V(x-s*.292,3.008,.191),.087,.113,ebony,OAK)
  block(x,3.217,.438,.325,.072,.871,ebony,OAK)
 }
 block(0,3.023,.105,1.913,.136,.207,lacquer,OAK)
 block(0,3.132,.111,1.963,.095,.216,0x2e3033,OAK)
 block(0,3.229,.735,2.141,.093,.121,ebony,OAK)
 for(const x of [-.506,-.157,.157,.506]){
  block(x,3.031,.239,.085,.082,.123,0x333638,OAK)
  rod(V(x,3.031,.296),V(x,3.031,.319),.034,0x313538,.024,8,OAK)
 }
 for(let i=-6;i<=6;i++){
  const x=i*.164
  bar(V(x,3.486,.021),V(x,3.218,.857),.068,.074,ebony,OAK)
 }
 greyRoof(m,{width:2.25,base:3.253,rise:.484,reach:.665,z:.218,gate:true})
 m.finish()
 return root
}
