shader_type spatial;
render_mode cull_disabled, ambient_light_disabled, specular_disabled;

// Role-2 monumental riven wood, ported from src/materials/riven-wood.js
// (RIVEN_STROKES / default Three.js scene, not the Blender preview).
// Mesh interface: CUSTOM0.xyz = original local position, CUSTOM1.xyz =
// original wood (h, heart, exposed), CUSTOM2.xyz = normalized world flow,
// UV = original unflipped fibre coordinates, VERTEX/NORMAL baked in world.
#include "valley_weather.gdshaderinc"
#include "valley_cloud.gdshaderinc"

uniform sampler2D paintAtlas : filter_linear_mipmap_anisotropic, repeat_enable;

// light.js defaults for the shipped 09:00 summer scene. The sun/cloud and
// weather uniforms above come from the existing valley includes.
uniform vec3 sky = vec3(1.0, 0.0, 0.0); // x day, y gold, z night
uniform vec3 sunAmbient = vec3(0.511, 0.524, 0.561);
uniform vec3 sunKey = vec3(1.276, 1.018, 0.862);
uniform float mistAmount : hint_range(0.0, 1.0) = 1.0;

vec3 meadowInk(float l) {
	return mix(vec3(0.31170, 0.42065, 0.25533),
		vec3(0.53508, 0.61290, 0.30884), smoothstep(0.125, 0.629, l));
}

#include "stump_paint.gdshaderinc"

varying vec3 v_world;
varying vec3 v_local;
varying vec3 v_wood;
varying vec3 v_flow;
varying vec2 v_fibre;

void vertex() {
	v_world = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	v_local = CUSTOM0.xyz;
	v_wood = CUSTOM1.xyz;
	v_flow = normalize(CUSTOM2.xyz);
	v_fibre = UV;
}

// opening(world) from the shared low cloud bank, matching valley.gdshader.
float riven_opening(vec3 p) {
	return 1.0 - 0.91 * clamp(
		cloud_mass(cloud_uv(p, sun, moment)), 0.0, 1.0);
}

// src/lighting/valley-diffuse.js: valleySkyBands / diffuseSky.
void valleySkyBands(float a, float streaks, float halo, out vec3 day, out vec3 night) {
	vec3 blue = mix(vec3(0.836, 0.891, 0.959),
		vec3(0.607, 0.739, 0.88), smoothstep(-0.04, 0.35, a));
	blue = mix(blue, vec3(0.232, 0.422, 0.634), smoothstep(0.26, 0.91, a));
	blue += streaks + vec3(0.24, 0.164, 0.073) * halo;
	vec3 peach = mix(vec3(0.988, 0.705, 0.507),
		vec3(0.423, 0.422, 0.601), smoothstep(0.024, 0.53, a));
	day = mix(blue, peach + vec3(0.188, 0.103, 0.042) * halo, 0.86 * sky.y);
	night = mix(vec3(0.168, 0.247, 0.35),
		vec3(0.049, 0.093, 0.19), smoothstep(-0.045, 0.45, a));
}

vec3 riven_sky_band(float a) {
	vec3 day;
	vec3 night;
	valleySkyBands(a, 0.0, 0.0, day, night);
	return mix(night, day, sky.x);
}

vec3 riven_diffuse_sky() {
	return 0.5 * (riven_sky_band(0.21132487) + riven_sky_band(0.78867513));
}

// src/lighting/light.js: wash. Colours are display pigments throughout.
vec3 riven_wash(vec3 ink, float sunAmount, float leaf) {
	float l = dot(ink, vec3(0.287, 0.59, 0.123));
	float soft = 0.09 + 0.03 * leaf;
	vec3 c = mix(ink, vec3(l), soft);
	c = c * 0.963 + vec3(0.034, 0.036, 0.028);
	float dusk = sky.y;
	vec3 cool = c * vec3(0.77, 0.86, 0.92) + vec3(0.015, 0.026, 0.051);
	vec3 warm = c * vec3(1.061, 1.044, 0.982) + vec3(0.025, 0.023, 0.014);
	vec3 noon = mix(ink, mix(cool, warm, sunAmount), 0.24);
	vec3 honey = mix(c * vec3(0.64, 0.51, 0.58) + vec3(0.099, 0.052, 0.101),
		c * vec3(1.045, 0.845, 0.655) + vec3(0.082, 0.064, 0.053), sunAmount);
	vec3 midnight = c * vec3(0.226, 0.341, 0.48) + vec3(0.014, 0.042, 0.104);
	midnight += vec3(0.087, 0.139, 0.166) * sunAmount * (0.23 + l);
	return mix(midnight, mix(noon, honey, dusk), sky.x);
}

// src/lighting/valley-diffuse.js: valleyDiffuse, with SUN_FILTER enabled.
vec3 riven_diffuse(vec3 albedo, float facing, float skyView, float h, float rough,
		vec3 ground, float skyLight, float covered) {
	vec3 upper = riven_diffuse_sky();
	vec3 lower = ground;
	vec3 ambient = sunAmbient + valley_ambient_offset();
	float sun_gain = valley_sun_control();
	float skyValue = dot(upper, vec3(0.2126, 0.7152, 0.0722));
	vec3 radiance = upper / max(skyValue, 0.001);
	vec3 bounce = lower * (ambient + sunKey * skyLight * max(0.0, sun.y) * sun_gain);
	float localGround = inversesqrt(1.0 + h * h / 16.0);
	vec3 horizon = mix(radiance, bounce, 0.5 * localGround);
	float hemi = 1.0 + dot(lower, vec3(0.2126, 0.7152, 0.0722));
	vec3 response = mix(0.5 * horizon, radiance, skyView) * (2.0 / hemi);
	float dispersion = 1.0 - 0.5 * rough * rough / (rough * rough + 0.33);
	float key = max(0.0, facing);
	float direct = skyLight * (1.0 - covered) * key * dispersion
		* (1.0 + 0.44 * smoothstep(0.22, 0.82, key)) * sun_gain;
	vec3 diffuse = response * ambient * (1.0 - 0.18 * covered);
	// ROOT_BED: soilA/soilB probes are absent from the Godot interface, so
	// approximate groundLight with the computed ground-hemisphere bounce.
	float contact = smoothstep(-0.06, 0.39, h);
	float foot = 1.0 - smoothstep(1.4, 5.9, h);
	float view = 0.69 * clamp(1.0 - skyView, 0.0, 1.0);
	vec3 fill = radiance * ambient * (1.0 - 0.18 * covered);
	diffuse = mix(diffuse,
		mix(0.94 * fill, bounce, view) * mix(0.47, 1.0, contact), foot);
	vec3 lit = albedo * (diffuse + direct * sunKey);
	vec3 excess = max(vec3(0.0), lit - vec3(0.891));
	lit -= excess * excess / (excess + vec3(0.128));
	return riven_wash(lit, direct, 0.0);
}

// src/materials/valley.js: valleyAir, including the shallow humid layer.
vec3 riven_air(vec3 c, vec3 p, vec3 cameraPos) {
	vec3 mist = mix(vec3(0.102, 0.164, 0.23),
		mix(vec3(0.63, 0.733, 0.811), vec3(0.937, 0.713, 0.526), sky.y), sky.x);
	float depth = distance(p, cameraPos);
	vec2 h = max(vec2(0.0),
		mix(vec2(cameraPos.y), vec2(p.y), vec2(0.25, 0.75)) - 1.0);
	vec2 density = 1.0 / (1.0 + 0.088 * h * h);
	float path = depth * 0.5 * (density.x + density.y);
	float scatter = (1.0 - exp(-0.0068 * path)) * sky.x
		* (1.0 - 0.69 * smoothstep(82.0, 154.0, depth));
	float toward = mix(0.5, 0.91, density.y / (density.x + density.y));
	float transmittance = riven_opening(mix(cameraPos, p, toward));
	float sunlight = smoothstep(-0.05, 0.58, sun.y) * transmittance;
	vec3 ambient = sunAmbient + valley_ambient_offset();
	vec3 radiance = mist * (ambient + sunKey * sunlight * 1.12 * valley_sun_control());
	c = mix(c, radiance, scatter);
	c = valley_rain_air(c, p, cameraPos, sky.x);
	float dust = 0.205 * smoothstep(15.0, 62.0, depth);
	vec3 veil = mix(mist, vec3(0.851, 0.843, 0.632),
		sky.x * (1.0 - smoothstep(37.0, 64.0, depth)) * 0.49);
	return mix(c, veil, dust + 0.58 * smoothstep(52.0, 208.0, depth));
}

void fragment() {
	vec3 world = v_world;
	vec2 fibre = v_fibre;
	vec3 local = v_local;
	vec3 age = v_wood;
	vec3 cameraPos = INV_VIEW_MATRIX[3].xyz;
	float range = distance(cameraPos, world);

	vec3 basis = INV_VIEW_MATRIX[0].xyz * NORMAL.x
		+ INV_VIEW_MATRIX[1].xyz * NORMAL.y
		+ INV_VIEW_MATRIX[2].xyz * NORMAL.z;
	basis = normalize(basis);
	if (!FRONT_FACING) basis = -basis;
	vec3 tangent = normalize(v_flow);

	vec3 albedo;
	vec3 nrm;
	float facing;
	float skyView;
	riven_paint(world, local, basis, tangent, age, fibre, range,
		albedo, nrm, facing, skyView);

	// Source cloud opening enters once via skyLight. Local shadow comes from
	// Godot's directional ATTENUATION: evaluate the covered and lit endpoints.
	float skyLight = riven_opening(world);
	vec3 ground = meadowInk(0.36);
	vec3 shadowPigment = riven_diffuse(albedo, facing, skyView, age.x, 0.76,
		ground, skyLight, 1.0);
	vec3 litPigment = riven_diffuse(albedo, facing, skyView, age.x, 0.76,
		ground, skyLight, 0.0);
	float site = clamp(mistAmount, 0.0, 1.0);
	vec3 shadow = mix(shadowPigment,
		riven_air(shadowPigment, world, cameraPos), site);
	vec3 lit = mix(litPigment,
		riven_air(litPigment, world, cameraPos), site);

	// riven-wood.js writes display pigments in the source ShaderMaterial, and
	// valley_weather targets Godot 4 Compatibility sRGB output: no extra
	// transfer function here. EMISSION is the shadow endpoint; ALBEDO is the
	// lit-minus-shadow span selected by ATTENUATION in light().
	ALBEDO = lit - shadow;
	EMISSION = shadow;
}

void light() {
	DIFFUSE_LIGHT += vec3(ATTENUATION);
}
