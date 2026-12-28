// The same species key selects the bole, its lateral branches and the
// marks on their tips, in the gallery and in a mixed stand. Sizes below
// are fractions of the local tree, independent of the planting scale.
// Keep the centre of a spray full without making isolated tips longer.
// Density scales the recipe. The optional dab limit is a fraction of
// crown radius. Pigment sets the base tone before lighting the cluster.
const broad={density:1.68,inset:.16,scatter:.82,pigment:.043}
const conifer={density:.66,inset:.115,scatter:.87}
// [height, lateral offset, depth, radius / basal radius]. The bole
// grows upwards. Its small departures from vertical are in units of
// tree height: widening a crown must not bend the trunk. The maple
// changes leader once above the first fork, the ginkgo retains its axis.
const mapleStem=[
 [-.04,0,0,1.83],[.01,0,0,1.6],[.052,.002,.001,1.18],
 [.117,.005,.002,1.02],[.19,.009,.003,.88],[.255,.015,.004,.82],
 [.335,.024,.007,.71],[.403,.027,.013,.63],[.486,.022,.018,.52],
 [.58,.019,.023,.42],[.666,.024,.03,.32],[.77,.029,.036,.21],[.928,.037,.04,.06]
]
const ginkgoStem=[
 [-.04,0,0,1.74],[.01,0,0,1.38],[.047,-.0005,0,1.08],
 [.12,-.001,.001,.99],[.19,-.002,.002,.94],[.285,-.003,.003,.85],
 [.38,-.004,.004,.77],[.473,-.004,.005,.68],[.55,-.003,.005,.59],
 [.64,-.001,.004,.49],[.748,.001,.003,.36],[.84,.002,.001,.21],[.96,.002,0,.055]
]
// Birch trunks lean slightly into available space. The lower fork of
// the cherry spreads early and the larger limb continues that lean.
const birchStem=[
 [-.041,0,0,1.76],[.006,0,0,1.62],[.043,.001,.001,1.17],
 [.108,.003,.002,1.04],[.177,.006,.003,.93],[.25,.009,.005,.78],
 [.336,.011,.006,.69],[.432,.01,.005,.59],[.54,.008,.001,.49],
 [.64,.009,-.003,.397],[.73,.012,-.005,.31],[.825,.014,-.004,.22],[.928,.016,-.002,.12]
]
const cherryStem=[
 [-.04,0,0,1.92],[.009,-.001,0,1.64],[.042,-.004,-.001,1.25],
 [.096,-.011,-.003,1.11],[.153,-.018,-.005,.97],[.207,-.023,-.006,.87],
 [.278,-.031,-.004,.72],[.36,-.042,.001,.57],[.44,-.055,.007,.47],
 [.53,-.074,.013,.36],[.63,-.081,.023,.26],[.75,-.08,.03,.16],[.928,-.078,.037,.05]
]
// The oak retains a heavy, upright bole below a spreading fork. The
// orchard tree divides much lower and loses girth to the main scaffolds.
const oakStem=[
 [-.01,0,0,1.51],[.022,0,0,1.31],[.079,-.003,.002,1.02],
 [.16,-.008,.004,.935],[.272,-.012,.007,.84],[.36,-.009,.009,.737],
 [.466,.014,.008,.553],[.57,.034,-.003,.437],[.676,.024,-.018,.318],
 [.775,-.012,-.011,.185],[.858,-.043,.006,.057]
]
const appleStem=[
 [-.01,0,0,1.64],[.012,0,0,1.38],[.06,.002,-.002,1.09],
 [.133,.008,-.004,.97],[.207,.015,-.004,.84],[.27,.024,.002,.73],
 [.338,.026,.012,.585],[.409,.016,.022,.464],[.51,-.008,.032,.358],
 [.647,-.042,.047,.247],[.778,-.068,.04,.127],[.86,-.069,.028,.044]
]
const juniperStem=[
 [-.01,0,0,1.68],[.026,0,0,1.17],[.103,.001,0,.96],
 [.248,.002,.003,.79],[.415,.003,.006,.64],[.596,.006,.008,.478],
 [.761,.009,.007,.314],[.902,.008,.005,.16],[.989,.008,.003,.036]
]
// An open-grown coastal pine carries a shallow crown high on a single
// axis. Most lateral travel occurs in the scaffold branches.
const blackPineStem=[
 [-.01,0,0,1.65],[.018,0,0,1.37],[.078,.006,-.001,1.06],
 [.194,.018,-.002,.956],[.32,.037,-.001,.832],[.412,.047,.003,.72],
 [.507,.051,.009,.638],[.602,.045,.021,.52],[.69,.027,.029,.425],
 [.774,.013,.024,.318],[.852,.024,.009,.188],[.916,.045,-.004,.068]
]
export const growth={
 maple:{...broad,arms:8,dab:.174,girth:.033,rough:.05,stem:mapleStem,base:.52,range:.39,rise:.237,knee:.46,bend:.024,turn:.18,width:.44,depth:.112,tilt:.06},
 ginkgo:{...broad,arms:10,dab:.17,girth:.026,rough:.071,stem:ginkgoStem,base:.456,range:.45,rise:.125,knee:.29,bend:.037,turn:.05,width:.372,depth:.133,tilt:.65},
 birch:{...broad,arms:10,dab:.232,pigment:.15,girth:.018,rough:.06,stem:birchStem,base:.428,range:.521,rise:.154,knee:.51,bend:.012,turn:.092,width:.472,depth:.091,tilt:.14},
 oak:{density:.51,inset:.16,scatter:.82,girth:.057,rough:.089,stem:oakStem},
 apple:{density:1.32,inset:.12,scatter:.85,girth:.041,rough:.071,stem:appleStem},
 cherry:{...broad,arms:7,dab:.169,girth:.029,rough:.034,stem:cherryStem,base:.554,range:.348,rise:.35,knee:.5,bend:-.018,turn:.09,width:.535,depth:.134,tilt:.14},
 fir:{...conifer,tiers:7,girth:.022,rough:.044,sag:.044,lift:-.038},
 spruce:{...conifer,tiers:8,girth:.021,rough:.076,sag:.215,lift:-.135},
 'blue-spruce':{...conifer,tiers:8,girth:.024,rough:.069,sag:.041,lift:.102},
 larch:{...conifer,tiers:9,girth:.016,rough:.096,sag:.132,lift:.193},
 juniper:{...conifer,girth:.025,rough:.115,stem:juniperStem},
 'black-pine':{...conifer,girth:.044,rough:.113,stem:blackPineStem}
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
