shader_type spatial;
render_mode cull_disabled,ambient_light_disabled,specular_disabled;
#include "res://gallery/specimen_margin.gdshaderinc"

// CUSTOM0..3 packing (see tools/gallery/instances.mjs):
// 1 understory: A(root,t) B(shade rgb) C(glow rgb,t) D(bend,0,wind,1)
// 2 grassland:  A(root,t) B(dir xz,hXZ,hY) C(color,wind) D(bend0,wash,tint,2)
// 3 valley:     A(root,t) B(sway,lxz,ly,level) C(K,gx,gz,wind) D(0,0,0,3)
// 4 awns:       A(root,h) B(wind xyz) C(col) D(fan,dir x,dir z,4)
// 5 swath:      A(root,wind) B(gx,gy,foot z,w) C(tone,ripe,t,crest) D(liftCoef,0,0,5)

uniform vec3 sun = vec3(0.0, 1.0, 0.0);
uniform float moment = 0.0;
uniform sampler2D swatches : filter_linear, repeat_disable;
uniform sampler2D brush : filter_linear, repeat_disable;

varying vec3 v_world;
varying vec4 v_col;
varying vec4 v_col2;
varying vec4 v_data;
varying vec4 v_ctrl;
varying vec2 v_uv;
varying float v_mode;

float current_at(vec3 p) {
	float travel = dot(p.xz, vec2(0.91, 0.41));
	float phase = moment * 1.64 - travel * 1.03 + p.y * 0.37;
	float wave = sin(phase) + 0.37 * sin(phase * 1.76 + p.z * 0.94) + 0.16 * sin(phase * 3.1 + p.x);
	float front = 0.5 + 0.5 * sin(0.93 * moment - 0.71 * travel + 0.4 * sin(p.z * 1.2));
	return 0.19 + 0.41 * front + wave * (0.36 + 0.48 * front);
}

vec3 dye(float row, float t) {
	return textureLod(swatches, vec2(clamp(t, 0.002, 0.998), (row + 0.5) / float(textureSize(swatches, 0).y)), 0.0).rgb;
}

vec3 meadow_ink(float l) {
	vec3 c = mix(vec3(0.08, 0.12, 0.11), vec3(0.19, 0.29, 0.17), smoothstep(-0.23, 0.312, l));
	c = mix(c, vec3(0.36, 0.48, 0.25), smoothstep(0.125, 0.629, l));
	return mix(c, vec3(0.52, 0.62, 0.34), smoothstep(0.619, 0.968, l));
}

void vertex() {
	vec4 A = CUSTOM0;
	vec4 B = CUSTOM1;
	vec4 C = CUSTOM2;
	vec4 D = CUSTOM3;
	float mode = D.w;
	vec3 P = VERTEX;
	v_world = P;
	v_col = vec4(1.0, 1.0, 1.0, 0.0);
	v_col2 = vec4(1.0, 1.0, 1.0, 0.0);
	v_data = vec4(0.0);
	v_ctrl = vec4(0.0);
	v_uv = UV;
	v_mode = mode;

	if (mode < 1.5) {
		float t = A.w;
		float wind = D.z;
		float bend = D.x * t;
		float gust = current_at(A.xyz);
		float bb = gust * 0.35 + 0.085 * sin(4.1 * moment - 2.16 * A.x + A.z * 2.4);
		float ang = wind * 1.24 * bb * smoothstep(0.0, 0.245, bend);
		P += vec3(0.90 * sin(ang), cos(ang) - 1.0, 0.43 * sin(ang)) * bend * 0.62;
		v_col = vec4(B.rgb, 0.0);
		v_col2 = vec4(C.rgb, t);
		v_data = vec4(t, 0.0, 0.0, 0.0);
	} else if (mode < 2.5) {
		float t = A.w;
		float wind = C.w;
		float wave = wind * current_at(A.xyz);
		float bend0 = D.x;
		float lo = D.y > 0.5 ? -0.93 : -0.9;
		float hi = D.y > 0.5 ? 1.14 : 1.08;
		float bend1 = clamp(bend0 + 0.59 * wave * (0.58 + 0.42 * t), lo, hi);
		float ds = sin(bend1) - sin(bend0);
		float dc = cos(bend1) - cos(bend0);
		P.x += B.x * B.z * t * ds;
		P.z += B.y * B.z * t * ds;
		P.y += B.w * t * dc;
		v_col = vec4(C.rgb, 0.0);
		v_data = vec4(t, D.y, D.z, wave);
	} else if (mode < 3.5) {
		float t = A.w;
		float wind = C.w;
		float wave = wind * current_at(A.xyz);
		float ds = C.x * wave;
		float sway0 = B.x;
		float sway1 = sway0 + ds;
		float c0 = t * (0.985 - clamp(abs(sway0) * 0.327, 0.0, 0.44));
		float c1 = t * (0.985 - clamp(abs(sway1) * 0.327, 0.0, 0.44));
		P.x += B.y * ds;
		P.z += B.y * 0.28 * ds;
		P.y += B.z * (c1 - c0);
		float level = B.w + 0.11 * wave * t;
		v_col = vec4(meadow_ink(level) * (0.738 + 0.363 * t), 0.0);
		v_data = vec4(t, 0.0, 0.0, 0.0);
	} else if (mode < 4.5) {
		float h = A.w;
		float wave = current_at(A.xyz * 5.0);
		P += B.xyz * wave;
		float direct = clamp(0.52 + 0.32 * dot(sun, normalize(vec3(D.y, 0.0, D.z))) + 0.38 * sun.y, 0.0, 1.0);
		if (D.x > 0.5) {
			direct = mix(sun.y, direct, 0.48);
		}
		v_col = vec4(C.rgb, 0.0);
		v_data = vec4(D.x, h, direct, 0.0);
	} else {
		float wind = A.w;
		float gust = wind * current_at(A.xyz);
		float dx = B.x * gust;
		float dz = B.y * gust;
		float dy = 0.81 * (dx * B.z + dz * B.w) + D.x * max(0.0, gust);
		P += vec3(dx, dy, dz);
		v_col = C;
		v_data = vec4(gust, 0.0, 0.0, 0.0);
	}

	VERTEX = P;
	v_world = P;
}

void fragment() {
	float mode = v_mode;
	vec3 n = normalize(cross(dFdx(v_world), dFdy(v_world)));
	if (dot(n, INV_VIEW_MATRIX[2].xyz) < 0.0) {
		n = -n;
	}
	float facing = dot(n, sun);
	vec3 pigment = vec3(1.0);

	if (mode < 1.5) {
		vec4 paint = texture(brush, v_uv);
		if (paint.a < 0.36) {
			discard;
		}
		float t = v_col2.w;
		float val = clamp(paint.r / max(0.38, paint.a), 0.07, 0.98);
		float lightness = clamp(0.12 + 0.83 * t + 0.82 * (val - 0.50), 0.01, 1.0);
		lightness = mix(lightness, floor(lightness * 6.0 + 0.5) / 6.0, 0.57);
		pigment = mix(v_col.rgb, v_col2.rgb, lightness) * (0.79 + 0.41 * val);
	} else if (mode < 2.5) {
		float t = v_data.x;
		float wash = v_data.y;
		float tint = v_data.z;
		float wave = v_data.w;
		vec3 color = v_col.rgb;
		vec3 tip = mix(vec3(0.68, 0.78, 0.80), vec3(1.38, 1.24, 1.04), t);
		vec3 ink = color * tip * (0.92 + 0.22 * facing + tint + 0.26 * wave * t);
		if (wash > 0.5) {
			float flat_light = sun.y;
			float height_tone = 0.9 + 0.26 * t;
			vec3 wash_color = color * vec3(1.05, 1.0, 0.97) * height_tone * (0.96 + 0.18 * flat_light + 0.3 * wave * t);
			ink = mix(wash_color, ink, tint > 0.3 ? 0.81 : 0.42);
			facing = mix(flat_light, facing, 0.42);
			float x = v_world.x * 21.0 + v_world.z * 17.0;
			float grain = sin(x + t * 5.3) + 0.37 * cos(x * 1.66 + t * 7.1);
			float end = 0.86 + 0.11 * grain;
			float aa = clamp(fwidth(x) * 0.22, 0.018, 0.13);
			float alpha = smoothstep(0.0, 0.42, t) * (1.0 - smoothstep(end - aa, end + aa, t));
			if (alpha < 0.39) {
				discard;
			}
		}
		ink.r += max(0.0, tint - 0.19) * 0.36 * t;
		pigment = ink;
	} else if (mode < 3.5) {
		pigment = v_col.rgb;
	} else if (mode < 4.5) {
		vec3 tone = v_col.rgb;
		float fan = v_data.x;
		float h = v_data.y;
		float direct = v_data.z;
		if (fan > 0.5) {
			vec4 mark = texture(brush, v_uv);
			if (mark.a < 0.35) {
				discard;
			}
			float value = mark.r / max(0.002, mark.a) - 0.5;
			tone *= 1.0 + 0.36 * value;
			tone += vec3(0.052, 0.055, 0.023) * smoothstep(0.74, 0.86, h);
		}
		float direct_sun = clamp(direct * (0.35 + 0.65 * smoothstep(0.25, 0.77, h)), 0.0, 1.0);
		pigment = tone * mix(vec3(0.60, 0.57, 0.61), vec3(1.07, 1.03, 0.98), direct_sun);
		facing = direct_sun * 2.0 - 1.0;
	} else {
		float tone = v_col.x;
		float ripe = v_col.y;
		float t = v_col.z;
		float crest_w = v_col.w;
		vec3 base = meadow_ink(tone - 0.066 + 0.037 * ripe);
		vec3 dry = meadow_ink(tone + 0.082 + 0.054 * ripe);
		float crest = smoothstep(0.384, 0.83, t);
		vec3 body = mix(base * vec3(0.44, 0.493, 0.547), dry, crest);
		vec4 dab = texture(brush, v_uv);
		float edge = abs(fract(v_uv.x * 4.0) - 0.5);
		float mask = dab.a * (1.0 - smoothstep(0.291, 0.452, edge)) * smoothstep(0.041, 0.284, t + 0.058 * dab.r);
		if (mask < 0.419) {
			discard;
		}
		vec2 load = clamp(dab.rg / max(0.18, dab.a), 0.0, 1.0);
		float passed = clamp(0.43 + 0.62 * facing, 0.0, 1.0);
		float mark = (load.x - 0.47) * 0.32;
		float dry_m = load.g * smoothstep(0.38, 0.8, t) * 0.177 * crest_w * passed;
		float grade_y = 0.224 + 0.536 * passed;
		pigment = body + grade_y * vec3(1.0, 0.97, 0.724) * (mark + dry_m);
	}

	float k = clamp(0.5 + 0.5 * facing, 0.0, 1.0);
	vec3 lit = pigment * mix(vec3(0.62, 0.72, 0.82), vec3(1.06, 1.03, 0.97), k) * (0.78 + 0.28 * k);
	float margin = specimen_margin_amount(v_world.xz);
	ALBEDO = lit * 0.42 * margin;
	EMISSION = mix(vec3(1.0), lit * 0.58, margin);
}

void light() {
	DIFFUSE_LIGHT += vec3(ATTENUATION);
}
