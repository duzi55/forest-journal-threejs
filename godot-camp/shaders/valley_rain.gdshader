shader_type spatial;
render_mode cull_disabled, blend_mix, unshaded, depth_draw_never;
#include "valley_weather.gdshaderinc"
// Adapted from rain.gdshader for a perspective walk-through. The MultiMesh node
// is translated to the eye; streaks stay anchored in world space and wrap in
// cells around the eye, so pausing weather freezes them while the walker moves.
varying float strength;
varying float drip;
varying vec3 drop_world;
varying float ground_y;

void vertex() {
	vec4 seed = INSTANCE_CUSTOM;
	vec3 eye = MODEL_MATRIX[3].xyz;
	drip = step(0.8, seed.w);
	float speed = mix(6.5 + seed.z * 3.0, 4.3, drip);
	float span_h = 15.0;
	float fall = mod(seed.y * span_h - speed * weather.x - eye.y, span_h);
	vec3 p;
	p.y = eye.y + fall - 2.2;
	vec2 span = vec2(32.0, 32.0);
	vec2 base = eye.xz + mod(vec2(seed.x * span.x, seed.z * span.y) - eye.xz, span) - 0.5 * span;
	vec2 slope = vec2(0.91, 0.41) * (0.075 + 0.26 * weather.z) * (1.0 - 0.92 * drip);
	// Using world y as the slant coordinate keeps a paused streak fixed in the
	// world even when the eye changes height.
	p.xz = base - slope * p.y;

	vec3 bed = valley_field(p);
	float cover = bed.b * step(p.y, bed.g);
	float t = valley_age(p);
	float rain = valley_rain_rate(t) * (1.0 - 0.83 * cover);
	float wet = cover * valley_drip_rate(t);
	float fade = 1.0 - smoothstep(12.5, 15.8, length(p.xz - eye.xz));
	fade *= smoothstep(0.0, 0.55, fall) * (1.0 - smoothstep(span_h - 3.2, span_h - 0.15, fall));
	fade *= smoothstep(bed.r, bed.r + 0.14, p.y);
	strength = fade * smoothstep(0.0, 0.47, mix(rain, wet, drip) - 0.55 * seed.y) * (0.49 + 0.58 * seed.w);
	ground_y = bed.r;

	float length_y = mix(0.15 + 0.24 * seed.w, 0.15, drip);
	vec3 streak = vec3(-slope.x, 1.0, -slope.y) * length_y * UV.y;
	streak += INV_VIEW_MATRIX[0].xyz * (UV.x - 0.5) * (0.021 + 0.014 * seed.z);
	p += streak;
	drop_world = p;
	VERTEX = p - eye;
}

void fragment() {
	float across = abs(UV.x - 0.5) * 2.0;
	float aa = max(fwidth(across), 0.035);
	float core = 1.0 - smoothstep(0.24 - aa, 0.24 + aa, across);
	float taper = smoothstep(0.0, 0.11, UV.y) * (1.0 - smoothstep(0.68, 1.0, UV.y));
	float above = drop_world.y - ground_y;
	float keep = smoothstep(0.0, 0.15, above);
	ALBEDO = mix(vec3(0.90, 0.966, 1.0), vec3(0.95, 0.96, 0.78), drip * 0.38);
	ALBEDO = mix(ALBEDO, vec3(0.48, 0.65, 0.77), smoothstep(5.0, 16.0, drop_world.y));
	ALPHA = strength * core * taper * keep;
}
