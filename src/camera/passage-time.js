import {MathUtils} from 'three'

// Seconds, distance along the walk, velocity. Take time under the first
// maple, keep walking through the door and settle under the second crown.
const marks=[
 [0,0,.006],[3.8,.114,.051],[8,.389,.074],[10.4,.55,.057],
 [12.8,.652,.022],[16.5,.69,.0048],[24,.705,0]
]
export function passageTime(seconds){
 const s=MathUtils.clamp(seconds,0,24)
 const i=marks.findIndex(([at],i)=>i&&at>=s)
 const [a,x,v]=marks[i-1],[b,y,w]=marks[i],span=b-a,t=(s-a)/span
 const progress=MathUtils.lerp(x,y,t*t*(3-2*t))+span*t*(1-t)*(v*(1-t)-w*t)
 const ease=(a,b)=>MathUtils.smoothstep(s,a,b)
 const year=1+ease(8.6,13.2)+.33*ease(13.2,24)
 const pitch=.062*Math.sin(Math.PI*ease(.2,5))-.124*(ease(5,8.1)-ease(8.1,11.6))
  -.115*(ease(11.9,14.7)-ease(14.7,19.6))+.069*ease(16.2,22)
 const yaw=-.085*(ease(.5,3.8)-ease(3.8,7.1))-.012*ease(13.7,20.8)
 return {progress,year,pitch,yaw}
}
