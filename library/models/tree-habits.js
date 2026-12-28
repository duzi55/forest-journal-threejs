// The same species key selects the bole, its lateral branches and the
// marks on their tips, in the gallery and in a mixed stand. Sizes below
// are fractions of the local tree, independent of the planting scale.
// Keep the centre of a spray full without making isolated tips longer.
// Density scales the recipe. The optional dab limit is a fraction of
// crown radius. Pigment sets the base tone before lighting the cluster.
const broad={density:1.68,inset:.16,scatter:.82,pigment:.043}
const conifer={density:.66,inset:.115,scatter:.87}
export const growth={
 maple:{...broad,arms:8,dab:.174,girth:.033,rough:.05,lean:.18,base:.52,range:.39,rise:.237,knee:.46,bend:.024,turn:.18,width:.44,depth:.112,tilt:.06},
 ginkgo:{...broad,arms:10,dab:.17,girth:.026,rough:.071,lean:-.033,base:.456,range:.45,rise:.175,knee:.29,bend:.037,turn:.05,width:.372,depth:.133,tilt:.65},
 birch:{...broad,arms:10,dab:.232,pigment:.15,girth:.018,rough:.06,lean:.116,base:.428,range:.521,rise:.154,knee:.51,bend:.012,turn:.092,width:.472,depth:.091,tilt:.14},
 oak:{density:.51,inset:.16,scatter:.82,girth:.059,rough:.089},
 cherry:{...broad,arms:7,dab:.169,girth:.029,rough:.034,lean:.085,base:.554,range:.348,rise:.292,knee:.5,bend:-.018,turn:.09,width:.535,depth:.134,tilt:.14},
 fir:{...conifer,tiers:7,girth:.022,rough:.044,sag:.044,lift:-.038},
 spruce:{...conifer,tiers:8,girth:.021,rough:.076,sag:.215,lift:-.135},
 'blue-spruce':{...conifer,tiers:8,girth:.024,rough:.069,sag:.041,lift:.102},
 larch:{...conifer,tiers:9,girth:.016,rough:.096,sag:.132,lift:.193},
 juniper:{...conifer,girth:.025,rough:.115},
 'black-pine':{...conifer,girth:.046,rough:.132}
}

// Scale is measured against the whole brush tile, including its margins.
// Spread turns a broad spray along the crown. A needle fan follows its
// branch axis instead. Only a hanging comb needs to bank by a quarter turn.
function spray(length,span,roll,pitch,extend,spread=.93,angle=0){
 return {length,span,roll,pitch,extend,spread,angle}
}
export const sprays={
 maple:spray(1.26,1.78,.81,.06,.028,.58),
 ginkgo:spray(1.24,1.67,1.27,.1,.026,.66,.54),
 oak:spray(1.2,1.68,.66,.045,.025,.44),
 birch:spray(1.23,1.52,1.04,-.085,.036,.33),
 cherry:spray(1.32,1.64,.66,-.06,.036,.5),
 apple:spray(1.24,1.68,.81,.03,.028,.4),
 honey:spray(1.25,1.55,1.41,.04,.052),
 silver:spray(1.16,1.45,.67,-.39,.052,.6),
 longleaf:spray(1.19,1.49,.78,-.14,.062),
 'black-pine':spray(1.15,1.52,.52,.22,.045),
 juniper:spray(1.11,1.58,.52,.43,.023),
 spruce:spray(1.17,1.67,.48,-.32,.041,0,Math.PI/2),
 'blue-spruce':spray(1.14,1.56,.42,.08,.025),
 fir:spray(1.37,1.62,.22,.015,.038),
 larch:spray(1.39,2.18,.5,-.15,.043),
 pine:spray(1.15,1.52,.54,.09,.039),
 redwood:spray(1.5,2.08,.42,.105,.032),
 'sun-pine':spray(1.12,1.48,.61,.18,.04),
 'mist-fir':spray(1.13,1.38,.49,.105,.032)
}
