shader_type spatial;
render_mode cull_disabled, ambient_light_disabled, specular_disabled, alpha_to_coverage;
#include "valley_weather.gdshaderinc"
#include "valley_cloud.gdshaderinc"
// One opaque batch shader for the stump valley. UV2.x = role, UV2.y = tone.
// Ground, slate and grass evaluate their shadow/sun endpoints in fragment()
// and keep only direct sun attenuation in DIFFUSE_LIGHT.

varying vec2 v_uv;
varying vec3 v_world;
varying float v_role;
varying float v_tone;
varying float v_dist;
varying float v_range;
varying float v_crest;
varying float v_ripe;
varying float v_detail;
varying float v_reach;
varying vec4 v_slope;
varying vec3 v_geo;
varying vec3 v_sweep;
varying vec4 v_ink;
varying float v_chip;
varying float v_weight;
// Fragment/light shared slate intermediates (same pattern as v_chip).
varying vec3 v_slate_add;
varying vec3 v_slate_extra;
varying vec3 v_slate_tint;
varying vec4 v_slate_ctl;

uniform sampler2D tufts : filter_linear_mipmap_anisotropic, repeat_disable;
uniform sampler2D crowns_ink : filter_linear_mipmap_anisotropic, repeat_disable;
uniform sampler2D paper : filter_linear_mipmap_anisotropic, repeat_enable;
// Output pixel height (not the supersampled viewport): bound by the scene worker.
uniform float output_height = 750.0;

void vertex() {
	v_uv = UV;
	v_role = floor(UV2.x + 0.5);
	v_tone = UV2.y;
	v_weight = 1.0;
	v_crest = 0.0;
	v_ripe = 0.5;
	v_detail = 1.0;
	v_reach = 1.0;
	vec3 w = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	float d = distance(MAIN_CAM_INV_VIEW_MATRIX[3].xyz, w);
	// focalPixels(eye, output_height): output height clamped [740,1040] and the
	// actual camera projection, then expressed in the 1002.4 reference scale
	// that sward.js / meadow.js use for range thresholds.
	float focal_px = 0.5 * clamp(output_height, 740.0, 1040.0) * abs(PROJECTION_MATRIX[1][1]);
	float optical = d * clamp(1002.4 / max(focal_px, 0.001), 0.8, 1.47);
	v_range = optical;
	if (abs(v_role - 6.0) < 0.5) {
		float tile = floor(UV.x * 0.5);
		if (tile >= 16.0) {
			// Mid/upland stands: VERTEX is the unbent ground position and
			// UV.y carries the signed blade height h.
			float h = UV.y;
			float crest = step(0.0, h);
			v_uv.y = crest;
			v_crest = 1.0;
			float weight;
			if (tile < 31.5) {
				// Mid-distance stands (tiles 16..31).
				weight = smoothstep(24.0, 39.0, optical)
					* (1.0 - smoothstep(88.0, 148.0, optical));
			} else {
				// Upland stands (tiles 32..47).
				weight = smoothstep(1.35, 3.9, (h / (crest - 0.18)) * 1002.4 / max(optical, 1.0))
					* (1.0 - smoothstep(210.0, 345.0, optical));
			}
			v_weight = weight;
			float sway = sin(moment * 1.55 + dot(w.xz, vec2(0.91, 0.41)) * 1.15)
				* (0.12 + 0.25 * weather.z);
			h *= 1.0 + 0.13 * sway;
			w += vec3(h * (0.49 + 0.36 * sway), h, 0.21 * h) * weight;
			w.y -= 0.03 + 0.35 * (1.0 - weight);
		} else {
			// Near cards: UV.x encodes 2*tile + column*0.5 + 0.20*swath and
			// UV.y encodes the signed actual blade height +(2+h) at the tip
			// and -(2+h) at the root. Decode before interpolation.
			float ex = (UV.x - 2.0 * tile) * 2.0 + 0.001;
			float column = floor(ex);
			v_uv.x = 2.0 * tile + 0.5 * column;
			bool legacy = abs(UV.y) < 1.5;
			float swath = legacy ? 0.5 : clamp((UV.x - 2.0 * tile - 0.5 * column) / 0.20, 0.0, 1.0);
			float h = legacy ? 0.6 : max(abs(UV.y) - 2.0, 0.0);
			float tip = legacy ? clamp(UV.y, 0.0, 1.0) : step(0.0, UV.y);
			v_uv.y = tip;
			v_crest = swath;
			// Sward optical distance is slightly shorter for taller tufts,
			// with detail, merge reach and ripe carried as varyings.
			float tall = smoothstep(0.37, 0.69, h);
			float dopt = optical * (1.0 - 0.15 * tall);
			float detail = 1.0 - smoothstep(18.0, 39.0, dopt);
			float start = mix(24.0, 43.0, 0.22222 * swath);
			float reach = 1.0 - smoothstep(start, 43.0, dopt);
			v_ripe = smoothstep(0.41, 0.77, h);
			v_detail = detail;
			v_reach = reach;
			// Grass cards: the base is fixed, the tip bends, then the card
			// lowers into the soil using its real height as reach fades.
			float weight = tip * tip;
			float phase = moment * 1.55 + dot(w.xz, vec2(0.91, 0.41)) * 1.15 + w.y * 0.45;
			float gust = 0.26 + 0.42 * weather.z;
			float sway = (0.038 + 0.105 * gust) * (0.38 + 0.62 * (0.5 + 0.5 * sin(phase))) * weight;
			float crosswind = 0.018 * weight * sin(phase * 2.13 + w.x * 0.57);
			w.xz += vec2(0.91, 0.41) * sway + vec2(-0.41, 0.91) * crosswind;
			w.y -= 0.52 * sway * weight;
			w.y -= (1.0 - reach) * (0.13 + h);
		}
		VERTEX = w;
	}
	v_world = w;
	v_dist = d;
	v_slope = CUSTOM0;
	v_geo = CUSTOM1.xyz;
	v_sweep = CUSTOM2.xyz;
	v_ink = CUSTOM1;
}

float vhash(vec2 p) {
	vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
	q += dot(q, q.yzx + 33.33);
	return fract((q.x + q.y) * q.z);
}
float vnoise(vec2 p) {
	vec2 i = floor(p), f = fract(p);
	vec2 u = f * f * (3.0 - 2.0 * f);
	return mix(mix(vhash(i), vhash(i + vec2(1.0, 0.0)), u.x),
		mix(vhash(i + vec2(0.0, 1.0)), vhash(i + vec2(1.0, 1.0)), u.x), u.y);
}
// Filtered broken knife marks from the original pigment atlas. Samples follow
// the requested stroke direction; mip/anisotropy dissolve them in the distance.
float vbrush(vec2 p, float angle, vec2 scale) {
	vec2 dir = vec2(cos(angle), sin(angle));
	vec2 q = vec2(dot(p, vec2(-dir.y, dir.x)) * scale.x, dot(p, dir) * scale.y);
	vec2 seed = texture(paper, vec2(q.y, q.x) * 0.023 + vec2(0.37, 0.19)).rg - 0.5;
	vec2 u = vec2(q.y, q.x) * 0.094 + vec2(0.37, 0.19) + 0.17 * seed.yx;
	vec2 a = texture(paper, u).rg;
	vec2 b = texture(paper, u * vec2(1.83, 0.61) + vec2(0.21, 0.63) + 0.12 * seed).rg;
	float tone = a.r * 0.72 + b.r * 0.28;
	float load = a.g * 0.65 + b.g * 0.35;
	return (tone - 0.5) * 1.48 + (load - 0.5) * 0.30;
}
#include "valley_pigments.gdshaderinc"
#include "valley_ridges.gdshaderinc"
float vripple(vec2 xz, float time, float scale, float rain) {
	vec2 xy = xz * scale, cell = floor(xy);
	float tick = time * 1.85 + vhash(cell + 2.1);
	float k = floor(tick), f = fract(tick);
	float s = vhash(cell + vec2(k * 3.17, 1.7));
	vec2 q = fract(xy) - 0.5 + 0.22 * (vec2(s, fract(s * 11.1)) - 0.5);
	float r = length(q);
	float d = abs(r - (0.035 + 0.35 * f));
	float aa = max(0.012, 0.9 * fwidth(r));
	float ring = 1.0 - smoothstep(0.004, 0.012 + aa, d);
	float arc = smoothstep(-0.28, 0.18, q.y * 0.55 + q.x * (s - 0.5));
	return ring * arc * (1.0 - f) * smoothstep(s, s + 0.18, rain);
}

// Source meadow light and air (src/materials/valley.js meadowLight & valleyAir),
// evaluated for the default daytime sky (sky.x=1, sky.y=0) with the Godot sun
// direction and the shared cloud field. Direct sun attenuation (ATTENUATION)
// is applied in light().
const vec3 VV_KEY = vec3(1.276, 1.018, 0.862);
const vec3 VV_ENERGY = vec3(1.145848, 0.914164, 0.774076); // .898 * VV_KEY
float vv_open(vec3 p) {
	float cloud = clamp(cloud_mass(cloud_uv(p, sun, moment)), 0.0, 1.0);
	return 1.0 - 0.91 * cloud;
}
vec3 vv_wash_day_leaf(vec3 ink, float sun_amount, float leaf) {
	float l = dot(ink, vec3(0.287, 0.59, 0.123));
	vec3 c = mix(ink, vec3(l), 0.09 + 0.03 * leaf);
	c = c * 0.963 + vec3(0.034, 0.036, 0.028);
	vec3 cool = c * vec3(0.77, 0.86, 0.92) + vec3(0.015, 0.026, 0.051);
	vec3 warm = c * vec3(1.061, 1.044, 0.982) + vec3(0.025, 0.023, 0.014);
	return mix(ink, mix(cool, warm, sun_amount), 0.24);
}
vec3 vv_wash_day(vec3 ink, float sun_amount) {
	return vv_wash_day_leaf(ink, sun_amount, 0.0);
}
vec3 vv_meadow_light(vec3 pigment, float face, float open, float shade) {
	float skyView = 1.0 - shade;
	float bright = clamp(0.106 + 1.144 * face, 0.0, 1.07);
	float direct = open * skyView * bright * valley_sun_control();
	vec3 ambient = pigment * valley_ambient()
		* mix(vec3(0.63, 0.741, 0.835), vec3(1.0), 1.0 - shade * (0.64 + 0.36 * open));
	vec3 lit = ambient + vec3(0.011, 0.018, 0.028)
		+ direct * (pigment * VV_ENERGY + vec3(0.047, 0.04, 0.029));
	vec3 surplus = max(vec3(0.0), lit - 0.891);
	lit -= surplus * surplus / (surplus + 0.128);
	return vv_wash_day(lit, clamp(direct, 0.0, 1.0));
}
// valleyAir(c,p) = keep * c + add.
void vv_air(vec3 p, vec3 cam, out float keep, out vec3 add) {
	vec3 mist = vec3(0.63, 0.733, 0.811);
	float depth = distance(p, cam);
	vec2 h = max(vec2(0.0), vec2(cam.y + (p.y - cam.y) * 0.25, cam.y + (p.y - cam.y) * 0.75) - 1.0);
	vec2 density = 1.0 / (1.0 + 0.088 * h * h);
	float path = depth * 0.5 * (density.x + density.y);
	float scatter = (1.0 - exp(-0.0068 * path)) * (1.0 - 0.69 * smoothstep(82.0, 154.0, depth));
	float toward = mix(0.5, 0.91, density.y / (density.x + density.y));
	float transmittance = vv_open(mix(cam, p, toward));
	float sunlight = smoothstep(-0.05, 0.58, normalize(sun).y) * transmittance;
	vec3 radiance = mist * (valley_ambient() + VV_KEY * sunlight * 1.12 * valley_sun_control());
	float dust = 0.205 * smoothstep(15.0, 62.0, depth);
	vec3 veil = mix(mist, vec3(0.851, 0.843, 0.632), (1.0 - smoothstep(37.0, 64.0, depth)) * 0.49);
	float f = dust + 0.58 * smoothstep(52.0, 208.0, depth);
	// shower.js inserts rainAir() after the valleyAir scatter mix.
	float rain_a = valley_rain_veil(p, cam);
	keep = (1.0 - scatter) * (1.0 - rain_a) * (1.0 - f);
	add = (1.0 - f) * ((1.0 - rain_a) * scatter * radiance + rain_a * valley_rain_color(1.0))
		+ f * veil;
}

// 0 Grassland terrain comes from valley_ground() in valley_pigments.gdshaderinc.
// 1 Slate comes from valley_slate() in valley_slate.gdshaderinc.
#include "valley_slate.gdshaderinc"

// 2 Monumental riven wood comes from valley_wood() in valley_pigments.gdshaderinc.
// 3 Neutral silver-blue opaque stream. uv.x across [-1,1], uv.y along the source.
vec3 stream(vec3 p, vec2 uv, float wet) {
	float across = clamp(uv.x, -1.0, 1.0);
	float along = uv.y;
	float edge = abs(across);
	float t = valley_age(p);
	float rain = valley_rain_rate(t);
	float sunny = 1.0 - 0.62 * weather.y;
	float drift = along - moment * 0.62;
	vec4 pool = texture(paper, p.xz * vec2(0.052, 0.096));
	vec4 under = texture(paper, vec2(drift * 0.149, across * 0.327) + 0.034 * pool.gg);
	vec2 flow = vec2(drift * 0.322, across * 0.81) + vec2(0.034, 0.053) * (under.gg - 0.5);
	vec4 smear = texture(paper, flow);
	vec2 crest = vec2(across * 0.53, drift * 0.31) + 0.019 * (smear.rg - 0.5);
	vec4 ripples = texture(paper, crest);
	vec4 chips = texture(paper, crest * vec2(2.16, 2.51) + 0.037 * under.rg);
	float grain = vnoise(vec2(across * 2.1 + sin(along * 0.45 - moment * 0.31) * 0.25, along * 0.62 - moment * 0.38));
	float drag = 0.28 * (under.r - 0.5) + 0.22 * (smear.g - 0.5) + 0.113 * (chips.r - 0.5);
	float coarse = 0.74 * under.g + 0.26 * smear.g;
	float moving = 0.75 * smear.g + 0.25 * chips.g;
	float lvl = 0.49 * pool.g + 0.361 * coarse + 0.149 * ripples.g + 0.33 * drag
		+ 0.07 * (grain - 0.5) - 0.17 * smoothstep(0.58, 1.0, edge);
	lvl = clamp(lvl, 0.0, 1.0);
	// Neutral silver-blue river around #929eb1; no green/cyan cast.
	vec3 c = mix(vec3(0.075, 0.100, 0.150), vec3(0.150, 0.192, 0.268), smoothstep(0.267, 0.325, lvl));
	c = mix(c, vec3(0.222, 0.272, 0.362), smoothstep(0.424, 0.482, lvl));
	c = mix(c, vec3(0.300, 0.355, 0.455), smoothstep(0.526, 0.598, lvl));
	c = mix(c, vec3(0.420, 0.475, 0.580), smoothstep(0.637, 0.703, lvl));
	c = mix(c, vec3(0.580, 0.630, 0.730), smoothstep(0.745, 0.829, lvl));
	c += drag * vec3(0.16, 0.18, 0.21);
	float silver = smoothstep(0.52, 0.80, moving + 0.24 * ripples.r + 0.20 * drag)
		* smoothstep(0.32, 0.68, lvl) * (1.0 - smoothstep(0.82, 1.0, edge)) * (0.72 + 0.28 * sunny);
	c = mix(c, vec3(0.78, 0.82, 0.89), clamp(silver, 0.0, 1.0) * 0.52);
	float warm = smoothstep(0.58, 0.86, chips.g + 0.30 * smear.r) * smoothstep(0.50, 0.82, lvl) * (1.0 - edge * 0.7);
	c = mix(c, vec3(0.80, 0.78, 0.73), clamp(warm, 0.0, 1.0) * 0.12 * sunny);
	float rim = 1.0 - smoothstep(0.0, 0.09, abs(edge - 0.90 - 0.025 * sin(along * 2.4 + moment * 0.7)));
	c = mix(c, vec3(0.60, 0.66, 0.75), rim * 0.26);
	c = mix(c, vec3(0.060, 0.085, 0.130), smoothstep(0.82, 1.0, edge) * 0.5);
	c = mix(c, vec3(0.88, 0.92, 0.97), vripple(p.xz, t, 2.65, rain) * 0.82);
	c = mix(c, c * vec3(0.94, 0.96, 1.0), weather.y * 0.35);
	c = mix(c, vec3(0.287, 0.342, 0.440), 0.38);
	return mix(c, c * vec3(0.92, 0.95, 0.98), wet * 0.35);
}

// 4 Dark pine bark and wood.
vec3 pine(vec3 p, vec2 uv, float tone, vec3 wn, float wet) {
	vec2 bp = vec2(uv.x * 1.5 + (p.x + p.z) * 0.55, p.y * 1.12);
	float br = vbrush(bp, 1.52, vec2(6.3, 1.12)) + 0.55 * vbrush(bp + vec2(2.7, 4.1), 1.46, vec2(14.0, 2.8));
	float fur = vnoise(vec2(bp.x * 3.3, p.y * 0.82));
	float base = vnoise(vec2(bp.x * 1.15 + p.x * 0.3, p.y * 0.42 + p.z * 0.11));
	float f = clamp(0.25 + 0.55 * base + 0.28 * fur + 0.24 * br, 0.0, 1.0);
	vec3 c = mix(vec3(0.050, 0.066, 0.088), vec3(0.130, 0.154, 0.184), smoothstep(0.20, 0.62, f));
	c = mix(c, vec3(0.285, 0.265, 0.235), smoothstep(0.55, 0.88, f) * 0.62);
	c = mix(c, vec3(0.030, 0.041, 0.058), smoothstep(0.05, 0.34, -br - 0.20 * (fur - 0.5)) * 0.72);
	c *= 0.86 + 0.26 * tone;
	c = mix(c, c * vec3(0.58, 0.63, 0.73), wet);
	float top = clamp(wn.y * 1.1 - 0.1, 0.0, 1.0);
	return c + vec3(0.045, 0.065, 0.10) * wet * top * (0.4 + 0.6 * fur);
}

// 5 Evergreen/hedge cards: 4x12 ink atlas, red is brush pigment, alpha is cutout.
vec3 foliage(vec3 p, vec2 uv, float tone, float wet, out float coverage) {
	float raw = floor(uv.x * 0.5);
	vec2 localUV = vec2(uv.x - 2.0 * raw, uv.y);
	vec2 footprint = fwidth(localUV);
	float pixels = 1.0 / max(0.0001, max(footprint.x, footprint.y));
	vec2 coord = (vec2(mod(raw, 4.0), floor(raw / 4.0)) + localUV) / vec2(4.0, 12.0);
	vec4 mark = texture(crowns_ink, coord);
	float cut = mix(0.36, 0.42, smoothstep(2.0, 8.0, pixels));
	coverage = smoothstep(cut - 0.35, cut + 0.35, mark.a)
		* smoothstep(0.9, 3.8, pixels)
		* smoothstep(0.015, 0.12, min(min(localUV.x, 1.0 - localUV.x), min(localUV.y, 1.0 - localUV.y)));
	float brush = clamp(mark.r / max(0.08, mark.a), 0.0, 1.0);
	float val = clamp(tone * 0.72 + brush * 0.52 + 0.08 * (localUV.y - 0.5), 0.0, 1.0);
	vec3 c;
	if (raw >= 32.0) {
		// Olive hedge: deep olive shade lifting to dry yellow-green tips.
		c = mix(vec3(0.16, 0.20, 0.10), vec3(0.29, 0.33, 0.16), smoothstep(0.12, 0.62, val));
		c = mix(c, vec3(0.43, 0.42, 0.20), smoothstep(0.66, 0.94, val));
	} else {
		// Cooler deep green pine: blue-green shade and restrained cool tips.
		c = mix(vec3(0.08, 0.14, 0.11), vec3(0.15, 0.25, 0.19), smoothstep(0.10, 0.58, val));
		c = mix(c, vec3(0.24, 0.35, 0.28), smoothstep(0.64, 0.95, val));
	}
	c = mix(c, c * vec3(0.88, 0.91, 0.90), weather.y * 0.45);
	return mix(c, c * vec3(0.70, 0.74, 0.78), wet * 0.55);
}

// 6 Grass tuft cards. uv.x = tile*2+u, uv.y = 0 base to 1 tip.
// Tiles 0..15 are the near sheet (sward.js), 16..31 mid-distance and 32..47
// upland stands (meadow.js); every band wraps onto the same 16-tile atlas.
// Returns the unlit source pigment; lighting and valleyAir are applied by
// light() / fragment() through ALBEDO and EMISSION.
vec3 grass(vec3 p, vec2 uv, float tone, vec3 wn, vec3 camera_pos, float wet,
	float optical, float ripe, float swath, float detail, float reach,
	out float coverage, out float dab_mix, out vec2 brush) {
	float raw = floor(uv.x * 0.5);
	float tile = mod(raw, 16.0);
	float side = (uv.x - 2.0 * raw) * 2.0 - 1.0;
	float gy = clamp(uv.y, 0.0, 1.0);
	vec2 tileUV = vec2(mod(tile, 4.0), floor(tile / 4.0));
	vec4 dab;
	float cut;
	float mask;
	if (raw >= 16.0) {
		// meadow.js: same tuft atlas at a coarser mip; opacity is scaled by
		// the stand's LOD weight.
		vec2 stroke = (tileUV + vec2(0.5 + 0.5 * side, 0.05 + 0.90 * gy)) * 0.25;
		float bias = 1.31 + 0.32 * step(31.5, raw);
		dab = texture(tufts, stroke, bias);
		cut = 0.38;
		mask = dab.a * (1.0 - smoothstep(0.26, 0.46, abs(0.5 * side)))
			* smoothstep(0.07, 0.32, gy) * v_weight;
	} else {
		// sward.js: near sheet, mip opens with detail; reach attenuates the
		// mask so buried cards fade out cleanly at the merge handoff.
		vec2 stroke = (tileUV + vec2(0.5 + 0.457 * side, 0.048 + 0.903 * gy)) * 0.25;
		dab = texture(tufts, stroke, 0.82 * (1.0 - detail));
		cut = 0.42;
		mask = dab.a * (1.0 - smoothstep(0.291, 0.452, abs(0.457 * side)))
			* smoothstep(0.041, 0.284, gy + 0.058 * dab.r) * reach;
	}
	coverage = smoothstep(cut - 0.35, cut + 0.35, mask);
	vec2 load = clamp(dab.rg / max(0.18, dab.a), 0.0, 1.0);
	brush = vec2(0.0);
	dab_mix = 1.0;
	vec3 c;
	if (raw < 16.0) {
		// sward.js vertex pigment: family, ripe, crest, overhead and detail.
		// The sun/cloud state only enters colour after lighting, in valleyAir.
		float gust = weather.z;
		float tip = gy;
		float toneSide = tone + 0.021 * gust + 0.022 * side;
		vec3 base = meadowInk(toneSide - 0.066 + 0.037 * ripe);
		vec3 dry = meadowInk(toneSide + 0.082 + 0.054 * ripe);
		float crest = smoothstep(0.384, 0.83, tip);
		float overhead = smoothstep(0.48, 0.93, abs(dot(wn, normalize(camera_pos - p))));
		vec3 body = mix(base * vec3(0.44, 0.493, 0.547), dry, crest);
		body = mix(body, base * (0.974 + 0.096 * tip), overhead * 0.86);
		c = mix(meadowInk(tone + 0.016 * gust), body, 0.15 + 0.85 * detail);
		// sward.js fragment marks, added after valleyAir in light().
		brush = vec2((load.x - 0.47) * 0.32,
			load.y * smoothstep(0.38, 0.80, tip) * 0.177 * swath);
	} else if (raw < 31.5) {
		// meadow.js mid stands (upland = 0).
		c = meadowInk(tone + mix(-0.07, 0.12, gy)) * mix(0.75, 1.17, gy);
	} else {
		// meadow.js upland stands (upland = 1).
		c = meadowInk(tone + 0.054 * gy) * mix(0.79, 1.01, gy);
	}
	if (raw >= 16.0) {
		// meadow.js fragment: pigment *= mix(.87+.29*dab, .91+.11*dab, coarse),
		// applied after lighting and valleyAir.
		float pigment = dab.r / max(0.19, dab.a);
		float coarse = step(31.5, raw);
		dab_mix = mix(0.87 + 0.29 * pigment, 0.91 + 0.11 * pigment, coarse);
	}
	vec3 ochre = mix(vec3(0.10, 0.085, 0.045), vec3(0.42, 0.34, 0.16),
		smoothstep(0.10, 0.85, tone + 0.08 * gy));
	c = mix(c, ochre, 0.86 * valley_winter());
	c *= 1.0 - 0.12 * valley_rain_rate(valley_age(p));
	return mix(c, c * vec3(0.78, 0.86, 0.98), wet);
}

// Final grass display color for one shadow endpoint (shade 1 = cast shadow,
// shade 0 = open sun), matching the original meadowLight, sward marks and air.
vec3 grass_endpoint(vec3 pigment, float face, float open, float shade,
	float air_k, vec3 air_b, float dab_mix, bool near_card, float crest_y,
	float ripe, float detail, vec2 brush) {
	vec3 ml = vv_meadow_light(pigment, face, open, shade);
	vec3 marks = vec3(0.0);
	if (near_card) {
		float crest = smoothstep(0.384, 0.83, clamp(crest_y, 0.0, 1.0));
		float passed = clamp(0.43 + 0.62 * face, 0.0, 1.0) * open * (1.0 - shade)
			* valley_sun_control();
		ml += vec3(0.081, 0.068, 0.031) * passed * crest
			* (0.35 + 0.65 * ripe) * detail;
		float grade_y = 0.224 + 0.536 * passed;
		marks = vec3(1.0, 0.97, 0.724) * grade_y
			* (brush.x + brush.y * passed) * detail;
	}
	// Brush marks land after valleyAir, so they are not scaled by air_k.
	return ml * air_k + marks + air_b * dab_mix;
}

// Final slate display color for one shadow endpoint (shade 1 = cast shadow,
// shade 0 = open sun), matching the original slate.js lighting and blue fog.
vec3 slate_endpoint(vec3 mineral, float ndl, float gap, float shade,
	vec3 slate_add, vec3 slate_extra, vec3 slate_tint, vec4 ctl, float dist,
	vec3 p, vec3 camera_pos) {
	float facing = max(ndl, 0.0);
	float lit = 0.19 * facing + 0.47 * smoothstep(0.095, 0.21, facing)
		+ 0.34 * smoothstep(0.58, 0.72, facing);
	float moss = ctl.y;
	float sun_direct = (1.0 - shade) * gap * lit * valley_sun_control();
	vec3 sky_colour = valley_ambient() * vec3(0.763, 0.971, 1.338);
	vec3 paint = mineral * sky_colour * ctl.x * (1.0 - 0.078 * shade);
	paint += slate_add;
	paint += mineral * VV_KEY * vec3(0.775, 0.859, 0.873) * sun_direct * (1.0 - 0.43 * moss);
	paint += sun_direct * vec3(0.046, 0.044, 0.027);
	if (ctl.z > 0.5) {
		paint += slate_extra * (0.67 + 0.33 * gap);
		paint = mix(paint, vec3(0.059, 0.134, 0.164) + 0.23 * paint, 0.76 * ctl.w);
	} else {
		paint += slate_extra * (0.49 + 0.51 * gap) * (1.0 - 0.54 * shade);
		paint *= slate_tint;
	}
	paint = vv_wash_day_leaf(paint, clamp(sun_direct, 0.0, 1.0), moss);
	paint = valley_rain_air(paint, p, camera_pos, 1.0);
	vec3 mist = vec3(0.63, 0.733, 0.811);
	vec3 veil = mix(mist, vec3(0.851, 0.843, 0.632), (1.0 - smoothstep(37.0, 64.0, dist)) * 0.49);
	paint = mix(paint, veil, 0.164 * smoothstep(20.0, 68.0, dist) + 0.69 * smoothstep(52.0, 182.0, dist));
	return max(paint, vec3(0.012));
}

void fragment() {
	vec3 p = v_world;
	vec2 uv = v_uv;
	float role = v_role;
	float tone = v_tone;
	float coverage = 1.0;
	vec3 wn = normalize(INV_VIEW_MATRIX[0].xyz * NORMAL.x + INV_VIEW_MATRIX[1].xyz * NORMAL.y + INV_VIEW_MATRIX[2].xyz * NORMAL.z);
	// Ground role0 key uses the same broken rock facet as slopeInk's chip.
	float chip = 0.0;
	if (role < 0.5) chip = rockMark(p, rockWeight(wn), vec2(0.174, 0.14)).r - 0.5;
	v_chip = chip;
	// The source normals describe clusters, independent of the camera.
	if (role > 4.5 && role < 6.5) {
		if (role > 5.5) {
			// Grass keeps the original clump/terrain normal. Orient it upward
			// by its own sign, never by camera-facing side.
			if (wn.y < 0.0) wn = -wn;
		} else {
			if (!FRONT_FACING) wn = -wn;
			wn = normalize(mix(wn, vec3(0.0, 1.0, 0.0), 0.29));
		}
		NORMAL = mat3(VIEW_MATRIX) * wn;
	} else if (abs(role - 3.0) < 0.5) {
		if (!FRONT_FACING) wn = -wn;
		NORMAL = mat3(VIEW_MATRIX) * wn;
	}
	float wet = valley_film(p);
	vec3 col;
	float dab_mix = 1.0;
	vec2 brush = vec2(0.0);
	vec3 slate_normal = vec3(0.0, 1.0, 0.0);
	if (role < 0.5) col = valley_ground(p, wn, vec3(tone, uv), wet, valley_winter(), v_range);
	else if (role < 1.5) {
		vec3 stone_normal, slate_add, slate_extra, slate_tint;
		vec4 slate_ctl;
		float rain = valley_rain_rate(valley_age(p));
		col = valley_slate(p, wn, normalize(v_sweep), v_slope, v_ink, uv, rain,
			stone_normal, slate_add, slate_extra, slate_tint, slate_ctl);
		slate_normal = normalize(stone_normal);
		v_slate_add = slate_add;
		v_slate_extra = slate_extra;
		v_slate_tint = slate_tint;
		v_slate_ctl = slate_ctl;
		NORMAL = mat3(VIEW_MATRIX) * slate_normal;
	}
	else if (role < 2.5) {
		col = valley_wood(p, uv, tone, wn, wet);
		// Strongly neutralize orange timber toward cool grey at every height.
		float grey = dot(col, vec3(0.299, 0.587, 0.114));
		vec3 cool_grey = vec3(grey) * vec3(0.95, 0.97, 0.99) + vec3(0.010, 0.011, 0.012);
		col = mix(col, cool_grey, 0.88);
	}
	else if (role < 3.5) col = stream(p, uv, wet);
	else if (role < 4.5) col = pine(p, uv, tone, wn, wet);
	else if (role < 5.5) {
		col = foliage(p, uv, tone, wet, coverage);
		// Distant evergreen masses take a restrained aerial wash.
		col = mix(col, vec3(0.41, 0.49, 0.55), 0.18 * smoothstep(18.0, 110.0, v_dist));
	}
	else if (role < 6.5) {
		col = grass(p, uv, tone, wn, INV_VIEW_MATRIX[3].xyz, wet,
			v_range, v_ripe, v_crest, v_detail, v_reach, coverage, dab_mix, brush);
	}
	else if (role < 7.5) {
		// Distant ridges return their final display color from the ridge include.
		float opening = 1.0 - 0.91 * clamp(cloud_mass(cloud_uv(p, sun, moment)), 0.0, 1.0);
		col = ridge_paint(p, wn, v_slope.xyz, v_geo, vec4(uv.x, tone, uv.y, v_slope.w), v_dist, wet, opening);
	} else col = vec3(uv, tone) * (1.0 - 0.2 * wet);

	// Ridge paint already returns the final display color, so it bypasses air and key.
	if (role > 6.5 && role < 7.5) {
		ALBEDO = vec3(0.0);
		EMISSION = col;
	} else if (role < 0.5) {
		// Terrain: full display color at both shadow endpoints, with valleyAir
		// and the broken rock facet folded into the ground meadowLight face.
		float front = clamp(cloud_mass(cloud_uv(p, sun, moment)), 0.0, 1.0);
		float open = 1.0 - 0.91 * front;
		float ndl = dot(wn, normalize(sun));
		float face = mix(ndl, brokenPlane(ndl + 0.071 * v_chip), 0.48);
		float keep;
		vec3 add;
		vv_air(p, INV_VIEW_MATRIX[3].xyz, keep, add);
		vec3 shadow = grass_endpoint(col, face, open, 1.0, keep, add, 1.0,
			false, 0.0, 0.0, 0.0, vec2(0.0));
		vec3 lit = grass_endpoint(col, face, open, 0.0, keep, add, 1.0,
			false, 0.0, 0.0, 0.0, vec2(0.0));
		ALBEDO = max(lit - shadow, vec3(0.0));
		EMISSION = shadow;
	} else if (role > 5.5 && role < 6.5) {
		// Grass: evaluate the full display color at both shadow endpoints.
		// EMISSION holds the shade=1 outcome and ALBEDO the lit-minus-shadow
		// delta that light() scales by direct sun attenuation.
		float front = clamp(cloud_mass(cloud_uv(p, sun, moment)), 0.0, 1.0);
		float open = 1.0 - 0.91 * front;
		float face = dot(wn, normalize(sun));
		float keep;
		vec3 add;
		vv_air(p, INV_VIEW_MATRIX[3].xyz, keep, add);
		float air_k = keep;
		vec3 air_b = add;
		float raw = floor(uv.x * 0.5);
		if (raw >= 32.0) {
			// meadow.js upland: mix(valleyAir(lit), mix(lit, haze, .65), .19+.73*reach).
			float reach_hi = smoothstep(119.0, 302.0, v_dist);
			float fh = 0.19 + 0.73 * reach_hi;
			vec3 haze = vec3(0.478, 0.605, 0.684);
			air_k = mix(keep, 0.35, fh);
			air_b = mix(add, 0.65 * haze, fh);
		}
		vec3 pigment = col * dab_mix;
		bool near_card = raw < 16.0;
		vec3 shadow = grass_endpoint(pigment, face, open, 1.0,
			air_k, air_b, dab_mix, near_card, uv.y, v_ripe, v_detail, brush);
		vec3 lit = grass_endpoint(pigment, face, open, 0.0,
			air_k, air_b, dab_mix, near_card, uv.y, v_ripe, v_detail, brush);
		ALBEDO = max(lit - shadow, vec3(0.0));
		EMISSION = shadow;
	} else if (role > 0.5 && role < 1.5) {
		// Slate: evaluate the full display color at both shadow endpoints.
		// EMISSION holds the shade=1 outcome and ALBEDO the lit-minus-shadow
		// delta that light() scales by direct sun attenuation.
		float front = clamp(cloud_mass(cloud_uv(p, sun, moment)), 0.0, 1.0);
		float gap = mix(1.0, 0.09, front);
		float ndl = dot(slate_normal, normalize(sun));
		vec3 mineral = max(col, vec3(0.0001));
		vec3 camera_pos = INV_VIEW_MATRIX[3].xyz;
		vec3 shadow = slate_endpoint(mineral, ndl, gap, 1.0,
			v_slate_add, v_slate_extra, v_slate_tint, v_slate_ctl, v_dist, p, camera_pos);
		vec3 lit = slate_endpoint(mineral, ndl, gap, 0.0,
			v_slate_add, v_slate_extra, v_slate_tint, v_slate_ctl, v_dist, p, camera_pos);
		ALBEDO = max(lit - shadow, vec3(0.0));
		EMISSION = shadow;
	} else {
		// Fog is disabled in the scene, so aerial perspective is additive in
		// EMISSION and the albedo is attenuated instead of mixing the base hue.
		vec3 camera_pos = INV_VIEW_MATRIX[3].xyz;
		float dist = distance(camera_pos, p);
		float haze = smoothstep(20.0, 165.0, dist);
		float mist = clamp(weather.w * 0.06 + haze * (0.12 + 0.14 * weather.w), 0.0, 0.44);
		vec3 mist_col = valley_mist_color();
		if (role > 1.5 && role < 2.5) {
			mist = max(mist, 0.10 * smoothstep(28.0, 70.0, dist) + 0.58 * smoothstep(86.0, 198.0, dist));
			mist_col = mix(mist_col, vec3(0.58, 0.687, 0.775), clamp(1.0 - weather.y, 0.0, 1.0));
		}
		float keep = 1.0 - mist;
		vec3 ambient = valley_ambient();
		if (role > 4.5 && role < 5.5) ambient = mix(ambient, vec3(0.43, 0.49, 0.59), 0.65) + vec3(0.035);
		if (role > 1.5 && role < 2.5) ambient = vec3(0.43, 0.53, 0.67) + valley_ambient_offset();
		ALBEDO = col * keep;
		EMISSION = col * ambient * keep + mist_col * mist;
		if (role > 3.5 && role < 4.5) {
			EMISSION += vec3(0.036, 0.055, 0.078) * keep;
		}
		if (role > 4.5 && role < 5.5) {
			EMISSION += vec3(0.064, 0.089, 0.112) * (1.0 - smoothstep(10.0, 44.0, dist));
		}

		if (role > 1.5 && role < 2.5) {
			// Timber foot: keep only a trace of warm earth bounce.
			float low = 1.0 - smoothstep(0.20, 2.60, tone * 8.0);
			float under = 1.0 - smoothstep(-0.35, 0.25, wn.y);
			EMISSION += col * vec3(0.26, 0.18, 0.10) * low * (0.45 + 0.55 * under) * keep * 0.08;
		} else if (role > 2.5 && role < 3.5) {
			// Soft reflected skylight on the stream, independent of the direct sun.
			vec3 to_eye = normalize(camera_pos - p);
			float fres = 1.0 - clamp(dot(wn, to_eye), 0.0, 1.0);
			float sky = 0.82 + 0.48 * fres * fres + 0.075;
			EMISSION += vec3(0.16, 0.19, 0.18) * sky * mix(1.0, 1.08, weather.y) * keep;
		}
		float rain_a = valley_rain_veil(p, camera_pos);
		vec3 rain_col = valley_rain_color(1.0);
		ALBEDO *= 1.0 - rain_a;
		EMISSION = EMISSION * (1.0 - rain_a) + rain_col * rain_a;
	}
	ALPHA = coverage;
	ALPHA_SCISSOR_THRESHOLD = 0.42;
}

void light() {
	// Single main sun. Godot multiplies DIFFUSE_LIGHT by ALBEDO, so the shaped
	// key stays below 1 to keep lit meadow from clipping (no overbright).
	float ndl = dot(NORMAL, LIGHT);
	float rain = valley_rain_rate(valley_age(v_world));
	float power = clamp(0.93 - 0.16 * rain, 0.26, 0.93) * valley_sun_control();
	// cloud_mass: 1 = fully shaded (direct 0.09), 0 = bright opening (direct 1).
	float front = clamp(cloud_mass(cloud_uv(v_world, sun, moment)), 0.0, 1.0);
	float direct = mix(1.0, 0.09, front);
	if (v_role < 0.5 || (v_role > 0.5 && v_role < 1.5) || (v_role > 5.5 && v_role < 6.5)) {
		// Ground, slate and grass carry their shade=0 / shade=1 endpoints in
		// ALBEDO and EMISSION; DIFFUSE_LIGHT supplies only sun attenuation.
		DIFFUSE_LIGHT += vec3(ATTENUATION);
	} else {
		float key = smoothstep(0.0, 0.30, ndl);
		float crest = smoothstep(0.55, 0.88, ndl);
		float lit = key * 0.38 + crest * 0.13 + 0.19 * max(ndl, 0.0);
		// Distant mountains/hills receive far less direct key than the valley floor.
		float mountain = max(step(6.5, v_role), smoothstep(120.0, 260.0, v_dist));
		float exposure = mix(1.0, 0.42, mountain);
		vec3 key_col = vec3(1.276, 1.018, 0.862);
		DIFFUSE_LIGHT += key_col * (lit * power * direct * exposure * ATTENUATION);
	}
}
