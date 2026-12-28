import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {options} from './options.mjs'
const bundle=await build({...options,format:'esm',stdin:{resolveDir:process.cwd(),contents:`
 export * from './src/environment/weather.js'
 export {rainChart} from './src/environment/precipitation.js'
`}})
const {showerClock,showerAt,rainAt,rainChart,duration}=await import(
 'data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'))

const clock=showerClock()
assert.equal(clock.read(102),0)
clock.seek(102,0,true)
assert.equal(clock.read(147),45)
const snap=clock.save(147)
assert.equal(clock.read(209),duration)
assert.equal(clock.running(209),false)
assert.deepEqual(clock.save(209),{time:107,playing:true})
assert.deepEqual(clock.save(301),{time:115,playing:false})
assert.equal(clock.read(147),45)
const restored=showerClock()
restored.seek(4,snap.time,snap.playing)
assert.equal(restored.read(17),clock.read(160))
clock.seek(147,45)
assert.equal(clock.read(760),45)
assert.equal(showerAt(0).cloud,0)
assert.equal(showerAt(20).cloud>0,true)
assert.equal(showerAt(45).cloud,1)
assert.equal(showerAt(90).cloud,0)
assert.equal(showerAt(90).mist,0)
assert.ok(rainAt(26,-22,-100).rain>rainAt(26,0,0).rain)
assert.equal(rainAt(20,0,0).rain,0)
assert.equal(rainAt(69,0,0).rain,0)
assert.ok(rainAt(69,0,0,.8).drip>0)
assert.equal(rainAt(90,0,0,.8).drip,0)
const chart=rainChart({west:0,north:0,width:8,height:8,step:1,
 surface:(x,z)=>x>6?3:0,crowns:stamp=>stamp(1.5,5,1.5,2)})
const cover=chart.cover({x:1.5,z:1.5,y:1})
assert.ok(cover>0&&cover<1)
assert.equal(chart.cover({x:1.5,z:1.5,y:6}),0)
assert.equal(chart.cover({x:4,z:4,y:2}),0)
assert.equal(chart.cover({x:7,z:4,y:2}),1)
assert.ok(rainAt(45,1,1,cover).through<rainAt(45,1,1).through)
chart.map.dispose()
for(let t=0;t<=duration;t+=.1){
 const {cloud,mist,gust,travel}=showerAt(t)
 for(const x of [cloud,mist,gust])assert.ok(x>=0&&x<=1)
 const delta=showerAt(t+.001).travel-travel
 assert.ok(Math.abs(delta/.001-.72*gust)<.0001)
}
console.log('Shower timing, seek, recorder, wind, rain front and canopy checks passed')
