import {cirrus} from '../../src/environment/cloud.js'
import {cloudBank} from '../../src/environment/cloud-bank.js'
import {valleyClouds} from '../../src/environment/valley-clouds.js'
import {paint} from '../../src/materials/brush.js'

export const builders={
 cloudBank:(a,p,content)=>a.form==='valley'?valleyClouds(p,content.parent):cloudBank(p,a.form,content.parent),
 cloud:(a,p)=>{cirrus(paint(),p.seed)}
}
