// Source-equivalent house gouache response (house-paint.js 125-212, wash at 09:00).
const vec3 HOUSE_HORIZON = vec3(0.56, 0.74, 0.92);

vec3 house_wash(vec3 ink, float sun, float leaf){
 float l = dot(ink, vec3(0.287, 0.59, 0.123));
 float soft = 0.09 + 0.03 * leaf;
 vec3 c = mix(ink, vec3(l), soft);
 c = c * 0.963 + vec3(0.034, 0.036, 0.028);
 vec3 cool = c * vec3(0.77, 0.86, 0.92) + vec3(0.015, 0.026, 0.051);
 vec3 warm = c * vec3(1.061, 1.044, 0.982) + vec3(0.025, 0.023, 0.014);
 // 09:00 has sky = (1, 0, 0), so wash() returns its daytime noon branch.
 return mix(ink, mix(cool, warm, sun), 0.24);
}

vec3 house_finish(vec3 shaded, vec3 full, float exposed, float open, float dryg,
  float mat, float leaf, float openSky, float camDist){
 vec3 color = mix(shaded, full, exposed) * open * (1.0 + 0.057 * dryg);
 if(openSky > 0.5){
  color = mix(color, HOUSE_HORIZON, 0.113 * smoothstep(22.0, 164.0, camDist));
 }
 vec3 result = house_wash(color, exposed, leaf);
 // mat == 5 post-wash adjustment vanishes at 09:00 (sky.x == 1).
 if(mat == 8.0) result = mix(result, vec3(0.999, 0.736, 0.266), 0.61);
 return clamp(result, 0.0, 1.0);
}

void house_paint(vec3 mass, vec3 dash, vec3 dry, vec3 pigment, float mat,
  vec3 axis, float contact, vec3 beam, float openSky, float camDist,
  out vec3 lit, out vec3 ambient){
 mat = floor(mat + 0.5);
 if(mat == 9.0) mat = 1.0;
 float v = mass.r * 0.74 + dash.r * 0.29 + dry.r * 0.124;
 float f = dot(axis, beam);
 float grain = mass.b * 0.66 + dash.b * 0.21;
 float temp = mass.g + 0.36 * dash.g;
 float k = 0.72;
 if(mat == 0.0) k = 0.662;
 else if(mat == 1.0) k = 0.98;
 else if(mat == 10.0) k = 0.86;
 else if(mat == 6.0) k = 1.16;
 else if(mat == 7.0) k = 0.61;
 float bristle = mass.r + 0.32 * dash.r + 0.117 * dry.b;
 vec3 warm = vec3(0.133, 0.043, -0.123);
 if(mat == 1.0) warm = vec3(0.195, 0.071, -0.081);
 else if(mat == 6.0) warm = vec3(0.141, 0.083, -0.034);
 vec3 pig = clamp(pigment * (1.0 + k * 0.51 * v) + (temp * warm + 0.071 * v) * k, 0.01, 1.0);
 float reach = clamp(beam.y * 1.07, 0.0, 1.0);
 float lean = clamp(0.5 + 0.5 * axis.y, 0.0, 1.0);
 float open = clamp(contact + v * 0.06, 0.257, 1.0);
 // Godot ATTENUATION carries direct occlusion; do not darken twice with mask.
 float mask = 0.0;
 float beamTone = f + 0.097 * bristle + 0.142 * v;
 float band = 0.358 * smoothstep(-0.05, 0.068, beamTone)
  + 0.35 * smoothstep(0.218, 0.366, beamTone)
  + 0.292 * smoothstep(0.483, 0.656, beamTone);
 float exposed = band * (1.0 - 0.94 * smoothstep(0.04, 0.88, mask + grain * 0.158));
 vec3 zenith = (pig * vec3(0.464, 0.555, 0.708) + vec3(0.032, 0.061, 0.106))
  * (0.54 + 0.74 * lean);
 vec3 honey = (pig * vec3(0.263, 0.187, 0.095) + vec3(0.061, 0.039, 0.021))
  * (0.61 + 0.4 * reach) * (1.0 - 0.81 * lean);
 vec3 shaded = (zenith + honey) * (0.892 + 0.111 * max(f, 0.0));
 vec3 full = pig * vec3(1.093, 1.019, 0.907) + vec3(0.067, 0.048, 0.027);
 if(mat == 1.0){
  shaded *= vec3(0.842, 0.709, 0.791);
  full = full * vec3(0.894, 0.826, 0.881) + vec3(0.009, 0.008, 0.015);
  exposed *= 0.638 + 0.34 * smoothstep(0.52, 0.949, beamTone);
 }
 if(mat == 10.0){
  shaded = shaded * vec3(0.881, 0.852, 0.991) + vec3(0.009, 0.003, 0.009);
  full = full * vec3(1.074, 0.912, 0.946) + vec3(0.042, 0.009, 0.008);
  exposed *= 0.49 + 0.45 * smoothstep(0.37, 0.97, beamTone);
 }
 if(mat == 2.0) shaded *= vec3(0.964, 0.904, 0.961);
 if(mat == 6.0) shaded *= vec3(0.697, 0.791, 0.741);
 if(mat == 7.0) shaded *= vec3(0.83, 0.89, 0.934);
 if(mat == 5.0){
  full = mix(full, vec3(0.638, 0.736, 0.783),
   smoothstep(0.355, 0.98, grain * 1.82 + f * 0.6) * 0.65);
 }
 if(openSky > 0.5){
  vec3 bounce = mix(vec3(1.0, 0.721, 0.377), HOUSE_HORIZON, smoothstep(0.04, 0.89, lean));
  float fleck = mass.g + 0.36 * dash.b;
  float soft = smoothstep(0.05, 0.86, open);
  shaded += bounce * (0.012 + 0.207 * pig) * soft;
  if(mat == 0.0 || mat == 3.0){
   float stone = smoothstep(-0.23, 0.27, bristle + 0.32 * fleck);
   vec3 mortar = mix(vec3(0.35, 0.519, 0.671), vec3(0.918, 0.847, 0.683),
    0.19 + 0.59 * stone);
   shaded = mix(shaded, mortar, 0.245);
   shaded += vec3(0.108, 0.086, 0.044) * (0.46 + 0.54 * stone) * (1.0 - mask) * soft;
   shaded *= 1.0 - vec3(0.184, 0.113, 0.038) * mask;
   full = mix(full, vec3(1.0, 0.918, 0.714), 0.297);
  }
  if(mat == 1.0){
   shaded = mix(shaded, vec3(0.44, 0.163, 0.213) + 0.24 * pig, 0.41);
   full = full * vec3(1.134, 1.094, 0.971) + vec3(0.04, 0.031, 0.025);
   exposed = mix(exposed, band * (1.0 - mask), 0.44);
  }
  open = mix(open, sqrt(open), 0.26);
 }
 float leaf = mat == 6.0 ? 1.0 : 0.0;
 lit = house_finish(shaded, full, exposed, open, dry.g, mat, leaf, openSky, camDist);
 ambient = house_finish(shaded, full, 0.0, open, dry.g, mat, leaf, openSky, camDist);
}
