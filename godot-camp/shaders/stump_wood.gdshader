shader_type spatial;
render_mode cull_disabled,ambient_light_disabled,specular_disabled;

#include "valley_weather.gdshaderinc"
#include "valley_cloud.gdshaderinc"

uniform sampler2D paintAtlas : filter_linear_mipmap_anisotropic, repeat_enable;

vec3 meadowInk(float l) {
	return mix(vec3(0.31170, 0.42065, 0.25533),
		vec3(0.53508, 0.61290, 0.30884), smoothstep(0.125, 0.629, l));
}

#include "stump_paint.gdshaderinc"

varying vec3 v_pos;
varying float v_facing;
varying float v_sunFacing;
varying vec3 v_sky;
varying vec3 v_pigment;

// World direction of increasing V, from the screen-space UV/world Jacobian.
vec3 riven_tangent(vec3 p, vec3 n, vec2 uv) {
	vec3 dx = dFdx(p);
	vec3 dy = dFdy(p);
	vec2 dux = dFdx(uv);
	vec2 duy = dFdy(uv);
	float det = dux.x * duy.y - duy.x * dux.y;
	// dP/dV with U held constant, before the (possibly negative) UV determinant.
	vec3 t = dy * dux.x - dx * duy.x;
	if (det < 0.0) t = -t;
	t -= n * dot(t, n);
	if (dot(t, t) < 1e-10) {
		vec3 axis = abs(n.y) < 0.95 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
		t = cross(axis, n);
	}
	return normalize(t);
}

vec3 riven_shoulder(vec3 c) {
	vec3 excess = max(c - vec3(0.891), vec3(0.0));
	return c - excess * excess / (excess + 0.128);
}

// valleyDiffuse()'s sky/ground hemisphere, using the two-point day-sky
// integral in Godot's display-referred sRGB values.
vec3 riven_sky(vec3 albedo, float skyView, float height, float skyLight, float covered) {
	vec3 upper = vec3(0.509, 0.622, 0.737);
	vec3 lower = meadowInk(0.36);
	vec3 ambient = vec3(0.511, 0.524, 0.561);
	vec3 key = vec3(1.276, 1.018, 0.862);
	float skyValue = dot(upper, vec3(0.2126, 0.7152, 0.0722));
	vec3 radiance = upper / max(skyValue, 0.001);
	float localGround = inversesqrt(1.0 + height * height / 16.0);
	vec3 bounce = lower * (ambient + key * skyLight * max(sun.y, 0.0));
	vec3 horizon = mix(radiance, bounce, 0.5 * localGround);
	float hemi = 1.0 + dot(lower, vec3(0.2126, 0.7152, 0.0722));
	vec3 response = mix(0.5 * horizon, radiance, skyView) * (2.0 / hemi);
	vec3 lit = albedo * response * ambient * (1.0 - 0.18 * covered);
	return riven_shoulder(lit);
}

void vertex() {
	v_pos = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
}

void fragment() {
	vec3 basis = INV_VIEW_MATRIX[0].xyz * NORMAL.x
		+ INV_VIEW_MATRIX[1].xyz * NORMAL.y
		+ INV_VIEW_MATRIX[2].xyz * NORMAL.z;
	basis = normalize(basis);
	if (!FRONT_FACING) basis = -basis;

	vec2 fibre = vec2(UV.x, 1.0 - UV.y);
	vec3 tangent = riven_tangent(v_pos, basis, fibre);
	vec3 local = v_pos - vec3(18.9, 2.219307, -82.0);
	vec3 age = vec3(8.0 * COLOR.g, (COLOR.r - 0.53) * 1.55,
		smoothstep(0.70, 0.88, COLOR.r));
	float range = distance(INV_VIEW_MATRIX[3].xyz, v_pos);

	vec3 albedo;
	vec3 nrm;
	float facing;
	float skyView;
	riven_paint(v_pos, local, basis, tangent, age, fibre, range,
		albedo, nrm, facing, skyView);
	albedo *= mix(vec3(1.0), vec3(1.08, 0.93, 0.78),
		min(1.0, 0.25 + 0.65 * age.z
			+ 0.38 * (1.0 - smoothstep(0.2, 5.0, age.x))));

	v_facing = mix(facing, dot(basis, sun), 0.36);
	v_sunFacing = smoothstep(-0.04, 0.18, dot(basis, sun));
	NORMAL = normalize(VIEW_MATRIX[0].xyz * nrm.x
		+ VIEW_MATRIX[1].xyz * nrm.y
		+ VIEW_MATRIX[2].xyz * nrm.z);

	// opening(world) and the slightly offset soft cloud shadow.
	float skyLight = 1.0 - 0.91 * clamp(
		cloud_mass(cloud_uv(v_pos, sun, moment)), 0.0, 1.0);
	float covered = clamp(
		cloud_mass(cloud_uv(v_pos + basis * 0.052, sun, moment)), 0.0, 1.0);

	float wet = valley_film(v_pos);
	vec3 film = mix(vec3(1.0), vec3(0.69, 0.76, 0.86), wet);
	float mist = clamp(
		0.16 * smoothstep(15.0, 62.0, range)
		+ 0.40 * smoothstep(52.0, 208.0, range)
		+ weather.w * 0.12, 0.0, 0.85);
	float keep = 1.0 - mist;

	vec3 skyLit = riven_sky(albedo, skyView, age.x, skyLight, covered) * film;
	v_sky = skyLit;
	v_pigment = albedo * film;
	ALBEDO = albedo * film * keep;
	vec3 mistColor = mix(vec3(0.63, 0.733, 0.811), valley_mist_color(), weather.w);
	EMISSION = skyLit * keep + mistColor * mist;
}

void light() {
	float facing = max(v_facing, 0.0);
	// RIVEN_STROKES roughness (.76) dispersion from valleyDiffuse.
	float dispersion = 1.0 - 0.5 * 0.76 * 0.76 / (0.76 * 0.76 + 0.33);
	float direct = facing * dispersion * (1.0 + 0.44 * smoothstep(0.22, 0.82, facing));
	// cloud_mass: 1 = shaded (9% direct), 0 = bright opening (direct 1).
	float cloud = clamp(cloud_mass(cloud_uv(v_pos, sun, moment)), 0.0, 1.0);
	direct *= mix(1.0, 0.09, cloud) * v_sunFacing;
	direct = min(direct, 0.94);
	float rain = valley_rain_rate(valley_age(v_pos));
	float power = clamp(0.93 - 0.45 * weather.y - 0.16 * rain, 0.26, 0.93);
	vec3 key = vec3(1.34, 1.06, 0.75);
	DIFFUSE_LIGHT += (
		riven_shoulder(v_sky + v_pigment * key * direct * power * ATTENUATION)
		- riven_shoulder(v_sky)) / max(v_pigment, vec3(0.001));
}
