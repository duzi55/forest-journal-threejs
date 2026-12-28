shader_type spatial;
render_mode unshaded, cull_front, fog_disabled;

// Distant fronts and the overhead scud are both fields in world space.
// The camera changes only the viewing ray; time moves the cloud layers.
uniform vec4 weather;
uniform vec3 sun;
uniform sampler2D mountain_brush : repeat_enable, filter_linear_mipmap;
#include "valley_cloud.gdshaderinc"

vec3 valley_day(vec3 d) {
	vec3 sd = normalize(sun);
	// Same day bands as valleySkyBands in valley-diffuse.js, with the dome's
	// three mountain-brush projections from the Three.js firmament.
	vec3 p = d * vec3(.49, .89, .49);
	float streak = dot(d * d, vec3(
		texture(mountain_brush, p.zy).g,
		texture(mountain_brush, p.xz).g,
		texture(mountain_brush, p.xy).g)) - .46;
	float gust = vc_wash(vec2(d.x + .33 * d.z, d.y - .31 * d.x) * vec2(6.0, 12.0)) - .5;
	gust += .35 * (vc_wash(vec2(d.x - .27 * d.z, d.y + .24 * d.x) * vec2(17.0, 31.0)) - .5);
	float a = d.y + .054 * gust + .072 * streak;
	float facing = clamp(dot(d, sd), 0.0, 1.0);
	float halo = facing * facing;
	vec3 blue = mix(vec3(.836, .891, .959), vec3(.607, .739, .88), smoothstep(-.04, .35, a));
	blue = mix(blue, vec3(.232, .422, .634), smoothstep(.26, .91, a));
	blue += .178 * streak + .044 * gust + vec3(.24, .164, .073) * halo;
	float aureole = exp(-13.0 * (1.0 - facing)) * .22 + exp(-180.0 * (1.0 - facing)) * .43;
	blue += vec3(1.0, .88, .62) * aureole;
	float disc = 1.0 - smoothstep(.0034, .0057, length(d - sd));
	return mix(blue, vec3(1.0, .993, .948), disc);
}

void fragment() {
	vec3 r = normalize(mat3(INV_VIEW_MATRIX) * (-VIEW));
	vec3 sky = valley_day(r);
	float t = weather.x;

	// Distant towering front. hp.y is world elevation, used only for the
	// gradual wash of cloud into the horizon. The primary front in this
	// azimuth window is real geometry in the valley scene, so keep only the
	// procedural fronts elsewhere around the horizon.
	vec2 hp = high_cloud_uv(r, t);
	float hm = high_cloud_mass(hp);
	float hl = high_cloud_light(hp, hm);
	vec3 hc = vc_palette(hl);
	float haze = (1.0 - smoothstep(-.04, .10, hp.y)) * .50;
	hc = mix(hc, sky, haze);
	float primary = step(-.4, hp.x) * step(hp.x, 1.42);
	float ha = smoothstep(.14, .52, hm) * smoothstep(-.085, .035, hp.y);
	sky = mix(sky, hc, ha * (1.0 - primary));

	// The nearer bank at y=96 crosses overhead and carries the same shadows
	// that the terrain light samples through cloud_uv/cloud_mass.
	vec2 lp = cloud_uv(CAMERA_POSITION_WORLD, r, t);
	float lm = cloud_mass(lp);
	float ll = low_cloud_light(lp, lm);
	sky = mix(sky, vc_palette(ll), smoothstep(.20, .56, lm));

	// Rain weather still rolls the valley sky into the cooler overcast wash.
	float high = smoothstep(0.0, .73, r.y);
	float cover = max(hm, lm);
	vec3 storm = mix(vec3(.54, .63, .71), vec3(.25, .33, .44), high * .55 + .52 * cover);
	ALBEDO = mix(sky, storm, .9 * weather.y);
}
