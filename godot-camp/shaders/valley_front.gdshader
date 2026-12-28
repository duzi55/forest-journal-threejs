shader_type spatial;
render_mode unshaded, cull_disabled, fog_disabled, alpha_to_coverage;

uniform sampler2D marks : filter_nearest, repeat_disable;
uniform sampler3D volume : filter_linear, repeat_disable;
uniform sampler2D wisps : filter_linear_mipmap, repeat_disable;
uniform vec3 origin = vec3(0.0);
uniform vec3 inv_size = vec3(1.0);
uniform vec3 sun = vec3(0.0, 1.0, 0.0);
uniform float thickness = 1.0;
uniform vec4 weather = vec4(0.0);
uniform mat4 front_transform = mat4(
	vec4(1123.0, 0.0, 0.0, 0.0),
	vec4(0.0, 1123.0, 0.0, 0.0),
	vec4(0.0, 0.0, 1123.0, 0.0),
	vec4(1696.0, -282.0, -12104.0, 1.0)
);

varying vec3 brush_ink;
varying float brush_opacity;
varying vec2 brush_coord;

float water(float pigment_water, float event_value) {
	return smoothstep(-0.066, 0.096, 1.0 - pigment_water + 0.37 * event_value);
}

float moisture(vec3 p) {
	vec4 sampled = textureLod(volume, (p - origin) * inv_size, 0.0);
	return sampled.r * water(sampled.g, 0.0);
}

float extinction(float path) {
	return path * thickness;
}

float opticalDepth(vec3 p, vec3 ray) {
	float fog = 0.0;
	float span = 0.077;
	float t = 0.036;
	for (int i = 0; i < 10; i++) {
		fog += span * moisture(p + ray * t);
		t += span * 1.16;
		span *= 1.32;
	}
	return extinction(fog);
}

vec3 dye(float row, float lightness) {
	float t = clamp(lightness, 0.0, 1.0) * 11.0;
	vec3 c = vec3(0.2666667, 0.3490196, 0.4509804);
	c = mix(c, vec3(0.3215686, 0.4274510, 0.5607843), clamp(t, 0.0, 1.0));
	c = mix(c, vec3(0.3843137, 0.4901961, 0.6274510), clamp(t - 1.0, 0.0, 1.0));
	c = mix(c, vec3(0.4431373, 0.5568627, 0.7019608), clamp(t - 2.0, 0.0, 1.0));
	c = mix(c, vec3(0.5450980, 0.6549020, 0.7921569), clamp(t - 3.0, 0.0, 1.0));
	c = mix(c, vec3(0.6117647, 0.7137255, 0.8352941), clamp(t - 4.0, 0.0, 1.0));
	c = mix(c, vec3(0.7803922, 0.8470588, 0.9176471), clamp(t - 5.0, 0.0, 1.0));
	c = mix(c, vec3(0.9137255, 0.9215686, 0.9411765), clamp(t - 6.0, 0.0, 1.0));
	c = mix(c, vec3(1.0, 0.9529412, 0.8823529), clamp(t - 7.0, 0.0, 1.0));
	c = mix(c, vec3(1.0, 0.9647059, 0.8941176), clamp(t - 8.0, 0.0, 1.0));
	c = mix(c, vec3(1.0, 0.9803922, 0.9411765), clamp(t - 9.0, 0.0, 1.0));
	c = mix(c, vec3(1.0, 1.0, 0.9843137), clamp(t - 10.0, 0.0, 1.0));
	return c;
}

vec3 srgb_to_linear(vec3 c) {
	return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(vec3(0.04045), c));
}

void vertex() {
	int col = INSTANCE_ID % 128;
	int row = INSTANCE_ID / 128;
	ivec2 at = ivec2(3 * col, row);

	vec4 shape = texelFetch(marks, at + ivec2(2, 0), 0);
	vec4 base = texelFetch(marks, at, 0);
	vec4 axes = texelFetch(marks, at + ivec2(1, 0), 0);

	vec3 anchor = base.xyz;
	vec3 brush_normal = axes.xyz;

	vec4 scatter_texel = texelFetch(marks, ivec2(384 + col / 4, row), 0);
	int scatter_index = col % 4;
	float scatter_at = scatter_index == 0 ? scatter_texel.x : (scatter_index == 1 ? scatter_texel.y : (scatter_index == 2 ? scatter_texel.z : scatter_texel.w));
	vec3 pigment = vec3(base.w, axes.w, scatter_at);

	vec2 corner = VERTEX.xy + 0.5;

	float wet = water(pigment.y, 0.0);
	bool valid = shape.x != 0.0 && wet >= 0.003;

	vec3 out_ink = vec3(0.996, 0.985, 0.951);
	float out_opacity = 0.0;
	vec2 out_coord = vec2(0.0);

	if (valid) {
		float opacity = smoothstep(0.0, 0.095, wet);
		float contraction = smoothstep(0.0, 0.105, wet) * (0.87 + 0.13 * wet);
		float fringe = smoothstep(0.0, 0.14, pigment.z);

		vec3 place = anchor;

		out_opacity = opacity;
		out_coord = (vec2(mod(shape.w, 4.0), floor(shape.w * 0.25)) + corner) * 0.25;

		vec3 beam = normalize(sun);
		vec3 drift = vec3(0.91, 0.0, 0.41) * 23.4 * weather.x;
		vec3 world_anchor = (front_transform * vec4(place, 1.0)).xyz + drift;
		vec3 p = mat3(VIEW_MATRIX) * (world_anchor - CAMERA_POSITION_WORLD);
		vec3 ray = normalize(inverse(mat3(front_transform)) * beam);

		vec3 n = normalize(mat3(front_transform) * brush_normal);

		float fog = opticalDepth(place, ray);
		float facing = dot(n, beam);
		float direct = smoothstep(-0.56, 0.90, facing) * exp(-1.43 * fog);
		float scatter = exp(-0.88 * fog);
		float exposure = 0.097 + 0.195 * scatter + 0.557 * direct + 0.082 * facing;
		float band = clamp(exposure + pigment.x, 0.015, 1.0) * 9.0;
		float lightness = (floor(band) + smoothstep(0.14, 0.86, fract(band))) / 9.0;

		vec3 bank = ((anchor - origin) * inv_size - 0.5) * inv_size;
		vec3 ridge = normalize(mat3(front_transform) * bank);
		float rounded = 0.46 + 0.59 * dot(ridge, beam);

		float milk = 0.095 + 0.15 * scatter + 0.44 * direct + 0.08 * facing + 0.21 * exposure;
		float field_light = mix(milk, mix(0.318, rounded, scatter), 0.166);
		float reflected = 0.112 + 0.278 * scatter + 0.018 * (1.0 + facing) + 0.157 * max(0.0, -n.y);
		lightness = max(reflected, field_light - 0.076 + 0.113 * scatter);

		float volume_depth = textureLod(volume, (anchor - 0.31 * brush_normal - origin) * inv_size, 0.0).r;
		float liquid = smoothstep(0.54, 0.96, volume_depth) * (1.0 - smoothstep(0.56, 0.85, (anchor.y - origin.y) * inv_size.y));
		float silver = exp(-0.65 * fog);
		lightness += 0.088 * silver;
		lightness = clamp(lightness * (1.0 - 0.38 * liquid) + 0.051 * liquid + 0.34 * pigment.x, 0.106, 0.999);
		lightness = mix(0.33 + 0.18 * scatter, lightness, 0.83 + 0.14 * silver);

		vec3 ink = dye(float(row), lightness);
		float diffuse_light = (1.0 - liquid) * (0.088 + 0.115 * silver) * smoothstep(-0.09, 0.81, beam.y);
		ink = mix(ink, vec3(1.0, 0.961, 0.901), diffuse_light);

		vec3 to_world = world_anchor - CAMERA_POSITION_WORLD;
		float range = length(to_world);
		float aerial = smoothstep(3100.0, 17100.0, range);
		vec3 to_world_dir = normalize(to_world);
		float elevation = to_world_dir.y;
		vec3 ambient = mix(vec3(0.79, 0.855, 0.937), vec3(0.635, 0.745, 0.865), smoothstep(0.024, 0.278, elevation));
		aerial *= 0.69;
		ink = mix(ink, ambient, 0.88 * (1.0 - smoothstep(0.025, 0.219, elevation)));
		float angle = dot(to_world_dir, beam);
		float pearl = smoothstep(0.043, 0.283, angle) * smoothstep(0.289, 0.71, lightness);
		pearl *= smoothstep(0.017, 0.617, beam.y);
		ink = mix(ink, vec3(1.06, 1.012, 0.943), 0.746 * pearl);
		float haze = 0.48 * smoothstep(11600.0, 23000.0, range) * (1.0 - smoothstep(0.035, 0.16, elevation));
		ink = mix(ink, ambient, min(0.88, aerial * (0.53 - 0.33 * lightness) + haze));

		float storm = clamp(weather.y, 0.0, 1.0);
		float grey = dot(ink, vec3(0.299, 0.587, 0.114));
		ink = mix(ink, vec3(grey) * vec3(0.88, 0.92, 0.96), storm);
		ink *= mix(1.0, 0.80, storm);
		out_ink = ink;

		vec2 scale = vec2(length(front_transform[0].xyz), length(front_transform[1].xyz));
		vec2 span = shape.xy;

		mat3 normal_matrix = inverse(transpose(mat3(VIEW_MATRIX) * mat3(front_transform)));
		vec3 plane = normalize(normal_matrix * brush_normal);
		vec3 sight = normalize(vec3(-p.xy, max(0.01, -p.z)));
		vec3 bisector = normalize(sight + vec3(0.0, 0.0, 1.0));
		plane = vec3(plane.xy - 2.0 * dot(plane, bisector) * bisector.xy, dot(plane, sight));
		float inner = smoothstep(0.086, 0.64, abs(plane.z));
		float a = shape.z;
		a = a * (0.67 + 0.33 * inner) - 0.53 * plane.x * plane.y - 0.25 * plane.x;

		mat3 back = transpose(normal_matrix);
		vec3 tip_axis = vec3(vec2(cos(a), sin(a)) * scale, 0.0);
		vec3 eye = normalize(back * sight);
		tip_axis -= bisector * 2.0 * dot(tip_axis, bisector);
		vec3 stroke = back * tip_axis;
		vec3 center = (anchor - origin - 0.31 * plane.z * eye) * inv_size;
		vec3 extent = stroke * (0.49 * span.x) * inv_size;
		vec3 tip = center + extent * (2.0 * corner.x - 1.0);
		vec2 mass = textureLod(volume, tip, 0.0).rg;
		float support = smoothstep(0.025, 0.58, mass.r) * smoothstep(0.23, 0.97, water(mass.g, 0.0));
		float full = inner * smoothstep(0.22, 0.89, wet);
		float tip_roll = 1.0 - smoothstep(0.18, 0.9, wet);
		span.x = mix(0.268 + 0.084 * tip_roll, span.x, full * support);
		span.y = mix(0.243 + 0.048 * tip_roll, span.y, full);

		vec2 daub = mat2(vec2(cos(a), sin(a)), vec2(-sin(a), cos(a))) * (VERTEX.xy * span);
		daub -= 0.32 * plane.xy * dot(plane.xy, daub);
		vec3 delta = vec3(daub * scale * mix(1.0, 0.62, fringe) * contraction, 0.0);
		delta -= bisector * 2.0 * dot(delta, bisector);
		p += delta;

		POSITION = PROJECTION_MATRIX * vec4(normalize(p) * clamp(1180.0 + 0.079 * (length(p) - 8500.0), 1165.0, 1760.0), 1.0);
	} else {
		POSITION = vec4(2.0, 2.0, 2.0, 1.0);
	}

	brush_ink = out_ink;
	brush_opacity = out_opacity;
	brush_coord = out_coord;
}

void fragment() {
	vec4 mark = texture(wisps, brush_coord);
	float small = smoothstep(0.049, 0.16, max(length(dFdx(brush_coord)), length(dFdy(brush_coord))));
	float alpha = min(1.0, mark.a * (1.0 + 0.92 * small)) * brush_opacity;
	ALPHA = smoothstep(0.03, 0.73, alpha);
	ALPHA_SCISSOR_THRESHOLD = 0.46;
	float relief = (mark.r - 0.5) * 0.132 * 0.62;
	vec3 color = brush_ink + vec3(relief);
	ALBEDO = OUTPUT_IS_SRGB ? color : srgb_to_linear(color);
}
