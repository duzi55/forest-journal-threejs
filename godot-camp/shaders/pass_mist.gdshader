shader_type spatial;
render_mode unshaded, blend_mix, cull_disabled, depth_draw_never, fog_disabled, shadows_disabled;

uniform vec3 sun;
uniform float moment;
uniform vec4 weather;
uniform sampler2D stain : filter_linear_mipmap, repeat_enable;

varying vec4 at;
varying vec3 ink;

void vertex() {
	vec4 coords = vec4(UV, UV2);
	vec4 tuft = CUSTOM0;
	vec3 tone = CUSTOM1.xyz;

	vec3 center = VERTEX;
	// Each ravine supplies short-lived wisps to the same prevailing
	// wind. Three overlapping ages let a ribbon cross a fixed spur
	// without exposing a wrap or leaving its source empty.
	float cohort = mod(floor(tuft.y * 2.0), 3.0) - 1.0;
	float phase = .5 + .304 * cohort + .116 * (fract(tuft.y * 2.0) - .5);
	float speed = .0127 + .0025 * sin(tuft.z);
	float age = fract(phase + moment * speed);
	float life = smoothstep(.01, .27, age) * (1.0 - smoothstep(.69, .992, age));
	float drift = (age - .5) * (54.0 + 12.0 * cos(tuft.z));
	float eddy = .09 * moment + tuft.z;
	center.xz += vec2(.91, .41) * drift;
	center.y += .105 * coords.w * cos(.8 * eddy + tuft.y) + 1.4 * sin(.12 * drift + tuft.z);
	vec4 p = MODELVIEW_MATRIX * vec4(center, 1.0);
	float a = tuft.x + .051 * sin(eddy + tuft.y);
	p.xy += mat2(vec2(cos(a), sin(a)), vec2(-sin(a), cos(a))) * coords.xy * coords.zw * .5;
	POSITION = PROJECTION_MATRIX * p;
	at = vec4(coords.xy, tuft.y, tuft.w * life);
	vec3 n = normalize(tone);
	float lit = clamp(.38 + .29 * sun.y + .34 * dot(n, sun) + .13 * n.y + .043 * sin(tuft.y), 0.0, 1.0);
	vec3 color = mix(vec3(.594, .701, .815), vec3(.783, .855, .94), lit);
	ink = color;
}

float fleck(vec2 p) {
	vec3 v = fract(p.xyx * vec3(.1031, .11369, .13787));
	v += dot(v, v.yzx + 19.19);
	return fract((v.x + v.y) * v.z);
}

float dab(vec2 p) {
	vec2 b = floor(p), t = smoothstep(vec2(0.0), vec2(1.0), fract(p));
	return mix(mix(fleck(b), fleck(b + vec2(1.0, 0.0)), t.x), mix(fleck(b + vec2(0.0, 1.0)), fleck(b + 1.0), t.x), t.y);
}

void fragment() {
	vec2 uv = at.xy;
	vec2 pigment = texture(stain, uv * .114 + at.z).rg - .467;
	uv.y += .16 * (uv.x * uv.x - .36);
	float drag = .76 * pigment.r + .62 * pigment.g + .35 * (dab(uv * vec2(3.0, 6.0) + at.z) - .5);
	float edge = length(uv) + drag;
	float mask = (1.0 - smoothstep(.49, .793, edge)) * (1.0 - smoothstep(.83, 1.0, max(abs(uv.x), abs(at.y))));
	ALBEDO = ink + .149 * pigment.g;
	ALPHA = mask * at.w * (.352 + .385 * weather.y);
}
