// Bookmark and favourite migrations only. These IDs have no entries of their own.
export const sceneAliases=new Map([['shrine-green','shrine'],['vermilion-lane','jade-alley']])

// The loader and offline player use the same ordered catalogue.
export function sceneOptions(select,entries){
 select.replaceChildren(...Object.values(entries).map(({name,id})=>new Option(name,id)))
}
