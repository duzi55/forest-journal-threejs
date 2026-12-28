// Gouache pigments for the valley ground and riven wood.
// Uses the caller's global `paper`, `moment`, `weather`, `vnoise` and `vbrush`.
// These are display colours for Godot 4 Compatibility; no lighting is applied.
// Scope: ground pigments only. slopeInk/valley_ground follow gouache.js
// daleGLSL and dale.js STREAM_BANK at strokeScale=1 on `paper`; rock helpers
// and legacy valley_wood are unchanged, and lighting stays with the caller.

float paintStep(float edge, float spread, float value) {
	float halfWidth = max(spread, 0.57 * fwidth(value));
	return smoothstep(edge - halfWidth, edge + halfWidth, value);
}

vec3 rockWeight(vec3 axis) {
	vec3 w = axis * axis;
	w *= w;
	return w / max(0.0001, dot(w, vec3(1.0)));
}

// Each projected image is read in a stationary coordinate system. Blending
// the coordinates themselves makes the derivative explode at a bevel.
vec2 rockMark(vec3 p, vec3 weight, vec2 scale) {
	vec2 a = texture(paper, vec2(p.z - 0.36 * p.y, p.y + 0.17 * p.z) * scale).rg;
	vec2 b = texture(paper, vec2(p.x + 0.23 * p.z, p.z - 0.23 * p.x) * scale).rg;
	vec2 c = texture(paper, vec2(p.x + 0.32 * p.y, p.y - 0.28 * p.x) * scale).rg;
	return a * weight.x + b * weight.y + c * weight.z;
}

float brokenPlane(float v) {
	float g = v * 4.15;
	return (floor(g) + smoothstep(0.32, 0.65, fract(g))) / 4.15;
}

// The same unlit Creekside Camp greens as src/materials/valley.js.
vec3 meadowInk(float l) {
	vec3 c = mix(vec3(0.15492, 0.24454, 0.21829), vec3(0.31170, 0.42065, 0.25533),
		smoothstep(-0.23, 0.312, l));
	c = mix(c, vec3(0.53508, 0.61290, 0.30884), smoothstep(0.125, 0.629, l));
	return mix(c, vec3(0.64733, 0.68034, 0.36179), smoothstep(0.619, 0.968, l));
}

// Shared low-frequency turf fields. Ground and tufts read the same atlas
// parcels, swipes and layers so their broad washes stay registered.
vec2 turfParcel(vec2 p) {
	return texture(paper, p * vec2(0.014, 0.021)).rg - 0.5;
}

vec2 turfSwipeCoord(vec2 p) {
	return mat2(vec2(0.951, 0.309), vec2(-0.309, 0.951)) * p;
}

vec2 turfSwipe(vec2 q, vec2 parcel) {
	return texture(paper, q * vec2(0.048, 0.051) + 0.018 * parcel).rg - 0.5;
}

vec2 turfSweepCoord(vec2 p) {
	return vec2(0.89 * p.x + 0.26 * p.y, p.y + 0.114 * p.x);
}

vec2 turfLay(vec2 sweep, vec2 parcel) {
	return texture(paper, sweep * vec2(0.046, 0.14) + 0.019 * parcel.yx).rg - 0.5;
}

float turfLift(vec2 parcel, vec2 swipe, vec2 lay) {
	return 0.173 * parcel.r + 0.087 * swipe.r + 0.18 * lay.r;
}

// Port of slopeInk from src/materials/gouache.js at strokeScale=1 on `paper`.
// Grass, bank, sand/soil and slate rock are always present; ROOT_BED adds
// freshly turned loam on top.
vec3 slopeInk(vec3 pos, vec3 n, vec3 pigments, float moving, out float bank, out float chip) {
	vec2 p = pos.xz;
	vec3 weight = rockWeight(n);
	float upright = smoothstep(0.018, 0.23, 1.0 - n.y);
	vec2 q = turfSwipeCoord(p);
	vec2 parcel = turfParcel(p);
	vec2 swipe = turfSwipe(q, parcel);
	vec2 facet = rockMark(pos, weight, vec2(0.174, 0.14)) - 0.5;
	vec2 seam = rockMark(pos.zxy, weight.zxy, vec2(0.29, 0.24)) - 0.5;
	float grit = texture(paper, q * vec2(0.62, 0.73) + 0.022 * parcel.y).r - 0.5;
	float grain = mix(grit, seam.r, upright);
	chip = facet.x;
	bank = pigments.y + 0.34 * swipe.y + 0.27 * chip + 0.089 * grain;
	float shore = 1.0 - smoothstep(0.095, 0.28, bank);

	// Broad sweeps of the brush cross the hillside. Higher-frequency stone
	// marks keep their own independent projections and orientation.
	vec2 sweep = turfSweepCoord(p);
	vec2 lay = turfLay(sweep, parcel);
	vec2 rag = texture(paper, sweep * vec2(0.18, 0.49) + 0.02 * swipe.xy).rg - 0.5;
	float lift = 0.173 * parcel.r + 0.087 * swipe.r + 0.075 * chip + 0.022 * grain
		+ 0.18 * lay.r + 0.062 * rag.g;
	float moss = pigments.x + lift + 0.018 * moving;
	float fresh = mix(moss, brokenPlane(moss + 0.016 * chip), 0.336);
	vec3 grass = meadowInk(fresh);
	float straw = paintStep(0.221, 0.046, 0.64 * lay.y + 0.52 * rag.r + 0.39 * swipe.g);
	grass += vec3(0.038, 0.048, 0.026) * straw;

	float rake = swipe.g + 0.43 * chip + 0.29 * grain;
	vec3 sand = mix(vec3(0.236, 0.294, 0.192), vec3(0.696, 0.611, 0.372),
		smoothstep(-0.218, 0.28, rake));
	// A slope and raised lips of painted stone decide what breaks through
	// the turf. Land and grass use the same coverage field.
	float edge = 1.0 - n.y + 0.127 * facet.y + 0.095 * seam.y + 0.035 * grain;
	float rock = paintStep(0.201, 0.039, edge + 0.093 * (0.51 - pigments.z));
	float coast = 1.0 - paintStep(-0.02, 0.079, bank);
	float soil = 1.0 - smoothstep(0.18, 0.57, pigments.z + 0.39 * rake + 0.34 * parcel.g);
	vec3 pigment = mix(grass, sand, max(0.61 * shore, 0.53 * soil));
	float dry = paintStep(0.187, 0.066, chip + 0.31 * rake)
		* paintStep(0.106, 0.11, swipe.x + 0.44 * parcel.y);
	pigment += vec3(0.092, 0.108, 0.061) * dry + 0.033 * grain + 0.045 * chip;

	float tint = 0.8 * chip + 0.58 * seam.x + 0.33 * facet.y + 0.29 * grain;
	vec3 slate = mix(vec3(0.211, 0.239, 0.237), vec3(0.402, 0.413, 0.387),
		smoothstep(-0.24, 0.31, tint));
	slate += vec3(0.064, 0.061, 0.056) * paintStep(0.194, 0.04, tint + seam.g * 0.27);
	vec3 surface = mix(pigment, slate, max(rock, coast * 0.93));

	// Negative cover marks freshly exposed loam. Reuse the same grit
	// and broken brush edges as the turf surrounding the bank.
	float dirt = chip + 0.46 * grit + 0.23 * rag.g;
	float turned = paintStep(0.25, 0.134, -pigments.z + 0.73 * dirt - 0.03)
		* smoothstep(0.0, 0.28, -pigments.z);
	vec3 earth = mix(vec3(0.147, 0.138, 0.119), vec3(0.373, 0.309, 0.22),
		smoothstep(-0.29, 0.3, dirt));
	surface = mix(surface, earth, turned);
	return surface;
}

// Unlit tuft ink: the ground's broad low-frequency wash, read from world xz
// only so blades and terrain stay in one continuous field.
vec3 valley_turf(vec3 pos, float tone) {
	vec2 p = pos.xz;
	vec2 parcel = turfParcel(p);
	vec2 swipe = turfSwipe(turfSwipeCoord(p), parcel);
	vec2 lay = turfLay(turfSweepCoord(p), parcel);
	return meadowInk(tone + turfLift(parcel, swipe, lay));
}

// pigments = vec3(tone, uv), where uv.x is the signed bank distance and uv.y is
// cover. Wetness and winter only change pigment, never the scene lighting.
vec3 valley_ground(vec3 pos, vec3 n, vec3 pigments, float wet, float winter,
	float optical_range) {
	float bank;
	float chip;
	float moving = 0.5 + 0.5 * sin(dot(pos.xz, vec2(0.91, 0.41)) * 0.31
		+ moment * 0.31 + weather.z);
	vec3 c = slopeInk(pos, n, pigments, moving, bank, chip);
	// STREAM_BANK from src/environment/dale.js: damp soil darkens inside the
	// stream and eases into the bank.
	float damp = 1.0 - smoothstep(0.081, 0.32, bank + 0.19 * chip);
	c = mix(c, vec3(0.19, 0.184, 0.151) + 0.118 * chip, 0.84 * damp);
	float grass = clamp(pigments.z, 0.0, 1.0);
	float nw = vnoise(pos.xz * vec2(0.47, 0.33) + 1.7);
	float lum = dot(c, vec3(0.28, 0.57, 0.15));
	vec3 ochre = mix(vec3(0.34, 0.285, 0.19), vec3(0.64, 0.555, 0.35),
		clamp(lum * 1.35 + 0.12 * nw, 0.0, 1.0));
	c = mix(c, ochre, 0.62 * winter * (0.35 + 0.65 * grass));
	c = mix(c, c * vec3(0.62, 0.69, 0.79), wet);
	// Under the close grass the soil sees less of the sky. As the
	// tufts merge, their own wash takes over from this contact layer.
	float fade = smoothstep(18.0, 39.0, optical_range);
	float shelter = grass * (1.0 - fade) * smoothstep(0.06, 0.7, bank);
	c *= 1.0 - 0.28 * shelter;
	return c;
}

vec3 valley_ground(vec3 pos, vec3 n, vec3 pigments, float wet, float winter) {
	return valley_ground(pos, n, pigments, wet, winter, 1000.0);
}

// Riven wood: grain coordinates are uv.x across and uv.y up the bole. Broken
// strokes come straight from the original UV and break into planes instead of
// smooth noise.
vec3 valley_wood(vec3 p, vec2 uv, float tone, vec3 wn, float wet) {
	// Separate original-UV paper samples keep the broken rivens legible even
	// at a distance; never smear the coordinates with the surface normal.
	vec2 strokeA = texture(paper, uv / vec2(9.17, 20.86)).rg;
	vec2 strokeB = texture(paper, uv / vec2(2.47, 6.85) + 0.32).rg;
	vec2 grain = vec2(uv.x * 1.55 + dot(p.xz, vec2(0.27, 0.41)),
		uv.y * 0.57 + p.y * 0.24);
	float coarse = vnoise(grain * vec2(0.73, 0.39) + 1.7);
	float fibre = vnoise(grain * vec2(3.8, 1.25) + 8.3);
	float plane = vnoise(grain * vec2(0.42, 0.21) + vec2(4.1, 2.7));
	float turn = 1.52 + 0.08 * (tone - 0.5);
	float broad = vbrush(grain, turn, vec2(4.6, 0.86));
	float fine = vbrush(grain * vec2(1.0, 1.35) + vec2(4.1, 2.7),
		turn + 0.11, vec2(11.2, 1.85));
	float split = vbrush(grain * vec2(0.8, 1.0) + vec2(8.3, 1.2),
		turn - 0.07, vec2(18.5, 0.56));
	float run = brokenPlane(0.5 + 0.34 * broad + 0.18 * fine
		+ 0.10 * (plane - 0.5) + 0.32 * (strokeA.r - 0.5)
		+ 0.22 * (strokeB.r - 0.5)) - 0.5;
	float stroke = clamp(0.50 + 1.25 * run + 0.22 * (coarse - 0.5)
		+ 0.15 * (fibre - 0.5) + 0.80 * (strokeA.r - 0.5)
		+ 0.62 * (strokeB.r - 0.5), 0.0, 1.0);
	float dry = paintStep(0.34, 0.075, 0.5 + 0.58 * broad + 0.24 * fine
			+ 0.44 * (strokeA.g - 0.5) + 0.30 * (strokeB.g - 0.5))
		* paintStep(0.18, 0.11, 0.5 + 0.50 * fine - 0.30 * split);
	float crack = smoothstep(0.22, 0.46, split + 0.18 * broad
		+ 0.12 * (coarse - 0.5) + 0.30 * (strokeB.g - 0.5)
		+ 0.18 * (strokeA.g - 0.5));

	// tone is exported height over soil divided by 8 and clamped to 0..1.
	float above = clamp(tone, 0.0, 1.0) * 8.0;
	vec3 albedo = vec3(.572,.596,.602);
	float tooth = 0.88 + 0.27 * stroke + 0.12 * (plane - 0.5)
		+ 0.10 * (fibre - 0.5);
	tooth *= 1.0 - 0.34 * crack + 0.06 * dry;
	vec3 pigment = albedo * tooth;
	pigment += vec3(.067,.018,-.04) * run + vec3(.043,.019,-.027) * (stroke - 0.5);

	// Root collar from the soil line to 4 m: dark warm neutral in shade with
	// amber/ochre bounce, and pale gold on the brightest riven root tips.
	float root = 1.0 - smoothstep(0.0, 4.0, above);
	float rootLoad = clamp(0.58 + 0.46 * broad + 0.20 * (coarse - 0.5), 0.0, 1.0);
	vec3 rootCol = mix(vec3(.265,.215,.160), vec3(.495,.375,.215), rootLoad);
	float tip = smoothstep(0.56, 0.94, stroke + 0.24 * dry);
	rootCol = mix(rootCol, vec3(.855,.715,.405), tip * 0.76);
	rootCol *= 0.90 + 0.22 * stroke;
	pigment = mix(pigment, rootCol, root);

	// Upper bole: cool neutral grey-blue, a little greener and less blue than
	// before, carrying the same broken strokes.
	float upper = smoothstep(3.7, 7.5, above);
	vec3 bluegrey = mix(vec3(.485,.530,.547), vec3(.590,.618,.619),
		clamp(0.45 + 0.32 * stroke + 0.14 * (fibre - 0.5), 0.0, 1.0));
	pigment = mix(pigment, bluegrey, upper * 0.58);

	pigment += vec3(.052,.047,.041) * dry;
	pigment = mix(pigment, vec3(.225,.212,.198), crack * 0.42);
	pigment = mix(pigment, pigment * vec3(.68,.74,.82), wet * 0.86);
	float top = clamp(wn.y * 1.1 - 0.1, 0.0, 1.0);
	pigment += vec3(.036,.046,.060) * wet * top * (0.40 + 0.60 * fibre);
	return pigment;
}
