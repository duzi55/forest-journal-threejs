// Only carry the source metadata and stable IDs. A catalogue entry does not
// claim that its mesh, growth preview or simulation has been ported.
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const read=name=>JSON.parse(readFileSync(new URL(name,import.meta.url),'utf8'))
const source=read('../../library/manifest.json')
const scenePaths={camp:'res://camp.tscn',trees:'res://scenes/trees/trees.tscn',meadow:'res://scenes/meadow/meadow.tscn',
 'stump-valley':'res://scenes/stump-valley/valley.tscn'}
const assets=Object.fromEntries(source.assets.map(({id,name,category,kind,source,defaults,version,guide})=>
 [id,{name,category,kind,source:source??null,defaults,version,intro:guide.intro}]))
const scenes=Object.fromEntries(source.scenes.map(({id,name,refs,note})=>
 [id,{name,refs,note,path:scenePaths[id]??null}]))
assert.equal(Object.keys(assets).length,source.assets.length)
assert.equal(Object.keys(scenes).length,source.scenes.length)
for(const id of Object.keys(scenePaths))assert.ok(scenes[id],id)
for(const scene of Object.values(scenes))for(const id of scene.refs)assert.ok(assets[id],id)
for(const tree of source.planting)assert.ok(assets[tree.id],tree.id)
const data={schema:1,sourceSchema:source.schemaVersion,seeds:{trees:369621,stream:82162},scenes,assets,planting:source.planting}
const file=new URL('../art/catalog.json',import.meta.url)
if(process.argv.includes('--check'))assert.deepEqual(read('../art/catalog.json'),data,'Regenerate with node godot-camp/tools/catalog.mjs')
else writeFileSync(file,JSON.stringify(data,null,2)+'\n')
console.log(source.assets.length,'asset IDs,',source.scenes.length,'scene IDs,',Object.keys(scenePaths).length,'native scenes')
