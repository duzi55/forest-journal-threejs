import * as T from 'three'

// Material families encoded in CUSTOM3.x. Keep in step with solid.gdshader.
const C = {
 PLAIN: 0, WOOD: 1, PLANT: 3, WOLF: 4, KAYKIT: 5, TEXTILE: 6, HOUSE: 7,
 SLATE: 8, RIVEN: 9, LAND: 10, DALE: 11, WATER: 12, BROOK: 13, SEA: 14,
 SAND: 15, GRASS: 16, SWARD: 17, GRAIN: 18, CLOUD: 19, GLOW: 20, FIRE: 21
}

const s2 = x => {
 x = Math.max(0, Math.min(1, x))
 return x <= 0.0031308 ? x * 12.92 : 1.055 * Math.pow(x, 1 / 2.4) - 0.055
}
const sRGB = (r, g, b) => [s2(r), s2(g), s2(b)]

function texture(t){
 return t && t.isTexture && t.image ? t : null
}
function materialBrush(mat){
 const u = mat?.uniforms || {}
 return texture(u.brush?.value) || texture(u.ink?.value) || texture(u.paintAtlas?.value) || texture(mat?.map)
}
function displayAttr(attr, i){
 const r = attr.getX(i), g = attr.getY(i), b = attr.getZ(i)
 if(attr.normalized && attr.array instanceof Uint8Array) return [r, g, b]
 return sRGB(r, g, b)
}
function materialColour(mat){
 const c = mat?.color
 return c ? sRGB(c.r, c.g, c.b) : [0.8, 0.8, 0.8]
}

function classify(o, g, mat){
 const a = g.attributes, u = mat?.uniforms || {}, defs = mat?.defines || {}
 const frag = mat?.fragmentShader || '', vert = mat?.vertexShader || ''
 const has = n => !!a[n]
 const brush = () => materialBrush(mat)

 if(has('wood') && has('flow') && has('growth'))
  return {cls: C.RIVEN, variant: 0, flags: 0, brush: texture(u.ink?.value) || texture(u.paintAtlas?.value) || texture(mat?.map)}
 if(has('bedding'))
  return {cls: C.SLATE, variant: has('tint') ? 1 : 0, flags: 0, brush: texture(u.brush?.value) || texture(mat?.map)}
 if(has('pigments'))
  return {cls: C.DALE, variant: 0, flags: 0, brush: texture(u.brush?.value) || texture(mat?.map)}
 if(has('inland'))
  return {cls: has('bed') ? C.SEA : C.SAND, variant: 0, flags: 0,
   brush: texture(u.brush?.value) || texture(u.paintAtlas?.value) || texture(mat?.map)}
 if(has('stoneDist'))
  return {cls: C.WATER, variant: 0, flags: 0, brush: texture(u.paintAtlas?.value) || texture(mat?.map)}
 if(has('section') && has('fall'))
  return {cls: C.BROOK, variant: 0, flags: 0, brush: texture(u.brush?.value) || texture(mat?.map)}
 if(has('extent'))
  return {cls: C.SWARD, variant: 0, flags: 0, brush: texture(u.paintAtlas?.value) || texture(u.brush?.value) || texture(mat?.map)}
 if(has('rise') && has('ink'))
  return {cls: C.GRASS, variant: 0, flags: 0, brush: texture(u.brush?.value) || texture(mat?.map)}
 if(has('paint') && has('chalk'))
  return {cls: C.HOUSE, variant: 0, flags: 0, brush: texture(u.paintAtlas?.value) || texture(mat?.map)}
 if(has('paint'))
  return {cls: C.GRAIN, variant: defs.WHEAT_FIELD ? 1 : 0, flags: 0,
   brush: texture(u.ink?.value) || texture(u.paintAtlas?.value) || texture(mat?.map)}
 if(has('color') && has('cool') && has('warm') && has('stroke'))
  return {cls: C.PLANT, variant: 0, flags: 0, brush: texture(u.brush?.value)}
 if(has('tint') && has('normal') && frag.includes('vec3 day=mix'))
  return {cls: C.WOLF, variant: 0, flags: 0, brush: null}
 if(u.detail && has('uv') && !has('color')){
  const file = defs.BUCKET_WATER ? 2 : defs.BARREL ? 1 : defs.RESOURCE_LUMBER ? 3 : defs.WHEELBARROW ? 4 : 0
  return {cls: C.KAYKIT, variant: file, flags: 0, brush: texture(mat?.map)}
 }
 if(has('normal') && (u.soilBounds !== undefined || u.slopeInk !== undefined || u.longTrail !== undefined || u.halfWidth !== undefined || frag.includes('soilBounds'))){
  const trail = (u.halfWidth?.value || 0) > 0 || !!o.userData?.trail
  const soil = texture(u.soilInk?.value), base = texture(u.brush?.value) || texture(mat?.map)
  return {cls: C.LAND, variant: trail ? 1 : 0, flags: 0, brush: trail && soil ? soil : base}
 }
 if(o.userData?.treePart === 'wood' || (has('color') && has('flex') && has('normal') &&
   (vert.includes('dye(color.r') || frag.includes('dye(color.r'))))
  return {cls: C.WOOD, variant: 0, flags: 0, brush: texture(u.paintAtlas?.value) || texture(mat?.map)}
 if(has('color') && has('uv') && !has('flex') && texture(u.brush?.value) && (frag.includes('texture2D(brush,coord)') || frag.includes('texture(brush,coord)')))
  return {cls: C.TEXTILE, variant: 0, flags: 0, brush: texture(u.brush?.value)}
 if(has('color') && has('flex')){
  let flags = 1, b = texture(u.paintAtlas?.value) || texture(mat?.map)
  const grassBrush = texture(u.brush?.value)
  if(frag.includes('stoneUV')){
   flags = 2
  }else if(grassBrush && (defs.MEADOW_WASH || frag.includes('breezeTint'))){
   flags = 4; b = grassBrush
  }
  return {cls: C.PLAIN, variant: 0, flags, brush: b}
 }
 if(mat?.isMeshBasicMaterial){
  if(mat.map && (mat.transparent || mat.blending === T.AdditiveBlending))
   return {cls: C.GLOW, variant: 0, flags: 0, brush: texture(mat.map)}
  if(mat.vertexColors)
   return {cls: C.CLOUD, variant: 0, flags: 0, brush: null}
  if(!mat.map)
   return {cls: C.FIRE, variant: 0, flags: 0, brush: null}
  return {cls: C.GLOW, variant: 0, flags: 0, brush: texture(mat.map)}
 }
 if(has('color') && has('uv') && texture(u.brush?.value))
  return {cls: C.TEXTILE, variant: 0, flags: 0, brush: texture(u.brush?.value)}
 return {cls: C.PLAIN, variant: 0, flags: 0, brush: brush()}
}

export function convert(o, id){
 if(!o || !o.geometry || !o.geometry.attributes?.position) return []
 const g = o.geometry
 if(g.isInstancedBufferGeometry || o.visible === false || o.userData?.shadowOnly) return []
 const mat = Array.isArray(o.material) ? o.material[0] : o.material
 if(mat && (mat.colorWrite === false || mat.visible === false)) return []
 const info = classify(o, g, mat)
 if(!info) return []
 const {cls, variant, flags, brush} = info
 const at = g.attributes, count = at.position.count
 if(!count) return []

 const matrices = []
 const temp = new T.Matrix4()
 if(o.isInstancedMesh){
  for(let i = 0; i < o.count; i++){
   o.getMatrixAt(i, temp)
   matrices.push(new T.Matrix4().multiplyMatrices(o.matrixWorld, temp))
  }
 }else matrices.push(o.matrixWorld)
 if(!matrices.length) return []

 const total = count * matrices.length
 const position = new Float32Array(total * 3)
 const normal = at.normal ? new Float32Array(total * 3) : null
 const uv = at.uv ? new Float32Array(total * 2) : null
 const A = new Float32Array(total * 4), B = new Float32Array(total * 4)
 const D = new Float32Array(total * 4), E = new Float32Array(total * 4)
 const hb = brush ? 1 : 0
 const p = new T.Vector3(), n = new T.Vector3(), nm = new T.Matrix3()

 const u = mat?.uniforms || {}
 const detail = Math.round(u.detail?.value || 0)
 const paintAttr = at.paint, tintAttr = at.tint
 const ca = at.color, cf = at.flex, ce = at.emission
 const ccol = materialColour(mat)

 function set4(arr, v, x, y, z, w){
  const k = v * 4
  arr[k] = x; arr[k + 1] = y; arr[k + 2] = z; arr[k + 3] = w
 }
 function writeColour(arr, v, c, w){ set4(arr, v, c[0], c[1], c[2], w) }

 for(let ins = 0; ins < matrices.length; ins++){
  const m = matrices[ins]
  nm.getNormalMatrix(m)
  let instColour = ccol
  if(cls === C.GLOW && o.isInstancedMesh && o.instanceColor){
   const ic = o.instanceColor
   instColour = sRGB(ic.getX(ins), ic.getY(ins), ic.getZ(ins))
  }
  const base = ins * count
  for(let i = 0; i < count; i++){
   const v = base + i
   p.fromBufferAttribute(at.position, i).applyMatrix4(m)
   position[v * 3] = p.x; position[v * 3 + 1] = p.y; position[v * 3 + 2] = p.z
   if(normal){
    n.fromBufferAttribute(at.normal, i).applyMatrix3(nm)
    if(n.lengthSq() > 1e-16) n.normalize()
    normal[v * 3] = n.x; normal[v * 3 + 1] = n.y; normal[v * 3 + 2] = n.z
   }
   if(uv){
    uv[v * 2] = at.uv.getX(i); uv[v * 2 + 1] = at.uv.getY(i)
   }
   set4(E, v, cls, variant, flags, hb)

   switch(cls){
    case C.WOOD: {
     const r = ca.getX(i), g1 = ca.getY(i), b1 = ca.getZ(i)
     writeColour(A, v, [r, g1, b1], 0)
     set4(B, v, 0, 0, 0, 0)
     set4(D, v, 0, 0, 0, 0)
     break
    }
    case C.PLANT: {
     const st = at.stroke
     const c0 = displayAttr(ca, i), cool = displayAttr(at.cool, i), warm = displayAttr(at.warm, i)
     writeColour(A, v, c0, st.getX(i))
     writeColour(B, v, cool, st.getY(i))
     writeColour(D, v, warm, st.getZ(i))
     break
    }
    case C.WOLF: {
     const t = [tintAttr.getX(i), tintAttr.getY(i), tintAttr.getZ(i)]
     writeColour(A, v, t, 0)
     set4(B, v, 0, 0, 0, 0); set4(D, v, 0, 0, 0, 0)
     break
    }
    case C.KAYKIT: {
     const px = at.position.getX(i) * 1000, py = at.position.getY(i) * 1000, pz = at.position.getZ(i) * 1000
     const sx = at.uv ? at.uv.getX(i) : 0, sy = at.uv ? at.uv.getY(i) : 0
     set4(A, v, px, py, pz, detail)
     set4(B, v, sx, sy, sx, 0)
     set4(D, v, 0, 0, 0, 0)
     break
    }
    case C.TEXTILE: {
     const c0 = displayAttr(ca, i)
     writeColour(A, v, c0, 1)
     set4(B, v, 0, 0, 0, 0); set4(D, v, 0, 0, 0, 0)
     break
    }
    case C.HOUSE: {
     const pr = paintAttr.getX(i), pg = paintAttr.getY(i)
     const pb = paintAttr.getZ(i), pm = paintAttr.getW(i)
     set4(A, v, pr, pg, pb, pm)
     set4(B, v, at.chalk ? at.chalk.getX(i) : 1, 0, 0, 0)
     set4(D, v, 0, 0, 0, 0)
     break
    }
    case C.SLATE: {
     if(variant === 1){
      const t = tintAttr
      set4(A, v, t.getX(i), t.getY(i), t.getZ(i), t.getW(i))
      const bd = at.bedding
      set4(B, v, bd.getX(i), bd.getY(i), bd.getZ(i), bd.getW(i))
      set4(D, v, 0, 0, 0, 0)
     }else{
      const ld = at.load
      set4(A, v, ld.getX(i), ld.getY(i), ld.getZ(i), ld.getW(i))
      const bd = at.bedding
      set4(B, v, bd.getX(i), bd.getY(i), bd.getZ(i), bd.getW(i))
      set4(D, v, at.retention ? at.retention.getX(i) : 0, 0, 0, 0)
     }
     break
    }
    case C.RIVEN: {
     const w = at.wood, gr = at.growth, fl = at.flow
     set4(A, v, w.getX(i), w.getY(i), w.getZ(i), 0)
     const ux = at.uv ? at.uv.getX(i) : 0, uy = at.uv ? at.uv.getY(i) : 0
     set4(B, v, ux, uy, gr.getX(i), gr.getY(i))
     set4(D, v, gr.getZ(i), fl.getX(i), fl.getY(i), fl.getZ(i))
     break
    }
    case C.LAND: {
     const rb = u.routeBounds?.value
     set4(A, v, rb?.x || 0, rb?.y || 0, rb?.z || 0, rb?.w || 0)
     set4(B, v, u.halfWidth?.value || 0, u.metresPerUnit?.value || 1, u.strokeScale?.value || 1, 0)
     set4(D, v, 0, 0, 0, 0)
     break
    }
    case C.DALE: {
     const pg = at.pigments
     set4(A, v, pg.getX(i), pg.getY(i), pg.getZ(i), 0)
     set4(B, v, 0, 0, 0, 0); set4(D, v, 0, 0, 0, 0)
     break
    }
    case C.WATER: {
     set4(A, v, at.stoneDist.getX(i), 0, 0, 0)
     set4(B, v, 0, 0, 0, 0); set4(D, v, 0, 0, 0, 0)
     break
    }
    case C.BROOK: {
     const s = at.section
     set4(A, v, s.getX(i), s.getY(i), s.getZ(i), s.getW(i))
     set4(B, v, at.fall.getX(i), at.uv ? at.uv.getX(i) : 0, at.uv ? at.uv.getY(i) : 0, 0)
     set4(D, v, 0, 0, 0, 0)
     break
    }
    case C.SEA: {
     set4(A, v, at.inland.getX(i), at.bed ? at.bed.getX(i) : 0, 0, 0)
     set4(B, v, 0, 0, 0, 0); set4(D, v, 0, 0, 0, 0)
     break
    }
    case C.SAND: {
     set4(A, v, at.inland.getX(i), 0, 0, 0)
     set4(B, v, 0, 0, 0, 0); set4(D, v, 0, 0, 0, 0)
     break
    }
    case C.GRASS: {
     const ink = at.ink
     const c0 = displayAttr(ink, i)
     writeColour(A, v, c0, at.rise.getX(i))
     set4(B, v, 0, 0, 0, 0); set4(D, v, 0, 0, 0, 0)
     break
    }
    case C.SWARD: {
     const ex = at.extent
     set4(A, v, ex.getX(i), ex.getY(i), 0, 0)
     set4(B, v, 0, 0, 0, 0); set4(D, v, 0, 0, 0, 0)
     break
    }
    case C.GRAIN: {
     const pa = paintAttr
     set4(A, v, pa.getX(i), pa.getY(i), pa.getZ(i), pa.getW(i))
     set4(B, v, 0, 0, 0, 0); set4(D, v, 0, 0, 0, 0)
     break
    }
    case C.CLOUD: {
     const c0 = ca ? displayAttr(ca, i) : ccol
     writeColour(A, v, c0, 1)
     set4(B, v, 0, 0, 0, 0); set4(D, v, 0, 0, 0, 0)
     break
    }
    case C.GLOW: {
     writeColour(A, v, instColour, 1)
     set4(B, v, 0, 0, 0, 0); set4(D, v, 0, 0, 0, 0)
     break
    }
    case C.FIRE: {
     writeColour(A, v, ccol, 1)
     set4(B, v, 0, 0, 0, 0); set4(D, v, 0, 0, 0, 0)
     break
    }
    default: { // PLAIN, including lit solids, tent, fire, stone groups and grass surfaces
     const c0 = ca ? displayAttr(ca, i) : ccol
     const flex = cf ? cf.getX(i) : 0
     const em = ce ? ce.getX(i) : 0
     writeColour(A, v, c0, flex)
     set4(B, v, em, (flags === 2 || flags === 4) ? 1 : 0, 0, 0)
     set4(D, v, 0, 0, 0, 0)
     break
    }
   }
  }
 }

 // Godot front faces are clockwise, opposite to Three.js.
 const src = g.index ? g.index.array : null
 const triangles = Math.floor((src ? src.length : count) / 3)
 const indices = new Int32Array(triangles * 3 * matrices.length)
 let w = 0
 for(let ins = 0; ins < matrices.length; ins++){
  const off = ins * count
  for(let t = 0; t < triangles; t++){
   const i0 = src ? src[t * 3] : t * 3
   const i1 = src ? src[t * 3 + 1] : t * 3 + 1
   const i2 = src ? src[t * 3 + 2] : t * 3 + 2
   if(i0 >= count || i1 >= count || i2 >= count) continue
   indices[w++] = off + i0
   indices[w++] = off + i2
   indices[w++] = off + i1
  }
 }
 const used = w
 const outIndices = used === indices.length ? indices : indices.slice(0, used)
 return [{
  kind: 'solid', position, normal, uv, a: A, b: B, c: D, d: E,
  indices: outIndices, brush: brush || null
 }]
}
