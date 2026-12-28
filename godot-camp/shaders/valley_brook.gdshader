shader_type spatial;
render_mode cull_disabled, depth_draw_always, ambient_light_disabled, specular_disabled;
#include "valley_weather.gdshaderinc"
#include "valley_cloud.gdshaderinc"
// Role 3 brook, ported from src/environment/valley-brook-paint.js.
// VERTEX/NORMAL arrive world-baked. CUSTOM0 = section.xyzw,
// CUSTOM1.x = fall and CUSTOM1.yz = fieldScale; UV keeps its original layout.
// Colours stay display-referred, matching the other Godot Compatibility shaders.

uniform sampler2D brush : filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D ink : filter_linear_mipmap_anisotropic, repeat_disable;

varying vec3 v_world;
varying vec3 v_local;
varying vec4 v_bank;
varying vec3 v_river;
varying vec3 v_axis;
varying vec3 v_across;
varying vec3 v_along;
varying vec2 v_field_scale;

void vertex() {
	vec4 section = CUSTOM0;
	float fall = CUSTOM1.x;
	float amplitude = smoothstep(0.005, 0.21, section.w) * (0.004 + 0.018 * fall);
	float phase = UV.y - moment * 0.63;
	float ripple = 0.72 * sin(phase * 5.4 + 4.5 * UV.x)
		+ 0.44 * sin(phase * 9.7 - 10.2 * UV.x);
	vec3 local = VERTEX;
	vec3 world = local;
	world.y += ripple * amplitude;
	v_local = local;
	v_world = world;
	v_bank = section;
	v_river = vec3(UV, fall);
	v_axis = normalize(vec3(0.0, 1.0, fall));
	v_across = vec3(1.0, 0.0, 0.0);
	v_along = vec3(0.0, 0.0, 1.0);
	v_field_scale = CUSTOM1.yz;
	VERTEX = world;
}

float brook_altitude() {
	vec3 beam = normalize(sun);
	return clamp((beam.y - 0.18) / 0.82, 0.0, 1.0);
}
float brook_day() {
	return smoothstep(-0.36, 0.19, brook_altitude());
}
float brook_dusk() {
	return 1.0 - smoothstep(0.03, 0.54, abs(brook_altitude() - 0.015));
}

// lightGLSL wash() from src/lighting/light.js. Paint values are display-referred.
vec3 wash(vec3 pigment, float sun_lit, float leaf) {
	float l = dot(pigment, vec3(0.287, 0.59, 0.123));
	float soft = 0.09 + 0.03 * leaf;
	vec3 c = mix(pigment, vec3(l), soft);
	c = c * 0.963 + vec3(0.034, 0.036, 0.028);
	float dusk = brook_dusk();
	vec3 cool = c * vec3(0.77, 0.86, 0.92) + vec3(0.015, 0.026, 0.051);
	vec3 warm = c * vec3(1.061, 1.044, 0.982) + vec3(0.025, 0.023, 0.014);
	vec3 noon = mix(pigment, mix(cool, warm, sun_lit), 0.24);
	vec3 honey = mix(c * vec3(0.64, 0.51, 0.58) + vec3(0.099, 0.052, 0.101),
		c * vec3(1.045, 0.845, 0.655) + vec3(0.082, 0.064, 0.053), sun_lit);
	vec3 midnight = c * vec3(0.226, 0.341, 0.48) + vec3(0.014, 0.042, 0.104);
	midnight += vec3(0.087, 0.139, 0.166) * sun_lit * (0.23 + l);
	return mix(midnight, mix(noon, honey, dusk), brook_day());
}

float band(float threshold, float level, float edge) {
	float width = clamp(fwidth(level) * 0.58, edge, 0.11);
	return smoothstep(threshold - width, threshold + width, level);
}

// rainMarks() from src/materials/shower.js, reading the valley field.
float rainMarks(vec3 world, float scale, float grain, bool rock) {
	float age = valley_age(world);
	float rain = valley_rain_rate(age) * (1.0 - 0.83 * valley_field(vec3(world.x, 0.0, world.z)).b);
	vec2 p = world.xz * scale;
	vec2 cell = floor(p);
	float offset = fract(sin(dot(cell, vec2(13.35, 19.3))) * 793.21);
	float tick = age * (rock ? 2.31 : 1.54) + offset;
	float seed = fract(sin(dot(cell, vec2(51.4, 88.6)) + floor(tick)) * 4391.0);
	vec2 q = fract(p) - 0.5 + 0.26 * (vec2(seed, fract(seed * 9.1)) - 0.5);
	float life = fract(tick);
	float radius = 0.017 + (rock ? 0.205 : 0.306) * life;
	float dist = length(q) - radius;
	float width = max(0.034, fwidth(dist));
	float arc = 1.0 - smoothstep(0.0, width, abs(dist));
	float gap = smoothstep(-0.14, 0.08, q.x * (seed - 0.5) + 0.39 * q.y + 0.079 * grain);
	if (rock) {
		float lip = q.y * (offset - 0.5) + q.x * (seed - 0.5);
		gap = smoothstep(0.002, 0.034, abs(lip) + 0.018 * grain)
			* (1.0 - smoothstep(0.49, 0.91, life));
	}
	float load = arc * gap * (1.0 - life)
		* smoothstep(seed, seed + 0.21, (rock ? 0.71 : 1.18) * rain);
	return load * (1.0 - smoothstep(0.072, 0.33, width));
}

vec3 waterLight(vec3 pigment, vec3 normal, float sun_lit, float blocked, vec3 camera_pos) {
	vec3 lit = wash(pigment, sun_lit, 0.0);
	float day = brook_day();
	lit *= 1.0 - vec3(0.41, 0.34, 0.23) * blocked * (0.46 + 0.54 * day);
	float far_bank = smoothstep(32.0, 119.0, length(v_world - camera_pos));
	vec3 mist = mix(vec3(0.12, 0.2, 0.29), vec3(0.68, 0.76, 0.835), day);
	// The original converts to linear for the renderer and Three converts back
	// to display; Compatibility writes the display pigment directly.
	return mix(lit, mist, 0.53 * far_bank);
}

void fragment() {
	vec3 camera_pos = INV_VIEW_MATRIX[3].xyz;
	vec3 beam = normalize(sun);
	float day = brook_day();
	vec4 stones = texture(ink, v_bank.xy);
	float rim = 0.80 * stones.r - 0.18;
	float lee = stones.g;
	float rapid = smoothstep(0.025, 0.093, v_river.z);
	float low = smoothstep(0.013, 0.27, v_bank.w);
	float edge = smoothstep(0.48, 1.0, abs(v_river.x));
	float x = v_river.x;
	float drift = v_river.y - moment * 0.62;
	vec4 pool = texture(brush, v_local.xz * vec2(0.052, 0.096));
	vec4 under = texture(brush, vec2(drift * 0.149, x * 0.327) + 0.034 * pool.gg);
	vec2 stream = vec2(drift * 0.322, x * 0.81) + vec2(0.034, 0.053) * (under.ga - 0.5);
	vec4 smear = texture(brush, stream);
	vec2 crest = vec2(x * 0.53, drift * 0.31) + 0.019 * (smear.gg - 0.5);
	vec4 ripples = texture(brush, crest);
	vec4 chips = texture(brush, crest * vec2(2.16, 2.51) + 0.037 * under.rg);
	float detail = 1.0 - smoothstep(0.08, 0.63, fwidth(drift) + fwidth(x));
	float drag = 0.28 * (under.r - 0.5) + 0.22 * (smear.a - 0.5) + 0.113 * (chips.r - 0.5);
	float coarse = 0.74 * under.g + 0.26 * smear.g;
	float moving = 0.75 * smear.g + 0.25 * chips.g;

	// Silver light grazes the stream; from above the same patches show the
	// cooler, deeper wash of the bed.
	vec3 eye = normalize(camera_pos - v_world);
	vec3 n = normalize(v_axis + (0.19 + 0.32 * lee + 0.17 * rapid)
		* (v_across * (smear.g - 0.5) + v_along * (ripples.g - 0.5)));
	float up = clamp(dot(eye, n), 0.0, 1.0);
	float face = dot(n, beam);
	// The moving valley cloud bank supplies the clear-sky transmission.
	float front = clamp(cloud_mass(cloud_uv(v_world, sun, moment)), 0.0, 1.0);
	float clear_sky = 1.0 - 0.91 * front;
	float open = 1.0 - smoothstep(0.15, 0.76, up);
	vec3 ray = reflect(-eye, n);
	float glint_power = pow(max(0.0, dot(ray, beam)), 8.0);
	float light_patch = 0.49 * pool.g + 0.361 * coarse + 0.149 * ripples.g + 0.33 * drag;

	// Trace two lengths along the local reflected ray. A short stone reflects
	// only at the waterline; high, distant rocks reach further.
	vec2 plane_ray = vec2(dot(ray, v_across), dot(ray, v_along));
	vec2 dir = vec2(plane_ray.x - plane_ray.y * v_bank.z, plane_ray.y)
		* v_field_scale / max(0.29, ray.y);
	vec4 near_rock = texture(ink, v_bank.xy + dir * (0.107 + 0.069 * drag));
	vec4 far_rock = texture(ink, v_bank.xy + dir * (0.372 + 0.27 * drag));
	float dark = max(near_rock.a * smoothstep(0.014, 0.17, near_rock.b),
		far_rock.a * smoothstep(0.17, 0.51, far_rock.b));
	dark = max(dark * open, 1.0 - smoothstep(0.0, 0.155, rim));

	// Thin interrupted strokes, rather than an outline around every rock.
	float pulse = 0.53 * moving + 0.28 * smear.r + 0.19 * chips.a;
	float wash_ring = 1.0 - smoothstep(0.011, 0.061,
		abs(rim - 0.061 - 0.05 * (moving - 0.5)));
	float spur = band(0.519, 0.71 * pulse + 0.29 * ripples.g, 0.061) * wash_ring;
	float churn = 0.28 * rapid + 0.42 * lee;
	float spume = band(0.87, 0.57 * pulse + 0.22 * ripples.b + 0.24 * smear.a
		+ 0.161 * chips.b + churn, 0.052);
	float skip = band(0.634, under.a + 0.166 * drag, 0.043);
	float edge_paint = band(0.659, ripples.b + 0.37 * chips.b + 0.31 * drag, 0.069);
	float flash = 0.54 * skip * edge_paint * (0.66 + 0.34 * open);
	float foam = max(spur, max(spume, flash));
	float far_wash = smoothstep(26.0, 48.0, distance(v_world, camera_pos));
	float rain_mark = 0.0;
	if (weather.x > 17.0) {
		rain_mark = rainMarks(v_world, 2.24, ripples.g - 0.5, false);
	}

	// Reveal the immersed shoulder through a narrow window in the silver wash.
	float toe = 1.0 - smoothstep(0.036, 0.245, rim + 0.071 * drag);
	float refract_depth = texture(ink, v_bank.xy - dir * 0.107).a;
	float shallows = max(0.67 * toe, refract_depth) * low;
	float alpha = 1.0 - 0.65 * shallows * (1.0 - foam) * (0.72 + 0.28 * up);

	// The original crown shadow is the engine's directional shadow. Evaluate
	// the wash at the unblocked and blocked endpoints; light() selects them.
	float lit_gate = smoothstep(-0.04, 0.91, face) * clear_sky * valley_sun_control();
	vec3 sun_key = vec3(1.276, 1.018, 0.862);
	vec3 col_lit = vec3(0.0);
	vec3 col_shadow = vec3(0.0);
	for (int i = 0; i < 2; i++) {
		float blocked = float(i);
		float sun_lit = lit_gate * (1.0 - blocked);
		float glimmer = glint_power * sun_lit;
		float value = light_patch + 0.082 * (face - 0.68) * clear_sky + 0.113 * open
			+ 0.132 * glimmer - 0.159 * edge;
		vec3 paint = mix(vec3(0.105, 0.215, 0.242), vec3(0.249, 0.315, 0.382),
			band(0.296, value, 0.029));
		paint = mix(paint, vec3(0.379, 0.445, 0.525), band(0.453, value, 0.029));
		paint = mix(paint, vec3(0.513, 0.586, 0.672), band(0.562, value, 0.036));
		paint = mix(paint, vec3(0.642, 0.692, 0.758), band(0.67, value, 0.033));
		paint = mix(paint, vec3(0.751, 0.795, 0.851), band(0.787, value, 0.042));
		paint += vec3(drag * 0.275);
		float bottom = (1.0 - open) * (0.18 + 0.34 * (1.0 - low));
		paint = mix(paint, vec3(0.207, 0.332, 0.384) + 0.28 * coarse + 0.4 * drag, bottom);
		paint *= 0.84 + 0.16 * low;
		float lip = smoothstep(0.006, 0.102, v_bank.w + 0.079 * drag);
		paint = mix(vec3(0.199, 0.246, 0.276) + 0.18 * drag, paint, 0.43 + 0.57 * lip);
		paint = mix(paint, vec3(0.142, 0.195, 0.236) + 0.23 * drag, 0.76 * dark);
		paint = mix(paint, vec3(0.82, 0.92, 0.926), 0.816 * foam);
		paint = mix(paint, vec3(0.973, 0.989, 0.991),
			0.68 * band(0.78, foam * 0.68 + chips.b * 0.42, 0.06) * detail);
		paint = mix(paint, vec3(0.468, 0.522, 0.61), 0.206 * (1.0 - far_wash));
		paint = mix(paint, vec3(0.641, 0.725, 0.783), 0.502 * far_wash);
		paint *= valley_ambient_scale();
		// SUN_FILTER: cool reflected sky remains under cloud; glints and shallow
		// gravel take their warmth from direct sun.
		paint += vec3(0.119, 0.083, 0.049) * (1.0 - far_wash) * (1.0 - 0.84 * dark) * open;
		paint *= mix(vec3(0.961, 0.976, 1.0), mix(vec3(1.0), sun_key, 0.203), sun_lit * day);
		paint = mix(paint, vec3(0.121, 0.249, 0.302) + 0.21 * drag,
			0.43 * shallows * (1.0 - foam));
		paint = mix(paint, vec3(0.76, 0.9, 0.91), rain_mark);
		vec3 lit = waterLight(paint, n, sun_lit, blocked * 0.84, camera_pos);
		if (i == 0) {
			col_lit = lit;
		} else {
			col_shadow = lit;
		}
	}

	// light() adds ATTENUATION, so ALBEDO * DIFFUSE_LIGHT + EMISSION selects
	// col_lit in open sun and col_shadow under the directional shadow map.
	col_lit = valley_rain_air(col_lit, v_world, camera_pos, day);
	col_shadow = valley_rain_air(col_shadow, v_world, camera_pos, day);
	ALBEDO = col_lit - col_shadow;
	EMISSION = col_shadow;
	ALPHA = clamp(alpha, 0.0, 1.0);
}

void light() {
	DIFFUSE_LIGHT += vec3(clamp(ATTENUATION, 0.0, 1.0));
}
