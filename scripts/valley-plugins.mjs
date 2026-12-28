import {levelPlugin,loadCatalogue} from './prepare-levels.mjs'
import {impostorPlugin} from './prepare-impostors.mjs'

// Exercise the same prepared trees and relightable atlases as the web page.
// A source-only build would silently exercise the fallback geometry.
export async function valleyPlugins(){
 const {scenes,byId}=await loadCatalogue()
 const {refs}=scenes.find(s=>s.id==='stump-valley')
 const only=refs.filter(id=>byId[id].category==='tree'||byId[id].kind==='hedgerow')
 return [await levelPlugin({only}),await impostorPlugin({only})]
}
