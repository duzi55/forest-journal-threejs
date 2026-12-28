import * as T from "three"
import {convert as details} from './details.mjs'

const sRGB = v => {
 const c = Math.max(0, v)
 return c <= .0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - .055
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const smooth = (a, b, x) => {
 const t = clamp((x - a) / (b - a), 0, 1)
 return t * t * (3 - 2 * t)
}
const mix = (a, b, t) => a + (b - a) * t

function putPoint(e, x, y, z, out, o) {
 out[o] = e[0] * x + e[4] * y + e[8] * z + e[12]
 out[o + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]
 out[o + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]
}
function putDir(e, x, y, z, out, o) {
 out[o] = e[0] * x + e[4] * y + e[8] * z
 out[o + 1] = e[1] * x + e[5] * y + e[9] * z
 out[o + 2] = e[2] * x + e[6] * y + e[10] * z
}
function countOf(g, a) {
 const n = a ? a.count : 0
 const c = g.instanceCount
 return Math.max(0, Math.min(n, Number.isFinite(c) ? c : n))
}
function read4(a, i, out) {
 out[0] = a.getX(i)
 out[1] = a.itemSize > 1 ? a.getY(i) : 0
 out[2] = a.itemSize > 2 ? a.getZ(i) : 0
 out[3] = a.itemSize > 3 ? a.getW(i) : 0
}
function read3(a, i, out) {
 out[0] = a.getX(i); out[1] = a.getY(i); out[2] = a.getZ(i)
}
function makeBatch(position, a, b, c, d, indices, uv, brush) {
 return {kind: 'instances', position, normal: null, uv: uv || null, a, b, c, d, indices, brush: brush || null}
}
function triIndices(g, triCount, out, base, srcOffset = 0) {
 const idx = g.index
 if (idx) {
  for (let t = 0; t < triCount; t++) {
   const k = t * 3, o = (t + srcOffset) * 3
   out[o] = base + idx.getX(k)
   out[o + 1] = base + idx.getX(k + 2)
   out[o + 2] = base + idx.getX(k + 1)
  }
 } else {
  for (let t = 0; t < triCount; t++) {
   const o = (t + srcOffset) * 3, v = t * 3
   out[o] = base + v
   out[o + 1] = base + v + 2
   out[o + 2] = base + v + 1
  }
 }
}
const triCountOf = g => (g.index ? g.index.count : g.attributes.position.count) / 3
const e3 = [0, 0, 0], e4 = [0, 0, 0, 0], e4b = [0, 0, 0, 0], e4c = [0, 0, 0, 0]

// Mode 1: understory anchor + dims + facing + shade + light
function understory(o, g, a, m, e) {
 const n = countOf(g, a.anchor)
 const vCount = a.position.count
 if (!n || !vCount) return []
 const iCount = triCountOf(g) * 3
 const total = n * vCount
 const position = new Float32Array(total * 3), uv = new Float32Array(total * 2)
 const A = new Float32Array(total * 4), B = new Float32Array(total * 4)
 const C = new Float32Array(total * 4), D = new Float32Array(total * 4)
 const indices = new Int32Array(n * iCount)
 const sx = Math.hypot(e[0], e[1], e[2]), sz = Math.hypot(e[8], e[9], e[10])
 const wind = m?.uniforms?.windPower?.value ?? .3
 const anchor = [0, 0, 0], dims = [0, 0, 0, 0], facing = [0, 0, 0, 0], shade = [0, 0, 0, 0], light = [0, 0, 0, 0]
 let vo = 0, io = 0
 for (let i = 0; i < n; i++) {
  read3(a.anchor, i, anchor); read4(a.dims, i, dims)
  read4(a.facing, i, facing); read4(a.shade, i, shade); read4(a.light, i, light)
  const axisX = facing[0], axisY = facing[1], sideX = -axisY, sideY = axisX
  const tile = facing[3], tileCol = ((tile % 4) + 4) % 4, tileRow = 3 - Math.floor(tile / 4)
  putPoint(e, anchor[0], anchor[1], anchor[2], e3, 0)
  const rx = e3[0], ry = e3[1], rz = e3[2]
  const bendW = (Math.abs(dims[1]) + .53 * dims[2]) * (sx + sz) * .5
  const or = vo * 4, or2 = vo * 2
  const base = i * vCount
  for (let j = 0; j < vCount; j++, vo++) {
   const u = a.uv ? a.uv.getX(j) : (a.position.getX(j) + .5)
   const t = a.uv ? a.uv.getY(j) : (a.position.getY(j) + .5)
   const span = u - .5, width = dims[0] * span
   const reach = dims[2] * t * (.61 + .39 * t)
   const xzX = axisX * reach + sideX * width
   const xzZ = axisY * reach + sideY * width
   const h = dims[1] * t + dims[3] * 4 * t * (1 - t) + t * width * (facing[2] + .34 * Math.abs(span))
   putPoint(e, anchor[0] + xzX, anchor[1] + h, anchor[2] + xzZ, position, vo * 3)
   const o4 = vo * 4, o2 = vo * 2
   A[o4] = rx; A[o4 + 1] = ry; A[o4 + 2] = rz; A[o4 + 3] = t
   B[o4] = sRGB(shade[0]); B[o4 + 1] = sRGB(shade[1]); B[o4 + 2] = sRGB(shade[2]); B[o4 + 3] = 0
   C[o4] = sRGB(light[0]); C[o4 + 1] = sRGB(light[1]); C[o4 + 2] = sRGB(light[2]); C[o4 + 3] = 0
   D[o4] = bendW; D[o4 + 1] = 0; D[o4 + 2] = wind; D[o4 + 3] = 1
   uv[o2] = (tileCol + .018 + .964 * u) * .25
   uv[o2 + 1] = (tileRow + .018 + .964 * t) * .25
  }
  const tc = triCountOf(g)
  triIndices(g, tc, indices, base, i * tc)
 }
 const brush = m?.uniforms?.brush?.value || null
 return [makeBatch(position, A, B, C, D, indices, uv, brush)]
}

// Mode 2: grassland patchData + profile + blades
function grassland(o, g, a, m, e) {
 const inst = countOf(g, a.anchor), vCount = a.position.count
 if (!inst || !vCount) return []
 const idxAttr = g.index
 const steady = String(m?.vertexShader || '').includes('gl_VertexID/5') ||
  (vCount % 5 === 0 && idxAttr && idxAttr.count === (vCount / 5) * 9)
 const ppb = steady ? 5 : 7, ipb = steady ? 9 : 15
 const maxBlades = Math.min(Math.floor(vCount / ppb), idxAttr ? Math.floor(idxAttr.count / ipb) : Infinity)
 if (!maxBlades) return []
 const tc = idxAttr ? ipb / 3 : Math.floor(vCount / 3 / Math.floor(vCount / ppb))
 const wash = !!m?.defines?.MEADOW_WASH || String(m?.fragmentShader || '').includes('MEADOW_WASH')
 const wind = m?.uniforms?.windPower?.value ?? .3
 const sx = Math.hypot(e[0], e[1], e[2]), sy = Math.hypot(e[4], e[5], e[6]), sz = Math.hypot(e[8], e[9], e[10])
 // Shared template blade data
 const T = { dx: new Float32Array(vCount), dz: new Float32Array(vCount), ang: new Float32Array(vCount),
  t: new Float32Array(vCount), w: new Float32Array(vCount), h: new Float32Array(vCount), tint: new Float32Array(vCount) }
 for (let j = 0; j < vCount; j++) {
  T.dx[j] = a.position.getX(j); T.dz[j] = a.position.getY(j); T.ang[j] = a.position.getZ(j)
  T.t[j] = a.profile.getX(j); T.w[j] = a.profile.getY(j); T.h[j] = a.profile.getZ(j)
  T.tint[j] = a.profile.itemSize > 3 ? a.profile.getW(j) : 0
 }
 const visible = new Uint16Array(inst)
 let totalV = 0
 for (let i = 0; i < inst; i++) {
  const bf = a.blades.getX(i)
  const v = Math.min(maxBlades, Math.max(0, Math.ceil(bf - 1e-7)))
  visible[i] = v; totalV += v * ppb
 }
 if (!totalV) return []
 const totalI = inst > 0 ? (() => { let n = 0; for (let i = 0; i < inst; i++) n += visible[i] * tc * 3; return n })() : 0
 const position = new Float32Array(totalV * 3)
 const A = new Float32Array(totalV * 4), B = new Float32Array(totalV * 4)
 const C = new Float32Array(totalV * 4), D = new Float32Array(totalV * 4)
 const indices = new Int32Array(totalI)
 const anchor = [0, 0, 0], patch = [0, 0, 0, 0], color = [0, 0, 0, 0]
 const ep = [0, 0, 0]
 let vo = 0, io = 0
 for (let i = 0; i < inst; i++) {
  read3(a.anchor, i, anchor); read4(a.patchData, i, patch); read3(a.color, i, color)
  const bf = a.blades.getX(i), vis = visible[i]
  const slopeX = patch[0], slopeZ = patch[1], totalH = patch[2], phi = patch[3]
  const cp = Math.cos(phi), sp = Math.sin(phi)
  const widthScale = wash ? .98 + 1.38 / (1 + .092 * bf) : 1 + 1.63 / (1 + .105 * bf)
  const cr = sRGB(color[0]), cg = sRGB(color[1]), cb = sRGB(color[2])
  for (let k = 0; k < vis; k++) {
   const j0 = k * ppb, baseVert = vo
   const fade = clamp(bf - k, 0, 1)
   for (let q = 0; q < ppb; q++, vo++) {
    const j = j0 + q, t = T.t[j]
    const dx = T.dx[j], dz = T.dz[j], angle0 = T.ang[j]
    const px = cp * dx - sp * dz, pz = sp * dx + cp * dz
    const rootX = anchor[0] + px, rootY = anchor[1] + px * slopeX + pz * slopeZ, rootZ = anchor[2] + pz
    putPoint(e, rootX, rootY, rootZ, ep, 0)
    const bx = ep[0], by = ep[1], bz = ep[2]
    let sideA = angle0 + phi, sideX = Math.cos(sideA), sideY = Math.sin(sideA)
    const h = totalH * T.h[j] * (steady ? 1 : Math.min(1, bf))
    let sway = .61 + .21 * Math.sin(1.85 * bx + .84 * bz) + .17 * sideX
    let bend = sway * (.58 + .42 * t)
    let dirX = .91 + .29 * sideX, dirY = .41 + .29 * sideY
    let dl = Math.hypot(dirX, dirY) || 1; dirX /= dl; dirY /= dl
    if (wash) {
     const fan = Math.sin(phi * 4.2 + T.h[j] * 21)
     dirX += -.41 * .77 * fan; dirY += .91 * .77 * fan
     dl = Math.hypot(dirX, dirY) || 1; dirX /= dl; dirY /= dl
     bend = clamp(bend + .22 * Math.cos(sideA + phi * 2) * t, -.93, 1.14)
     const ax = -dirY, ay = dirX
     const sgn = sideX * ax + sideY * ay >= 0 ? 1 : -1
     sideX += .43 * sgn * ax; sideY += .43 * sgn * ay
     dl = Math.hypot(sideX, sideY) || 1; sideX /= dl; sideY /= dl
    } else bend = clamp(bend, -.9, 1.08)
    const latX = sideX * T.w[j] * fade * widthScale + dirX * (h * t * Math.sin(bend))
    const latZ = sideY * T.w[j] * fade * widthScale + dirY * (h * t * Math.sin(bend))
    const up = h * t * Math.cos(bend)
    putPoint(e, rootX + latX, rootY + up, rootZ + latZ, position, vo * 3)
    putDir(e, dirX, 0, dirY, ep, 0)
    let dwx = ep[0], dwz = ep[2]
    dl = Math.hypot(dwx, dwz) || 1; dwx /= dl; dwz /= dl
    const o4 = vo * 4
    A[o4] = bx; A[o4 + 1] = by; A[o4 + 2] = bz; A[o4 + 3] = t
    B[o4] = dwx; B[o4 + 1] = dwz; B[o4 + 2] = h * (sx + sz) * .5; B[o4 + 3] = h * sy
    C[o4] = cr; C[o4 + 1] = cg; C[o4 + 2] = cb; C[o4 + 3] = wind
    D[o4] = bend; D[o4 + 1] = wash ? 1 : 0; D[o4 + 2] = T.tint[j]; D[o4 + 3] = 2
   }
   // copy blade k's triangles reversed, shifting local indices to baseVert
   const localOff = k * ppb
   for (let t = 0; t < tc; t++) {
    const si = t * 3
    const i0 = idxAttr.getX(k * ipb + si), i1 = idxAttr.getX(k * ipb + si + 1), i2 = idxAttr.getX(k * ipb + si + 2)
    indices[io++] = baseVert + (i0 - localOff)
    indices[io++] = baseVert + (i2 - localOff)
    indices[io++] = baseVert + (i1 - localOff)
   }
  }
 }
 return [makeBatch(position, A, B, C, D, indices, null, null)]
}

// Mode 3: valley grass pen + grade + profile
function valley(o, g, a, m, e) {
 const n = countOf(g, a.anchor), vCount = a.position.count
 if (!n || !vCount) return []
 const thin = String(m?.vertexShader || '').includes('*.47') || vCount === 56
 const wind = m?.uniforms?.windPower?.value ?? .3
 const sx = Math.hypot(e[0], e[1], e[2]), sy = Math.hypot(e[4], e[5], e[6]), sz = Math.hypot(e[8], e[9], e[10])
 const total = n * vCount, tc = triCountOf(g)
 const position = new Float32Array(total * 3)
 const A = new Float32Array(total * 4), B = new Float32Array(total * 4)
 const C = new Float32Array(total * 4), D = new Float32Array(total * 4)
 const indices = new Int32Array(n * tc * 3)
 const anchor = [0, 0, 0], pen = [0, 0, 0, 0], grade = [0, 0, 0, 0], prof = [0, 0, 0, 0], pos = [0, 0, 0]
 const ep = [0, 0, 0]
 let vo = 0
 for (let i = 0; i < n; i++) {
  read3(a.anchor, i, anchor); read4(a.pen, i, pen); read4(a.grade, i, grade)
  const turn = pen[1], ct = Math.cos(turn), st = Math.sin(turn)
  const base = i * vCount
  for (let j = 0; j < vCount; j++, vo++) {
   read3(a.position, j, pos); read4(a.profile, j, prof)
   const t = prof[0]
   const px = pos[0], py = pos[1], pz = pos[2]
   const spreadX = ct * px - st * py, spreadY = st * px + ct * py
   const len = pen[0] * prof[2]
   const offK = pen[0] * (thin ? .47 : .64)
   const ox = spreadX * offK, oz = spreadY * offK
   const rootX = anchor[0] + ox, rootY = anchor[1] + ox * grade[0] + oz * grade[1], rootZ = anchor[2] + oz
   putPoint(e, rootX, rootY, rootZ, ep, 0)
   const bx = ep[0], by = ep[1], bz = ep[2]
   const lean0 = pen[2] + .47 * spreadX + .16 * pz
   const sway = t * (.52 + .48 * t) * lean0
   const driftX = sway, driftY = .28 * sway + spreadY * .557 * t
   const crest = t * (.985 - clamp(Math.abs(sway) * .327, 0, .44))
   let acX = 1 + spreadY * .4, acY = .83 * spreadX + 1.42 * pz
   const al = Math.hypot(acX, acY) || 1; acX /= al; acY /= al
   const bladeX = len * (driftX + acX * prof[1])
   const bladeZ = len * (driftY + acY * prof[1])
   putPoint(e, rootX + bladeX, rootY + len * crest, rootZ + bladeZ, position, vo * 3)
   const o4 = vo * 4
   A[o4] = bx; A[o4 + 1] = by; A[o4 + 2] = bz; A[o4 + 3] = t
   B[o4] = sway; B[o4 + 1] = len * (sx + sz) * .5; B[o4 + 2] = len * sy
   B[o4 + 3] = pen[3] + prof[3] + .215 * t - .142
   C[o4] = t * (.52 + .48 * t) * .59; C[o4 + 1] = grade[0]; C[o4 + 2] = grade[1]; C[o4 + 3] = wind
   D[o4] = 0; D[o4 + 1] = 0; D[o4 + 2] = 0; D[o4 + 3] = 3
  }
  triIndices(g, tc, indices, base, i * tc)
 }
 return [makeBatch(position, A, B, C, D, indices, null, null)]
}

// Mode 4: golden awns habit + part + anchor
function awns(o, g, a, m, e) {
 const n = countOf(g, a.anchor), vCount = a.position.count
 if (!n || !vCount) return []
 const wind = m?.uniforms?.windPower?.value ?? .3
 const total = n * vCount, tc = triCountOf(g)
 const position = new Float32Array(total * 3), uv = new Float32Array(total * 2)
 const A = new Float32Array(total * 4), B = new Float32Array(total * 4)
 const C = new Float32Array(total * 4), D = new Float32Array(total * 4)
 const indices = new Int32Array(n * tc * 3)
 const anchor = [0, 0, 0], habit = [0, 0, 0, 0], wv = [0, 0, 0]
 const ep = [0, 0, 0]
 let vo = 0
 for (let i = 0; i < n; i++) {
  read3(a.anchor, i, anchor); read4(a.habit, i, habit)
  putPoint(e, anchor[0], anchor[1], anchor[2], ep, 0)
  const rx = ep[0], ry = ep[1], rz = ep[2]
  const phase = habit[1] * 17 - Math.floor(habit[1] * 17)
  const tile = Math.floor(phase * 16)
  const axisX = habit[0], axisY = habit[1], H = habit[2]
  const base = i * vCount
  for (let j = 0; j < vCount; j++, vo++) {
   const px = a.position.getX(j), py = a.position.getY(j), pz = a.position.getZ(j)
   const part = a.part.getX(j)
   const fan = part > 2.5 ? 1 : 0
   let h = py
   let crest = fan ? .92 + .13 * phase : (phase < .59 ? .66 : 1.08)
   if (part > .5 && part < 1.5 && phase < .78) { crest = 0; h = 0 }
   else if (part < 1.5 && phase >= .78) crest = 1.08 + .13 * phase
   const ux = (px + pz) / (.472 + .12 * h) + .5, uy = h / 1.09
   const tx = (tile % 4 + ux) * .25, ty = (Math.floor(tile * .25) + uy) * .25
   const tk = .76 - .06 * fan
   const turnX = (axisX * px - axisY * pz) * tk, turnY = (axisY * px + axisX * pz) * tk
   let leanX = axisX * .182 - .156 + .093 * Math.sin(anchor[2] * 8 + anchor[0] * 3)
   let leanY = axisY * .182 + .035
   leanX += .105 * Math.sin(12 * anchor[0] + 8 * anchor[2]) + .09 * Math.sin(31 * anchor[2] - 7 * anchor[0])
   const hm = .32 + .68 * h
   let ofsX = turnX + leanX * h * hm, ofsY = turnY + leanY * h * hm
   ofsX += fan * (-axisY) * .054 * Math.sin(h * 3.14159 + ux * 3.14159)
   ofsY += fan * axisX * .054 * Math.sin(h * 3.14159 + ux * 3.14159)
   const ll = leanX * leanX + leanY * leanY
   const lx = anchor[0] + H * ofsX
   const ly = anchor[1] + H * crest * h * (1 - .27 * ll)
   const lz = anchor[2] + H * ofsY
   putPoint(e, lx, ly, lz, position, vo * 3)
   // wind delta per unit windPower*currentAt(root*5)
   const wdx = .24 * wind * H * h * hm
   const wdz = .14 * wind * H * h * hm
   const wdy = (H * crest * h * (-.27) * (2 * (leanX * .24 + leanY * .14) * wind + (.24 * .24 + .14 * .14) * wind * wind)) || 0
   putDir(e, wdx, wdy, wdz, wv, 0)
   // color
   const sw = smooth(.03, .73, h)
   let cr = mix(.115, .96, sw), cg = mix(.063, .67, sw), cb = mix(.052, .28, sw)
   if (part > 1.5) { cr *= .99; cg *= 1; cb *= .91 }
   else if (part > .5) {
    const q = clamp((h - .77) * 3 + part - .96, 0, 1)
    cr = mix(.88, 1, q); cg = mix(.51, .912, q); cb = mix(.17, .575, q)
   }
   if (part > 2.5) {
    const q = smooth(.18, .82, h)
    cr = mix(.294, .904, q); cg = mix(.18, .633, q); cb = mix(.117, .255, q)
   } else {
    const f = .83 + .28 * phase
    cr *= f; cg *= f; cb *= f
   }
   // direction for direct light
   const dx = axisX - leanX, dz = axisY - leanY
   putDir(e, dx, 0, dz, ep, 0)
   let dl = Math.hypot(ep[0], ep[2]) || 1
   const o4 = vo * 4, o2 = vo * 2
   A[o4] = rx; A[o4 + 1] = ry; A[o4 + 2] = rz; A[o4 + 3] = h
   B[o4] = wv[0]; B[o4 + 1] = wv[1]; B[o4 + 2] = wv[2]; B[o4 + 3] = 0
   C[o4] = cr; C[o4 + 1] = cg; C[o4 + 2] = cb; C[o4 + 3] = 0
   D[o4] = fan; D[o4 + 1] = ep[0] / dl; D[o4 + 2] = ep[2] / dl; D[o4 + 3] = 4
   uv[o2] = tx; uv[o2 + 1] = ty
  }
  triIndices(g, tc, indices, base, i * tc)
 }
 const brush = m?.uniforms?.paintAtlas?.value || m?.uniforms?.brush?.value || null
 return [makeBatch(position, A, B, C, D, indices, uv, brush)]
}

// Mode 5: wind-swath root + foot + swath + knot
function swath(o, g, a, m, e) {
 const n = countOf(g, a.root), vCount = a.position.count
 if (!n || !vCount) return []
 const wind = m?.uniforms?.windPower?.value ?? .3
 const total = n * vCount, tc = triCountOf(g)
 const position = new Float32Array(total * 3), uv = new Float32Array(total * 2)
 const A = new Float32Array(total * 4), B = new Float32Array(total * 4)
 const C = new Float32Array(total * 4), D = new Float32Array(total * 4)
 const indices = new Int32Array(n * tc * 3)
 const root = [0, 0, 0, 0], foot = [0, 0, 0, 0], sw = [0, 0, 0, 0]
 const ep = [0, 0, 0]
 let vo = 0
 for (let i = 0; i < n; i++) {
  read4(a.root, i, root); read4(a.foot, i, foot); read4(a.swath, i, sw)
  const knot = a.knot.getX(i)
  putPoint(e, root[0], root[1], root[2], ep, 0)
  const rx = ep[0], ry = ep[1], rz = ep[2]
  const base = i * vCount
  for (let j = 0; j < vCount; j++, vo++) {
   let side = a.position.getX(j), t = a.position.getY(j)
   const layer = a.position.getZ(j)
   if (Math.abs(side) < .99) side = mix(side, Math.abs(side) < .01 ? -1 : 0, knot)
   if (t > .01 && t < .99) t = mix(t, Math.abs(t - .545) < .01 ? 0 : .545, knot)
   const p0x = side, p0y = .073 - .236 * side * side
   const p1x = .51 * side - .11, p1y = .57 * side - .16
   const planX = mix(p0x, p1x, layer), planY = mix(p0y, p1y, layer)
   const lx = (foot[0] * planX - foot[1] * planY) * (.522 + .577 * t - .074 * t * t)
   const lz = (foot[1] * planX + foot[0] * planY) * (.522 + .577 * t - .074 * t * t)
   const bend = t * (.531 + .469 * t)
   const h = root[3] * (1 - .39 * layer) * (.615 + (.347 + .246 * sw[3]))
   const fan = .48 * Math.sin(sw[1] * 2.18 + 2.87 * side) - .29 * layer
   const driftX = h * bend * (sw[0] + fan * .52)
   const driftZ = h * bend * (.22 * sw[0] + side * .23)
   const dx = lx + driftX, dz = lz + driftZ
   const lift = h * (t - .087 * side * side + t * .081 * Math.sin(sw[1] * 1.38))
   const y = (lx + .81 * driftX) * foot[2] + (lz + .81 * driftZ) * foot[3] + lift - h * .197
   putPoint(e, root[0] + dx, root[1] + y, root[2] + dz, position, vo * 3)
   const id = ((sw[1] + 7 * layer) % 16 + 16) % 16
   const o4 = vo * 4, o2 = vo * 2
   A[o4] = rx; A[o4 + 1] = ry; A[o4 + 2] = rz; A[o4 + 3] = wind
   B[o4] = h * bend * .381; B[o4 + 1] = h * bend * .21; B[o4 + 2] = foot[2]; B[o4 + 3] = foot[3]
   C[o4] = sw[2]; C[o4 + 1] = smooth(.41, .77, root[3]); C[o4 + 2] = t; C[o4 + 3] = sw[3]
   D[o4] = -.152 * h * bend; D[o4 + 1] = 0; D[o4 + 2] = 0; D[o4 + 3] = 5
   uv[o2] = ((id % 4) + .5 + .457 * side) * .25
   uv[o2 + 1] = (Math.floor(id / 4) + .048 + .903 * t) * .25
  }
  triIndices(g, tc, indices, base, i * tc)
 }
 const brush = m?.uniforms?.ink?.value || m?.uniforms?.brush?.value || null
 return [makeBatch(position, A, B, C, D, indices, uv, brush)]
}

export function convert(o, id) {
 if (!o?.geometry) return []
 const g = o.geometry, a = g.attributes || {}, m = o.material
 if (m?.uniforms?.marks || a.origin || a.along || a.a) return details(o, id)
 const e = (o.matrixWorld || new T.Matrix4()).elements
 if (!a.position || !a.position.count) return []
 if (a.patchData && a.profile && a.blades) return grassland(o, g, a, m, e)
 if (a.anchor && a.dims && a.facing && a.shade && a.light) return understory(o, g, a, m, e)
 if (a.anchor && a.pen && a.grade && a.profile) return valley(o, g, a, m, e)
 if (a.anchor && a.habit && a.part) return awns(o, g, a, m, e)
 if (a.root && a.foot && a.swath && a.knot) return swath(o, g, a, m, e)
 return []
}
