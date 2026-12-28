import {palette} from '../../materials/batches.js'
import {autumn} from '../../materials/brush.js'
import {bronze} from '../../../library/growth/phenology.js'

// The key comes from the planting recipe, never from a translated label.
// The SAME ramp follows a deciduous spray from tree to trail. Evergreen
// crowns keep their greens. Only old, shed needles use the duff pigment.
const duff=palette('2d2626 48332a 60402e 805333 9b6a3c bb8a52 d8ad71')
export const fallPaint={
 maple:autumn,
 birch:palette('51342a 79502c 956227 b87d28 d99d32 ebbb43 f3d268 fae698'),
 cherry:palette('482538 6d2934 8e342b aa4329 c9582e dc773d ef9c53 f7c580'),
 oak:bronze,
 ginkgo:palette('563c26 835627 a2741e cb961e eeb722 f8d03b fce16a fff099'),
 larch:palette('58392c 80502c a96829 c9882e e4a437 f5bd55 f9d17b fbe3a4'),
 'black-pine':duff, spruce:duff, 'blue-spruce':duff, fir:duff, juniper:duff
}
export const kinds=Object.keys(fallPaint)
export const larchNeedle=kinds.length
export const strawStart=larchNeedle+1
