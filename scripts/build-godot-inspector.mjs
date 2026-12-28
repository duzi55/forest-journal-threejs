// Build the static inspector shell for the exported Godot web gallery.
import {createHash} from 'node:crypto'
import {copyFileSync,existsSync,readFileSync,writeFileSync} from 'node:fs'
import {dirname,join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {build} from 'esbuild'

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..')
const outputDir=join(root,'godot-web')
const WRAPPER_MARK='<main id="godot-gallery"></main>'

function prepareCss(css){
 const fontWithToken=/@font-face\s*\{[^{}]*FOREST_FONT[^{}]*\}/i
 if(fontWithToken.test(css))css=css.replace(fontWithToken,'')
 else css=css.replace(/@font-face\s*\{[^{}]*\}/i,'')
 return css.replace(/url\(\s*(['"]?)FOREST_COVER\1\s*\)/g,'none')
}

const growthStub={
 name:'growth-stub',
 setup(build){
  build.onResolve({filter:/^\.\.\/growth\/index\.js$/},args=>{
   const importer=args.importer.replaceAll('\\','/')
   if(/(^|\/)library\/ui\/growth-controls\.js$/.test(importer))
    return {path:'growth-stub.js',namespace:'growth-stub'}
  })
  build.onLoad({filter:/.*/,namespace:'growth-stub'},()=>({
   contents:'export const createGrowth=null',
   loader:'js'
  }))
 }
}

export async function buildGodotInspector(){
 if(!existsSync(outputDir))
  throw new Error(`Missing ${outputDir}; export the Godot Web build first`)

 const indexPath=join(outputDir,'index.html')
 const stagePath=join(outputDir,'stage.html')
 if(!existsSync(indexPath))throw new Error(`Missing ${indexPath}`)
 const currentIndex=readFileSync(indexPath,'utf8')
 if(!currentIndex.includes(WRAPPER_MARK)){
  copyFileSync(indexPath,stagePath)
 }else if(!existsSync(stagePath)){
  throw new Error(`Missing ${stagePath}; re-export the Godot Web build before rebuilding the inspector`)
 }

 const css=prepareCss(
  `${readFileSync(join(root,'library/ui/style.css'),'utf8')}\n`+
  readFileSync(join(root,'library/ui/godot-inspector.css'),'utf8')
 )

 const jsPath=join(outputDir,'godot-inspector.js')
 const result=await build({
  entryPoints:[join(root,'library/ui/godot-inspector.js')],
  outfile:jsPath,
  bundle:true,
  format:'iife',
  platform:'browser',
  write:false,
  plugins:[growthStub]
 })
 const jsOutput=result.outputFiles?.find(file=>file.path.endsWith('.js'))
 if(!jsOutput)throw new Error('esbuild did not produce a JavaScript bundle')
 const js=jsOutput.text

 writeFileSync(join(outputDir,'godot-inspector.css'),css)
 writeFileSync(jsPath,js)

 const cssVersion=createHash('sha256').update(css).digest('hex').slice(0,12)
 const jsVersion=createHash('sha256').update(js).digest('hex').slice(0,12)
 const html=`<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>林间集 · Godot 素材集</title>
<link rel="stylesheet" href="godot-inspector.css?v=${cssVersion}">
</head>
<body>
<main id="godot-gallery"></main>
<script src="godot-inspector.js?v=${jsVersion}"></script>
</body>
</html>
`
 writeFileSync(indexPath,html)
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))
 await buildGodotInspector()
