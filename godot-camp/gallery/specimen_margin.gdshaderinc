uniform vec4 specimen_rect = vec4(0.0);

float specimen_margin_hash(vec2 p) {
	vec3 q = fract(p.xyx * vec3(0.1031, 0.1030, 0.0973));
	q += dot(q, q.yzx + 33.33);
	return fract((q.x + q.y) * q.z);
}

float specimen_margin_noise(vec2 p) {
	vec2 i = floor(p);
	vec2 f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	return mix(
		mix(specimen_margin_hash(i), specimen_margin_hash(i + vec2(1.0, 0.0)), f.x),
		mix(specimen_margin_hash(i + vec2(0.0, 1.0)), specimen_margin_hash(i + vec2(1.0, 1.0)), f.x),
		f.y
	);
}

float specimen_margin_amount(vec2 world_xz) {
	if (specimen_rect.z <= 0.0 || specimen_rect.w <= 0.0) {
		return 1.0;
	}
	vec2 p = (world_xz - specimen_rect.xy) / specimen_rect.zw;
	float r = length(p);
	float broad = specimen_margin_noise(p * 1.73 + vec2(3.1, 1.7));
	float fine = specimen_margin_noise(p * vec2(4.9, 4.3) + vec2(-2.3, 5.1));
	vec2 q = vec2(0.82 * p.x - 0.57 * p.y, 0.57 * p.x + 0.82 * p.y);
	float stroke = specimen_margin_noise(q * vec2(10.5, 2.4) + vec2(1.9, -3.7));
	float ragged = r + (broad - 0.5) * 0.22 + (fine - 0.5) * 0.10
		+ (stroke - 0.5) * 0.09 * smoothstep(0.42, 0.86, r);
	float aa = clamp(fwidth(ragged) * 0.9, 0.004, 0.055);
	return 1.0 - smoothstep(0.76 - aa, 1.02 + aa, max(ragged, 0.0));
}
