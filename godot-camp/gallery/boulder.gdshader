shader_type spatial;
render_mode ambient_light_disabled, specular_disabled, cull_disabled;

uniform float gamma_exponent = 1.0;
uniform vec3 sun = vec3(-0.68604, 0.71945, 0.10838);

varying vec3 world_normal;

vec3 srgb_oetf(vec3 c) {
	vec3 lo = c * 12.92;
	vec3 hi = 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055;
	return mix(lo, hi, step(vec3(0.0031308), c));
}

vec3 srgb_eotf(vec3 c) {
	vec3 lo = c / 12.92;
	vec3 hi = pow((max(c, vec3(0.0)) + 0.055) / 1.055, vec3(2.4));
	return mix(lo, hi, step(vec3(0.04045), c));
}

void vertex() {
	world_normal = normalize(MODEL_NORMAL_MATRIX * NORMAL);
}

void fragment() {
	vec3 wn = normalize(world_normal);
	if (!FRONT_FACING) {
		wn = -wn;
	}

	vec3 pigment = pow(clamp(COLOR.rgb, 0.0, 1.0), vec3(max(gamma_exponent, 0.01)));

	float f = dot(wn, normalize(sun));
	vec3 tone = mix(vec3(0.62, 0.74, 0.85), vec3(1.58, 1.49, 1.25), smoothstep(-0.3, 0.78, f));
	vec3 c = srgb_oetf(pigment * tone);

	float daylight = clamp(0.93 * (0.84 + 0.2 * f), 0.05, 1.0);
	vec3 gray = mix(c, vec3(dot(c, vec3(0.287, 0.59, 0.123))), 0.09) * 0.963 + vec3(0.034, 0.036, 0.028);
	vec3 cool = gray * vec3(0.77, 0.86, 0.92) + vec3(0.015, 0.026, 0.051);
	vec3 warm = gray * vec3(1.061, 1.044, 0.982) + vec3(0.025, 0.023, 0.014);
	c = mix(c, mix(cool, warm, daylight), 0.24);

	float v = dot(c, vec3(0.28, 0.61, 0.11)) * 11.0;
	float aa = min(0.18, 0.035 + 0.45 * fwidth(v));
	float painted = floor(v) + smoothstep(0.5 - aa, 0.5 + aa, fract(v));
	c += vec3(0.72 * (painted - v) / 11.0);

	if (!OUTPUT_IS_SRGB) {
		c = srgb_eotf(c);
	}
	EMISSION = c * mix(vec3(0.70, 0.78, 0.88), vec3(1.0), smoothstep(-0.42, 0.20, f));
	ALBEDO = vec3(0.0);
}

void light() {
	DIFFUSE_LIGHT += vec3(ATTENUATION);
}
