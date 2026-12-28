shader_type spatial;
render_mode cull_disabled, specular_disabled, ambient_light_disabled;
#include "res://gallery/specimen_margin.gdshaderinc"
#include "res://gallery/house.gdshaderinc"

uniform vec3 sun = vec3(-0.88, 0.65, 0.22);
uniform float moment = 0.0;
uniform bool study_apple = false;
uniform int study_apple_start = 3420;
uniform float study_fruit = 38.0;
// Raw sRGB dye rows: 256 wide, any positive number of rows.
uniform sampler2D swatches : filter_linear, repeat_disable;
// Original gouache/bristle/mineral source texture, raw RGBA.
uniform sampler2D brush : filter_linear_mipmap, repeat_enable;

varying vec4 vA;
varying vec4 vB;
varying vec4 vC;
varying vec4 vD;
varying vec3 vWorld;
varying vec3 vN;
varying float vSun;
varying vec3 vWood;
varying vec3 vPeel;
varying float vHide;

float h21(vec2 p){
 vec3 q = fract(p.xyx * vec3(.1031, .1030, .0973));
 q += dot(q, q.yzx + 33.33);
 return fract((q.x + q.y) * q.z);
}
float vnoise(vec2 p){
 vec2 i = floor(p), f = fract(p);
 f = f * f * (3.0 - 2.0 * f);
 return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x),
  mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y);
}
float grain(vec2 p){
 vec2 i = floor(p), f = fract(p);
 f = f * f * (3.0 - 2.0 * f);
 return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x),
  mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y);
}
vec3 ramp3(vec3 a, vec3 b, vec3 c, float t){
 t = clamp(t, 0.0, 1.0);
 return mix(mix(a, b, clamp(t * 2.0, 0.0, 1.0)), c, clamp(t * 2.0 - 1.0, 0.0, 1.0));
}
vec3 dye(float row, float t){
 vec2 sz = vec2(textureSize(swatches, 0));
 vec2 uv = vec2(clamp(t, 0.002, 0.998), (clamp(row, 0.0, max(0.0, sz.y - 1.0)) + 0.5) / max(1.0, sz.y));
 return texture(swatches, uv).rgb;
}
vec3 galleryToLinear(vec3 c){
 return mix(c * 0.0773993808, pow(c * 0.9478672986 + vec3(0.0521327014), vec3(2.4)), step(vec3(0.04045), c));
}
// light.js washGLSL at the 9am sky (sky.x = 1, sky.y = 0), in display pigments.
vec3 galleryWash9(vec3 ink, float sunlight, float leaf){
 float l = dot(ink, vec3(.287, .59, .123));
 float soft = .09 + .03 * leaf;
 vec3 c = mix(ink, vec3(l), soft);
 c = c * .963 + vec3(.034, .036, .028);
 vec3 cool = c * vec3(.77, .86, .92) + vec3(.015, .026, .051);
 vec3 warm = c * vec3(1.061, 1.044, .982) + vec3(.025, .023, .014);
 return mix(ink, mix(cool, warm, sunlight), .24);
}
vec3 gallerySkin(vec3 c, float dab, float scatter){
 c *= 1.0 + .113 * dab;
 c += c.r * vec3(.118, .162, .104) * scatter;
 return c;
}

void vertex(){
 vA = CUSTOM0;
 vB = CUSTOM1;
 vC = CUSTOM2;
 vD = CUSTOM3;
 vWood = vec3(0.0);
 vPeel = vec3(0.0);
 vHide = 0.0;
 int cls = int(floor(CUSTOM3.x + 0.5));
 vec3 wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
 float t = moment;

 // Wind in leaves, grass blades and solid plants.
 float h = 0.0;
 if(cls == 3) h = CUSTOM0.w;
 else if(cls == 16) h = CUSTOM0.w;
 else if(cls == 17) h = CUSTOM1.y;
 else if(cls == 18) h = CUSTOM1.x;
 else if(cls == 0 && CUSTOM0.w > 0.02) h = CUSTOM0.w;
 if(h > 0.0){
  float k = clamp(h, 0.0, 1.5);
  float w = sin(t * 2.3 + wp.x * 1.7 + wp.z * 1.3) * 0.5 + 0.5;
  VERTEX.x += (w - 0.5) * 0.14 * k;
  VERTEX.z += (sin(t * 1.8 + wp.z * 2.1) * 0.5) * 0.08 * k;
 }
 // Moving water surfaces.
 if(cls == 12){
  VERTEX.y += sin(wp.x * 8.0 + wp.z * 6.0 - t * 2.2) * 0.012;
 }else if(cls == 13){
  VERTEX.y += sin(wp.x * 7.0 + wp.z * 9.0 - t * 2.8) * 0.016;
 }else if(cls == 14){
  VERTEX.y += sin(wp.x * 1.2 + wp.z * 2.1 - t * 1.7) * 0.018
   + cos(wp.z * 2.6 + t * 1.2) * 0.012;
 }else if(cls == 21){
  VERTEX.y += sin(t * 7.0 + wp.x * 11.0 + wp.z * 9.0) * 0.012;
  VERTEX.x += sin(t * 5.0 + wp.y * 13.0) * 0.008;
 }

 vWorld = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
 vec3 wn = mat3(MODEL_MATRIX) * NORMAL;
 if(length(wn) < 0.001) wn = vec3(0.0, 1.0, 0.0);
 vN = normalize(wn);
 vSun = dot(vN, normalize(sun));
 if(cls == 1){
  vWood = dye(CUSTOM0.x, CUSTOM0.y + CUSTOM0.z * vSun);
  int vid = int(VERTEX_ID);
  int row = int(floor(CUSTOM0.x + 0.5));
  bool confirmed = vid >= study_apple_start && vid < study_apple_start + 38 * 732;
  if(study_apple && confirmed){
   if(row == 1) vPeel = vN;
   if(row != 0){
    int group = (vid - study_apple_start) / 732;
    if(float(group) >= study_fruit) vHide = 1.0;
   }
  }
 }
}

void fragment(){
 if(vHide > 0.5) discard;
 int cls = int(floor(vD.x + 0.5));
 int variant = int(floor(vD.y + 0.5));
 int flags = int(floor(vD.z + 0.5));
 bool hasBrush = vD.w > 0.5;
 vec3 nW = normalize(vN);
 float facing = clamp(vSun, -1.0, 1.0);
 float up = nW.y;
 float dry = grain(vWorld.xz * 7.3 + vWorld.y * 1.9);
 float st = grain(vWorld.xz * 2.1 + vec2(vWorld.y * 3.3, 0.37));
 vec3 c = vA.rgb;
 float rough = 0.94;
 float emitAmt = 0.04;
 float keepAlbedo = 1.0;
 vec3 houseLit = vec3(0.0);
 vec3 houseAmb = vec3(0.0);
 bool houseSplit = false;

 if(cls == 1){ // WOOD: source per-vertex dye, 9am wash and shade split
  vec3 ink = vWood;
  float woodFacing = 0.68;
  float sunLit = clamp((0.93 - 0.72 * 0.0) * (0.84 + 0.20 * woodFacing), 0.05, 1.0);
  float sunShade = clamp((0.93 - 0.72) * (0.84 + 0.20 * woodFacing), 0.05, 1.0);
  vec3 litInk = galleryWash9(ink, sunLit, 0.0);
  vec3 shadeInk = galleryWash9(ink, sunShade, 0.0) * vec3(0.68, 0.735, 0.84);
  if(dot(vPeel, vPeel) > 0.01){
   vec3 pn = normalize(vPeel);
   vec2 pt = vec2(pn.x + 0.63 * pn.z, pn.y - 0.31 * pn.z);
   float dab = grain(pt * vec2(12.0, 8.0)) - 0.49;
   float scatter = smoothstep(0.68, 0.92, dot(pn, normalize(sun)) + 0.32 * dab);
   litInk = gallerySkin(litInk, dab, scatter);
   shadeInk = gallerySkin(shadeInk, dab, scatter);
  }
  houseLit = galleryToLinear(litInk);
  houseAmb = galleryToLinear(shadeInk);
  houseSplit = true;
  rough = 0.88;
 }else if(cls == 3){ // PLANT: cool/base/warm pigments and dry fibres
  float l = facing;
  c = mix(vB.rgb, vA.rgb, 0.20 + 0.80 * smoothstep(-0.46, 0.22, l));
  c = mix(c, vC.rgb, smoothstep(0.26, 0.92, l) * 0.84);
  float tile = vC.w;
  vec2 paper = (vec2(mod(tile, 2.0), floor(tile * 0.5)) + 0.018 + 0.964 * UV) * 0.5;
  float tip = texture(brush, paper).r - 0.5;
  c *= 0.86 + 0.43 * tip;
  float rib = abs(UV.x - 0.5) * 2.0;
  float mid = 1.0 - smoothstep(0.015, 0.07, rib);
  if(vB.w > 0.5) c *= 1.0 + 0.27 * mid * smoothstep(0.3, 0.8, UV.y);
  if(vB.w > 1.5){
   float edge = smoothstep(0.72, 0.94, rib + 0.12 * tip);
   c = mix(c, c * 1.26 + vec3(0.20, 0.20, 0.11), edge * 0.70);
  }
  c *= 0.90 + 0.18 * smoothstep(0.0, 0.8, UV.y);
  c += vec3(0.05, 0.06, 0.04);
  rough = 0.80;
 }else if(cls == 4){ // WOLF: display-space winter coat bands
  float l = clamp(0.48 + 0.36 * facing + 0.21 * up, 0.0, 1.0);
  float bands = 0.23 * smoothstep(0.18, 0.23, l) + 0.45 * smoothstep(0.41, 0.46, l)
   + 0.32 * smoothstep(0.77, 0.82, l);
  l = mix(l, bands, 0.65);
  vec3 day = mix(vec3(0.563, 0.659, 0.762), vec3(1.06, 1.021, 0.932), l);
  c = vA.rgb * day + vA.rgb * 0.07 * smoothstep(0.35, 0.95, up);
  rough = 0.82;
 }else if(cls == 5){ // KAYKIT: paint.js oak/iron/ripple by detail and uv swatch
  vec3 mm = vA.xyz;
  float detail = floor(vA.w + 0.5);
  float swatch = vB.z;
  float value = 0.49 + 0.31 * facing + 0.17 * (grain(mm.xy * 0.081 + mm.z * 0.041) - 0.46);
  vec3 oak = ramp3(vec3(0.225, 0.115, 0.145), vec3(0.71, 0.332, 0.15),
   vec3(1.0, 0.803, 0.408), value + 0.18 * (grain(mm.xy * 0.13 + mm.z * 0.04) - 0.5));
  vec3 iron = ramp3(vec3(0.095, 0.108, 0.151), vec3(0.245, 0.321, 0.305),
   vec3(0.699, 0.735, 0.536), value + 0.09 * (grain(mm.xy * 0.19) - 0.5));
  if(detail == 1.0){
   c = iron;
  }else if(detail >= 2.0 && detail <= 4.0){
   c = oak;
  }else{
   float isWater = variant == 2 ? step(swatch, 0.18) : 0.0;
   float isIron = variant == 2 ? step(0.18, swatch) * step(swatch, 0.45)
    : variant == 1 ? step(0.18, swatch) * step(swatch, 0.45) : 0.0;
   if(isWater > 0.5){
    float band = sin(mm.x * 0.53 + mm.z * 0.31) * 0.5 + 0.5;
    c = mix(vec3(0.06, 0.24, 0.245), vec3(0.63, 0.897, 0.767),
     clamp(0.35 + 0.42 * band + 0.25 * (grain(mm.xz * 0.09) - 0.5), 0.0, 1.0));
    c = mix(c, vec3(1.0, 0.977, 0.782), smoothstep(0.74, 0.88, band) * 0.72);
   }else if(isIron > 0.5){
    c = iron;
   }else if(variant == 4 && swatch < 0.5){
    c = iron;
   }else{
    vec2 boards = variant == 3 ? vec2(mm.x * 0.071 + mm.z * 0.047, mm.y * 0.019)
     : variant == 4 ? vec2(mm.y * 0.056, mm.x * 0.061 + mm.z * 0.071)
     : vec2(atan(mm.z, mm.x) * 2.55, mm.y * 0.011);
    float seam = fract(boards.x) * 2.0;
    float band = smoothstep(0.04, 0.09, min(seam, 2.0 - seam));
    float fibre = grain(boards * vec2(7.0, 2.2));
    c = oak * (0.73 + 0.42 * fibre) * mix(0.68, 1.0, band);
    if(variant == 3 && abs(mm.x) > 309.0 * step(250.0, abs(mm.x))){
     float rr = length(vec2(mm.z, mm.y) * 0.019) * 5.0;
     c = mix(c, vec3(1.0, 0.80, 0.42), 0.45 * smoothstep(0.45, 0.75, fract(rr)));
    }
   }
  }
  c *= 0.91 + 0.16 * dry;
  rough = detail == 1.0 ? 0.48 : 0.82;
 }else if(cls == 6){ // TEXTILE / rug
  if(hasBrush) c *= texture(brush, UV).rgb;
  c *= 0.79 + 0.38 * dry;
  rough = 0.96;
 }else if(cls == 7){ // PAINTED HOUSES: shared gouache response with details cat 1
  vec3 mass = vec3(0.0);
  vec3 dash = vec3(0.0);
  vec3 dry_tex = vec3(0.0);
  if(hasBrush){
   mass = texture(brush, UV * 0.766).rgb - 0.5;
   dash = texture(brush, vec2(UV.y, -UV.x) * 2.71 + 0.237).rgb - 0.5;
   dry_tex = texture(brush, UV * 7.33 + 0.512).rgb - 0.5;
  }
  vec3 axis = nW * (FRONT_FACING ? 1.0 : -1.0);
  // OPEN_SKY is undefined in gallery; baked house.farm impasto has k2.w=0.
  house_paint(mass, dash, dry_tex, vA.rgb, floor(vA.w * 255.0 + 0.5),
   axis, vB.x, normalize(sun), 0.0, distance(vWorld, CAMERA_POSITION_WORLD),
   houseLit, houseAmb);
  houseSplit = true;
  rough = 0.91;
 }else if(cls == 8){ // SLATE / SHALE
  vec3 pat = hasBrush ? texture(brush, vWorld.xz * 0.19 + vec2(vWorld.y * 0.23, -vWorld.y * 0.17)).rgb : vec3(0.5);
  float bx = pat.r;
  float strata = grain(vWorld.xz * 2.2 + vec2(vWorld.y * 6.1, 0.0));
  if(variant == 1){
   float tone = vA.x, clearance = vA.y, lichen = vA.z, moss = vA.w;
   c = mix(vec3(0.16, 0.19, 0.18), vec3(0.43, 0.46, 0.40),
    clamp(0.42 + tone + 0.36 * (bx - 0.5) + 0.22 * (strata - 0.5), 0.0, 1.0));
   c = mix(c, vec3(0.25, 0.32, 0.25), lichen * 0.30);
   c = mix(c, vec3(0.22, 0.30, 0.18), smoothstep(0.36, 0.86, moss * 0.80 + 0.26 * strata));
   float wet = 1.0 - smoothstep(0.03, 0.25, clearance + 0.08 * (strata - 0.5));
   c = mix(c, mix(c, vec3(0.15, 0.20, 0.20), 0.62) + vec3(0.17, 0.23, 0.22) * smoothstep(0.55, 0.95, bx), wet);
   c += wet * smoothstep(0.35, 0.9, up) * vec3(0.12, 0.16, 0.14);
   rough = mix(0.82, 0.26, wet);
  }else{
   float tone = vA.x + 0.16 * vA.y;
   float moss = vC.x;
   c = mix(vec3(0.18, 0.21, 0.19), vec3(0.46, 0.48, 0.41),
    clamp(0.42 + tone + 0.36 * (bx - 0.5) + 0.24 * (strata - 0.5), 0.0, 1.0));
   c = mix(c, vec3(0.24, 0.32, 0.18), smoothstep(0.56, 0.92, moss * 0.72 + 0.34 * strata) * 0.78);
   c += vec3(0.09, 0.08, 0.045) * smoothstep(0.3, 0.9, up) * 0.35;
   rough = 0.86;
  }
  c *= 0.84 + 0.28 * (bx * 0.5 + strata * 0.5);
 }else if(cls == 9){ // RIVEN STUMP: silver-grey bark, cut ends and low foot moss
  float height = vA.x;
  vec3 wood = vec3(0.613, 0.626, 0.636)
   + vec3(0.085, 0.028, -0.032) * clamp(max(0.0, vA.y) * 1.3 + vA.z, 0.0, 1.0);
  float band = smoothstep(-0.36, 0.70, dot(nW, normalize(sun)));
  wood *= mix(vec3(0.40, 0.46, 0.56), vec3(1.34, 1.27, 1.11), band);
  wood *= 1.0 - 0.43 * smoothstep(0.07, 0.54, -vA.y);
  float stroke = 0.0;
  if(hasBrush){
   float tx = texture(brush, vec2(UV.x * 0.27, UV.y * 0.11) + vec2(0.13, 0.21)).r;
   stroke = clamp(tx - 0.5, -0.5, 0.5);
  }
  wood *= 1.0 + 0.18 * stroke;
  float foot = (1.0 - smoothstep(0.0, 1.05, abs(height))) * smoothstep(0.16, 0.72, up);
  vec3 moss = vec3(0.27, 0.33, 0.16) * mix(vec3(0.52, 0.58, 0.66), vec3(1.12, 1.08, 0.94), band);
  wood = mix(wood, moss, foot * 0.52);
  c = clamp(wood, 0.0, 1.0);
  rough = 0.96;
 }else if(cls == 10){ // PAINTED TERRAIN and TRAIL
  float n1 = vnoise(vWorld.xz * 0.72 + vWorld.y * 0.21);
  float n2 = vnoise(vWorld.xz * 2.15 + vec2(0.3, 0.7));
  vec3 grass = mix(vec3(0.30, 0.36, 0.24), vec3(0.56, 0.57, 0.34), smoothstep(0.25, 0.80, n1));
  vec3 soil = mix(vec3(0.52, 0.40, 0.25), vec3(0.78, 0.63, 0.40), n2);
  c = mix(grass, soil, smoothstep(0.42, 0.78, vnoise(vWorld.xz * 0.29 + 0.13) + 0.22 * (1.0 - max(up, 0.0))));
  if(hasBrush){
   if(variant == 1){
    vec2 tuv = (vWorld.xz - vA.xy) * vA.zw;
    if(tuv.x >= 0.0 && tuv.y >= 0.0 && tuv.x <= 1.0 && tuv.y <= 1.0){
     vec3 tx = texture(brush, tuv).rgb;
     vec3 trail = vec3(0.72, 0.59, 0.38) * (0.72 + 0.56 * dot(tx, vec3(0.333)));
     c = mix(c, mix(tx, trail, 0.32), 0.88);
    }else{
     c = mix(c, texture(brush, vWorld.xz * 0.23).rgb, 0.43);
    }
   }else{
    c = mix(c, texture(brush, vWorld.xz * 0.23 + vWorld.y * 0.07).rgb, 0.62);
   }
   c *= 0.82 + 0.32 * dry;
  }
  if(variant == 0){
   vec3 ground = mix(vec3(0.60, 0.46, 0.23), vec3(0.93, 0.78, 0.48), n1);
   c = mix(ground, c, 0.18);
  }
  c *= 0.86 + 0.24 * max(up, 0.0);
  rough = 0.98;
 }else if(cls == 11){ // DALE / valley slopes
  float tone = vA.x;
  float n = vnoise(vWorld.xz * 0.82 + vWorld.y * 0.16);
  vec3 grass = mix(vec3(0.38, 0.47, 0.20), vec3(0.74, 0.81, 0.36),
   clamp(tone, 0.0, 1.0));
  float tx = hasBrush ? texture(brush, vWorld.xz * 0.23 + vec2(vWorld.y * 0.07, 0.0)).r
   : 0.5 + 0.5 * n;
  grass *= 0.94 + 0.12 * tx;
  float steep = 1.0 - smoothstep(0.58, 0.84, up);
  float broken = clamp(0.78 + 0.34 * (n - 0.5) + 0.24 * (tx - 0.5), 0.0, 1.0);
  vec3 slate = mix(vec3(0.16, 0.19, 0.22), vec3(0.32, 0.35, 0.38),
   clamp(0.30 + 0.55 * n + 0.30 * (tx - 0.5), 0.0, 1.0));
  c = mix(grass, slate, steep * broken);
  float side = smoothstep(-0.38, 0.68, facing);
  c *= mix(vec3(0.62, 0.72, 0.84), vec3(1.12, 1.08, 0.92), side);
  c *= 0.90 + 0.14 * max(up, 0.0);
  rough = 0.98;
 }else if(cls == 12){ // CAMP RIVER
  vec2 q = UV;
  float x = q.x, z = q.y;
  float drift = z - moment * 0.57;
  float n1 = vnoise(vec2(14.0 * x + sin(z * 5.0), drift * 5.2));
  float n2 = vnoise(vec2(x * 5.0 + 2.1 * n1, drift * 6.7 + 1.3));
  float pool = 0.38 + 0.26 * n1 + 0.12 * n2 + 0.08 * sin(3.7 * z)
   - 0.24 * smoothstep(0.55, 1.0, abs(x)) - 0.12 * (1.0 - smoothstep(0.0, 0.16, abs(vA.x)));
  c = vec3(0.118, 0.248, 0.245);
  c = mix(c, vec3(0.159, 0.335, 0.322), smoothstep(0.21, 0.27, pool));
  c = mix(c, vec3(0.205, 0.422, 0.398), smoothstep(0.35, 0.42, pool));
  c = mix(c, vec3(0.260, 0.525, 0.485), smoothstep(0.47, 0.54, pool));
  c = mix(c, vec3(0.459, 0.704, 0.608), smoothstep(0.64, 0.73, pool));
  float fleck = vnoise(vec2(x * 26.0 + z * 7.0, drift * 21.0))
   * vnoise(vec2(x * 9.0 - drift * 13.0, z * 19.0 + 4.1));
  if(hasBrush){
   vec3 tx = texture(brush, vec2(x * 0.31 + z * 0.07, drift * 0.19) + 0.07 * (n1 - 0.5)).rgb;
   c = mix(c, c * (0.56 + 0.90 * tx), 0.42);
   c = mix(c, vec3(0.98, 0.96, 0.83), smoothstep(0.42, 0.58, fleck + 0.05 * n2) * 0.82);
  }else{
   c = mix(c, vec3(0.98, 0.96, 0.83), smoothstep(0.46, 0.62, fleck + 0.05 * n2) * 0.60);
  }
  float foam = smoothstep(0.68, 0.86, n2 * 0.6 + n1 * 0.4 + 0.25 * smoothstep(0.0, 0.2, abs(z + 1.76) - 0.0) * 0.0);
  c = mix(c, vec3(0.80, 0.90, 0.78), foam * 0.55);
  c += vec3(0.02, 0.04, 0.05) * (facing - 0.35);
  rough = 0.34;
 }else if(cls == 13){ // VALLEY BROOK / silver mountain stream
  float x = UV.x, drift = UV.y - moment * 0.62;
  vec2 w = vWorld.xz;
  float n1 = vnoise(vec2(drift * 0.85 + 0.3, x * 0.52));
  float n2 = vnoise(vec2(x * 3.2 + drift * 0.43, drift * 2.7));
  float w1 = vnoise(w * 2.7 + vec2(0.31 * moment, -0.43 * moment));
  float w2 = vnoise(w * 6.9 + vec2(-0.57 * moment, -1.13 * moment) + 0.35 * w1);
  float edge = smoothstep(0.55, 1.0, abs(x));
  float rapid = smoothstep(0.04, 0.33, vB.x);
  float val = 0.41 + 0.25 * n1 + 0.15 * n2 + 0.20 * (w1 - 0.5) + 0.12 * (w2 - 0.5)
   - 0.16 * smoothstep(0.58, 0.88, w2) - 0.20 * edge;
  c = vec3(0.085, 0.175, 0.225);
  c = mix(c, vec3(0.240, 0.325, 0.415), smoothstep(0.27, 0.33, val));
  c = mix(c, vec3(0.375, 0.460, 0.560), smoothstep(0.42, 0.48, val));
  c = mix(c, vec3(0.510, 0.595, 0.700), smoothstep(0.53, 0.59, val));
  c = mix(c, vec3(0.645, 0.715, 0.805), smoothstep(0.65, 0.71, val));
  c = mix(c, vec3(0.760, 0.820, 0.885), smoothstep(0.79, 0.84, val));
  if(hasBrush){
   float tx = texture(brush, vec2(x * 0.47 + drift * 0.05, drift * 0.22)).r;
   c *= 0.95 + 0.10 * tx;
  }
  float streak = vnoise(w * 8.3 + vec2(0.47 * moment, -0.83 * moment) + 0.4 * w1);
  float foamMask = smoothstep(0.66, 0.90, 0.44 * n2 + 0.30 * n1 + 0.30 * streak
   + 0.24 * rapid + 0.14 * vA.y);
  float foam = foamMask * smoothstep(0.34, 0.58, w1);
  c = mix(c, vec3(0.80, 0.90, 0.91), foam * 0.76);
  c = mix(c, vec3(0.955, 0.975, 0.985), smoothstep(0.82, 0.96,
   foamMask * smoothstep(0.42, 0.66, w1) + 0.10 * w2) * 0.52);
  c += vec3(0.04, 0.05, 0.06) * smoothstep(-0.05, 0.5, facing);
  rough = 0.26;
 }else if(cls == 14){ // COAST SEA
  float x = vWorld.x, z = vWorld.z, t = moment;
  float s = -vA.x;
  float n = vnoise(vec2(x * 0.37 + 0.13 * t, z * 0.45 - 0.09 * t));
  float w1 = vnoise(vec2(x * 0.61 + z * 0.23 + 0.19 * t, z * 0.57 - x * 0.17 - 0.14 * t));
  float w2 = vnoise(vec2(x * 1.83 - z * 0.47 - 0.31 * t, z * 1.61 + x * 0.39 + 0.27 * t));
  float wave = 2.0 * (w1 - 0.5) + 0.6 * (w2 - 0.5);
  float depth = s + 4.2 * (n - 0.5) + 0.5 * wave;
  c = mix(vec3(0.388, 0.536, 0.49), vec3(0.128, 0.269, 0.331), smoothstep(0.1, 4.1, depth));
  c = mix(c, vec3(0.143, 0.309, 0.406), smoothstep(3.0, 9.0, depth + 2.0 * n));
  c = mix(c, vec3(0.112, 0.256, 0.357), smoothstep(8.0, 18.0, depth + 2.5 * n));
  if(hasBrush){
   float tx = texture(brush, vec2(x * 0.031 + 0.013 * t, z * 0.11)).r;
   c *= 0.95 + 0.10 * tx;
  }
  float foam = smoothstep(0.72, 0.94, wave * 0.5 + 0.5 + 0.22 * (n - 0.5)) * (1.0 - smoothstep(0.2, 4.0, s));
  c = mix(c, vec3(0.74, 0.82, 0.78), foam * 0.56);
  float shoreFoam = (1.0 - smoothstep(0.0, 1.25, abs(vA.x))) * smoothstep(0.42, 0.82, n) * 0.40;
  c = mix(c, vec3(0.86, 0.89, 0.82), shoreFoam);
  c += vec3(0.03, 0.05, 0.06) * smoothstep(-0.2, 0.5, facing);
  rough = 0.28;
 }else if(cls == 15){ // COAST SAND
  float x = vWorld.x, z = vWorld.z, d = vA.x, t = moment;
  float n1 = vnoise(vec2(x * 0.61 + 0.1 * z, z * 0.53));
  float n2 = vnoise(vec2(x * 2.25, z * 1.83));
  c = mix(vec3(0.467, 0.337, 0.245), vec3(0.70, 0.56, 0.394), smoothstep(0.24, 0.72, n1 * 0.58 + n2 * 0.42));
  if(hasBrush){
   float tx = texture(brush, vec2(x * 0.055, z * 0.048)).r;
   c *= 0.95 + 0.10 * tx;
  }
  c *= 0.88 + 0.24 * dry;
  float swell = vnoise(vec2(x * 0.43 + 0.13 * t, z * 0.37 - 0.17 * t));
  float reach = 0.33 + 0.28 * 0.6 + 0.20 * (n1 - 0.5) + 0.20 * (n2 - 0.5);
  float wet = 1.0 - smoothstep(reach - 0.07, reach + 0.10, d + 0.14 * (n1 - 0.5));
  float tide = 1.0 - smoothstep(0.01, 0.09, abs(d - (0.52 + 0.32 * swell + 0.18 * (n2 - 0.5))));
  c = mix(c, mix(vec3(0.373, 0.285, 0.240), vec3(0.436, 0.488, 0.448), 0.56), wet * 0.72);
  c = mix(c, vec3(0.66, 0.69, 0.60), tide * 0.52);
  c *= 0.88 + 0.24 * max(up, 0.0);
  rough = 0.96;
 }else if(cls == 16){ // SHORT FIELD GRASS
  float draught = vA.w;
  float f = abs(facing);
  c = vA.rgb * (0.80 + 0.42 * f) * (0.86 + 0.30 * smoothstep(0.0, 0.35, vWorld.y));
  c = mix(c, c * vec3(1.14, 1.10, 0.84) + vec3(0.06, 0.05, 0.01), clamp(draught * 3.0 + 0.2, 0.0, 1.0) * 0.42);
  c *= 0.86 + 0.28 * dry;
  rough = 0.87;
 }else if(cls == 17){ // WILD AWN SWARD
  float cover = vA.x, h = vA.y;
  float wide = hasBrush ? texture(brush, vWorld.xz * 0.37 + vec2(0.11, 0.27)).r : vnoise(vWorld.xz * 1.7);
  float n = vnoise(vWorld.xz * 4.2 + vec2(moment * 0.05, 0.3));
  float crest = smoothstep(0.24, 0.86, 0.46 * wide + 0.34 * n + 0.21 * smoothstep(0.0, 0.8, cover));
  vec3 base = mix(vec3(0.37, 0.226, 0.095), vec3(0.626, 0.437, 0.175), smoothstep(0.12, 0.9, cover));
  c = mix(base, vec3(0.976, 0.744, 0.331), crest * (0.34 + 0.66 * smoothstep(0.12, 0.85, cover)));
  float hedge = smoothstep(0.58, 0.84, wide + 0.22 * (n - 0.5) + 0.10 * (dry - 0.5));
  c = mix(c, vec3(0.27, 0.31, 0.145), hedge * 0.58);
  c *= 0.84 + 0.28 * wide + 0.16 * (n - 0.5);
  c += vec3(0.09, 0.075, 0.035) * smoothstep(0.45, 0.9, facing) * 0.35;
  rough = 0.90;
 }else if(cls == 18){ // GOLDEN EARS / GRAIN
  float h = vA.x, tone = vA.y, honey = vA.z, relief = vA.w;
  float sw = hasBrush ? texture(brush, vec2(vWorld.x * 0.43 + vWorld.z * 0.19, vWorld.y * 1.6 + tone * 0.3)).r
   : vnoise(vWorld.xz * 7.0 + vWorld.y * 3.0);
  float n = vnoise(vWorld.xz * 3.5 + vWorld.y * 1.3);
  vec3 dark = mix(vec3(0.136, 0.079, 0.058), vec3(0.367, 0.203, 0.092), smoothstep(-0.02, 0.12, h));
  vec3 bright = mix(vec3(0.686, 0.405, 0.127), vec3(1.0, 0.796, 0.353),
   clamp(0.13 + 0.37 * sw + 0.21 * n + 0.13 * h, 0.0, 1.0));
  c = mix(dark, bright, clamp(h * (0.62 + 0.38 * max(facing, 0.0)) + 0.24 * sw, 0.0, 1.0));
  c += vec3(0.12, 0.11, 0.08) * smoothstep(0.62, 0.95, sw) * max(facing, 0.0) * (0.4 + 0.6 * h);
  c = mix(c, vec3(1.0, 0.88, 0.58), clamp(honey * 0.42 * max(facing, 0.0) + relief * 0.10, 0.0, 1.0));
  c *= 0.80 + 0.28 * max(facing, 0.0);
  rough = 0.86;
 }else if(cls == 19){ // CLOUD RIBBONS
  c = mix(vA.rgb, vec3(0.92, 0.90, 0.84), 0.12 + 0.10 * dry);
  emitAmt = 0.16;
  rough = 1.0;
 }else if(cls == 20){ // INSTANCED FIREFLIES / LANTERN GLOW
  vec4 tx = hasBrush ? texture(brush, UV) : vec4(1.0);
  if(!hasBrush || tx.a < 0.85) discard;
  float flicker = 0.86 + 0.14 * sin(moment * 7.0 + vWorld.x * 5.0 + vWorld.z * 7.0);
  c = vA.rgb * (0.74 + 0.55 * tx.a) * flicker;
  emitAmt = 1.05;
  keepAlbedo = 0.0;
  rough = 1.0;
 }else if(cls == 21){ // CAMP FLAME
  float flicker = 0.86 + 0.20 * sin(moment * 7.0 + vWorld.x * 13.0) + 0.10 * sin(moment * 13.0 + vWorld.y * 17.0);
  c = mix(vA.rgb, vec3(1.0, 0.94, 0.60), 0.40 * smoothstep(0.0, 0.8, up));
  c = mix(c, vec3(1.0, 0.82, 0.42), 0.16 * smoothstep(0.45, 1.0, up));
  c *= flicker;
  emitAmt = 1.18;
  keepAlbedo = 0.10;
  rough = 1.0;
 }else{ // PLAIN: solids, tent cloth, fire-hearth stones, shrine and grass surfaces
  c = vA.rgb;
  float flex = vA.w;
  float em = vB.x;
  if(flex < -0.5){ // mineral stones, fire rings and boulders
   float val = dot(c, vec3(0.28, 0.61, 0.11)) * 11.0;
   c += 0.72 * (floor(val) + smoothstep(0.42, 0.58, fract(val)) - val) / 11.0;
   float moss = smoothstep(0.38, 0.86, up + 0.16 * (dry - 0.5)) * smoothstep(0.35, 0.72, st);
   c = mix(c, vec3(0.25, 0.31, 0.16) + 0.10 * (dry - 0.5), moss * 0.58);
   c *= 0.76 + 0.32 * up + 0.18 * max(facing, 0.0);
   if(hasBrush && flags != 2){
    vec3 tx = texture(brush, vWorld.xz * 0.21 + vec2(vWorld.y * 0.13, 0.0)).rgb;
    c *= 0.78 + 0.45 * tx.r;
   }
   c *= 0.84 + 0.28 * dry;
   float lum = dot(c, vec3(0.299, 0.587, 0.114));
   c += vec3(0.095, 0.125, 0.10) * (1.0 - smoothstep(0.05, 0.22, lum));
   rough = 0.90;
  }else if(flags == 4){ // grassland painted surface
   float amt = 0.42 + 0.58 * smoothstep(-0.01, 0.08, c.g - c.r);
   vec2 w = vWorld.xz;
   float broad = hasBrush ? texture(brush, w * 0.137).r - 0.5 : vnoise(w * 0.6) - 0.5;
   float fine = hasBrush ? texture(brush, mat2(vec2(0.34, -0.22), vec2(0.22, 0.34)) * w).r - 0.5 : vnoise(w * 2.7) - 0.5;
   float leaf = hasBrush ? texture(brush, w * 0.28 + vec2(0.27, 0.51) + 0.012 * broad).r - 0.5 : dry - 0.5;
   float mark = amt * (1.02 * broad + 0.72 * fine) + 0.15 * (leaf + (dry - 0.5));
   if(c.g - c.r > 0.0) c *= 1.0 + mark * vec3(1.22, 0.94, 0.61);
   else c *= 1.0 + 0.55 * mark * vec3(1.15, 0.97, 0.72);
   c += vec3(0.028, 0.034, 0.018) * (dry - 0.5);
  }else{
   if(flags == 1){ // tent cloth, hearth wood and lit rigid props
    vec3 tone = mix(vec3(0.56, 0.66, 0.83), vec3(1.08, 1.0, 0.88),
     smoothstep(-0.34, 0.68, facing + 0.14 * (dry - 0.5)));
    c *= tone;
    c = mix(c, c * vec3(1.13, 1.03, 0.88) + vec3(0.035, 0.02, 0.0),
     smoothstep(0.24, 0.72, facing) * 0.42);
    c *= 0.88 + 0.24 * dry;
   }else if(flags == 2){ // shrine wood, lacquer and tile
    if(hasBrush && vB.y > 0.5) c *= texture(brush, UV).rgb;
    float brushy = grain(vWorld.xz * vec2(4.7, 6.2) + vec2(vWorld.y * 1.9, 0.0));
    c *= 0.82 + 0.28 * brushy;
    vec3 tone = mix(vec3(0.55, 0.66, 0.83), vec3(0.98, 0.97, 0.93), smoothstep(-0.42, 0.05, facing));
    tone = mix(tone, vec3(1.18, 1.12, 0.98), smoothstep(0.25, 0.68, facing));
    c *= tone;
    c = mix(c, vec3(0.78, 0.87, 0.96), smoothstep(0.72, 0.98, up) * 0.18);
    c += vec3(0.06, 0.058, 0.052);
   }else if(flex > 0.02){ // plant daubs and flower solids
    c *= 0.86 + 0.28 * max(facing, 0.0) + 0.11 * up;
    c = mix(c, c * vec3(1.12, 1.06, 0.85) + vec3(0.04, 0.035, 0.01), smoothstep(0.0, 0.25, flex) * 0.38);
    c *= 0.88 + 0.24 * dry;
    rough = 0.82;
   }else{ // plain pigment solids
    if(hasBrush) c *= 0.78 + 0.44 * texture(brush, vWorld.xz * 0.17 + vWorld.y * 0.09).r;
    c *= 0.86 + 0.24 * max(facing, 0.0) + 0.08 * up;
    c *= 0.88 + 0.24 * dry;
    rough = 0.94;
   }
  }
  if(em > 0.0){
   float wick = 0.70 + 0.30 * sin(moment * 8.0 + vWorld.x * 9.0 + vWorld.y * 5.0);
   c = mix(c, c * vec3(1.08, 0.92, 0.67), clamp(em * 0.8, 0.0, 1.0));
   emitAmt += em * 0.88 * wick;
  }
 }

 if(houseSplit){
  float margin = specimen_margin_amount(vWorld.xz);
  ALBEDO = max(houseLit - houseAmb, vec3(0.0)) * margin;
  ROUGHNESS = clamp(rough, 0.08, 1.0);
  METALLIC = 0.0;
  SPECULAR = 0.05;
  EMISSION = mix(vec3(1.0), houseAmb, margin);
 }else{
  c = max(c, vec3(0.0));
  float margin = specimen_margin_amount(vWorld.xz);
  ALBEDO = c * keepAlbedo * 0.36 * margin;
  ROUGHNESS = clamp(rough, 0.08, 1.0);
  METALLIC = 0.0;
  SPECULAR = 0.05;
  vec3 emission = c * (0.64 * keepAlbedo + emitAmt);
  EMISSION = mix(vec3(1.0), emission, margin);
 }
}

void light(){
 DIFFUSE_LIGHT += vec3(ATTENUATION);
}
