uniform sampler2D mineral_paper : filter_linear_mipmap_anisotropic, repeat_enable;

// Lay long strokes along the shelf, and lean into the fault on the returns.
// Blend paint, never the projection coordinates.
vec2 valley_slate_stone_grain(vec3 stone_point, vec3 grain_axis) {
	vec3 vsg_weight = mix(grain_axis * grain_axis, vec3(1.0 / 3.0), 0.19);
	vec2 vsg_west = texture(mineral_paper, vec2(stone_point.y + 0.33 * stone_point.z, stone_point.z + 0.12 * stone_point.y) + vec2(0.06, 0.51)).rg;
	vec2 vsg_top = texture(mineral_paper, vec2(stone_point.x + 0.21 * stone_point.z, stone_point.z - 0.17 * stone_point.x) + vec2(0.27, 0.12)).rg;
	vec2 vsg_front = texture(mineral_paper, vec2(stone_point.y - 0.28 * stone_point.x, stone_point.x + 0.21 * stone_point.y)).rg;
	return vsg_weight.x * vsg_west + vsg_weight.y * vsg_top + vsg_weight.z * vsg_front - vec2(0.502);
}

float valley_slate_band(float edge, float value) {
	float vsb_width = clamp(0.52 * fwidth(value), 0.012, 0.105);
	return smoothstep(edge - vsb_width, edge + vsb_width, value);
}

// Returns the pre-light mineral colour. ambient_add carries the mineral-scaled
// sky terms and cap accent; light_extra/dry_tint carry post-key wet/dry terms;
// light_ctl = (sky_view, moss, is_wet, drowned). Final display lighting stays
// in the host shader's light().
vec3 valley_slate(vec3 world, vec3 sweep, vec3 axis, vec4 bedding, vec4 ink, vec2 flags, float rain, out vec3 stone_normal, out vec3 ambient_add, out vec3 light_extra, out vec3 dry_tint, out vec4 light_ctl) {
	float vs_pebble = 1.0 - smoothstep(0.31, 1.08, bedding.w);
	vec3 vs_local = world + 0.52 * vs_pebble * bedding.xyz;
	vec2 vs_bed = vec2(0.5) + 0.5 * bedding.xz;
	bool vs_is_wet = flags.y > 0.5;
	float vs_growth = flags.x;

	vec4 vs_material;
	if (vs_is_wet) {
		vs_material = vec4(0.095 * (ink.x - 0.45), step(0.49, ink.w), max(0.0, 2.0 * ink.w - 1.0), ink.y);
	} else {
		vs_material = ink;
	}

	float vs_moss = vs_material.y;
	float vs_slab = vs_is_wet ? 0.0 : abs(vs_material.w);
	float vs_lip = vs_is_wet ? 0.0 : max(0.0, -vs_material.w);
	float vs_h = vs_material.w;
	float vs_foot = vs_is_wet ? 0.0 : 1.0 - smoothstep(0.1, 0.91, bedding.y);

	vec3 vs_grain_axis = normalize(mix(axis, sweep, 0.48));
	vec2 vs_block = valley_slate_stone_grain(0.132 * vs_local, vs_grain_axis);
	vec2 vs_tip = valley_slate_stone_grain(0.26 * vs_local.zxy + vec3(0.12, 0.59, 0.026), vs_grain_axis.zxy);
	float vs_dab = vs_block.r + 0.4 * vs_block.g + 0.21 * vs_tip.r;
	float vs_drag = vs_block.g + 0.46 * vs_tip.r + 0.32 * vs_tip.g;

	// Sample the paint sheet before any material branch.
	vec2 vs_du = dFdx(vs_bed);
	vec2 vs_dv = dFdy(vs_bed);
	float vs_bed_paint = 0.0;
	if (vs_slab > 0.0 && dot(vs_du, vs_du) + dot(vs_dv, vs_dv) > 0.0) {
		vec2 vs_panels = textureGrad(mineral_paper, vs_bed, vs_du, vs_dv).ba;
		vs_bed_paint = mix(vs_panels.x, vs_panels.y, vs_lip) - 0.502;
	}

	// Keep one shadow family on the returns. A broken sweep can carry across
	// a corner without rounding the whole silhouette.
	float vs_stroke = valley_slate_band(0.102, vs_drag + 0.38 * vs_dab);
	float vs_carry = (0.08 + 0.29 * vs_stroke) * (1.0 - vs_moss) * (1.0 - vs_slab);
	vec3 vs_n = normalize(mix(normalize(axis), sweep, vs_carry));
	float vs_up = max(vs_n.y, 0.0);

	float vs_flake = valley_slate_band(0.12, vs_dab) - valley_slate_band(0.146, -vs_dab);
	float vs_dry = valley_slate_band(0.217, vs_drag) - valley_slate_band(0.226, -vs_drag);
	float vs_chip = (0.064 * vs_flake + 0.046 * vs_dry) * (0.74 + 0.26 * vs_up);
	vs_chip = mix(vs_chip, (0.545 - 0.113 * vs_lip) * vs_bed_paint + 0.023 * vs_flake + 0.021 * vs_dry, vs_slab);

	vec3 vs_mineral = vec3(0.419, 0.428, 0.371) + vec3(0.004, 0.001, 0.024);
	vs_mineral += vec3(vs_material.x + vs_chip * (1.0 + 0.19 * vs_pebble));

	// tint.y is signed clearance from the local (sloping) stream. Break the
	// high-water mark into short dabs, leaving the toe cold.
	float vs_wet = 1.0 - smoothstep(0.187, 0.245, vs_h + 0.14 * vs_drag + 0.097 * vs_dab);
	float vs_drowned = 1.0 - smoothstep(-0.115, 0.005, vs_h);
	if (vs_is_wet) {
		vs_mineral += vec3(0.052, 0.047, 0.035) * (1.0 - vs_wet);
		vs_mineral *= mix(vec3(1.0), vec3(0.49, 0.61, 0.726), vs_wet);
		vs_mineral = mix(vs_mineral, vec3(0.099, 0.233, 0.263) + 0.34 * vs_mineral, vs_drowned);
	}

	float vs_clump = valley_slate_band(0.013, vs_tip.r + 0.67 * vs_tip.g + 0.36 * vs_drag);
	float vs_crust = valley_slate_band(0.268, 0.82 * vs_tip.r - 0.41 * vs_block.g + 0.81 * vs_tip.g);
	float vs_crown = valley_slate_band(0.54, vs_material.z + 0.57 * vs_drag);
	float vs_tuft = valley_slate_band(0.021, vs_material.x + 0.09 * vs_tip.g);
	if (vs_moss > 0.5) {
		vs_mineral = mix(vec3(0.21, 0.32, 0.26), vec3(0.38, 0.48, 0.28), 0.58 * vs_crown + 0.42 * vs_clump);
		vs_mineral += vec3(0.061, 0.021, -0.061) + vec3(0.052 * vs_dry + 0.062 * (vs_tuft - 0.5));
	}
	vs_mineral += vec3(0.035, 0.044, -0.062) * vs_crust * smoothstep(0.35, 0.82, vs_growth) * (1.0 - vs_moss);

	// Only sheltered ledges with deep retained soil support a sod edge.
	float vs_shelf = valley_slate_band(0.948, vs_growth + 0.29 * vs_dab + 0.16 * vs_drag);
	float vs_scuff = valley_slate_band(0.092, vs_drag + vs_tip.r * 0.35);
	float vs_sheen = (0.036 + 0.107 * vs_scuff) * smoothstep(0.13, 0.61, vs_up + 0.115 * vs_flake);
	float vs_rim = 1.0 - smoothstep(0.012, 0.047, abs(vs_h - 0.162 + 0.105 * vs_drag));
	if (vs_is_wet) {
		float vs_sod = vs_shelf * smoothstep(0.48, 0.84, vs_up) * smoothstep(1.16, 1.39, vs_h) * (1.0 - vs_moss);
		vs_mineral = mix(vs_mineral, vec3(0.342, 0.349, 0.197) + vec3(0.078 * vs_flake + 0.054 * vs_dry), 0.84 * vs_sod);
	}

	vs_mineral *= mix(vec3(1.0), vec3(0.96, 0.99, 1.04), clamp(rain, 0.0, 1.0));

	// Ambient sky diffuse. The host light() applies the shade factor, direct
	// sun key, display wash and distance fog (slate.js 320-378).
	float vs_turn = vs_up + (0.068 * vs_flake + 0.038 * vs_dry) * (1.0 - vs_slab);
	float vs_shoulder = smoothstep(0.225, 0.36, vs_turn);
	float vs_cap = smoothstep(0.64, 0.774, vs_turn);
	float vs_sky_view = 0.482 + 0.204 * vs_shoulder + 0.314 * vs_cap;
	vec3 vs_sky_add = vec3(0.02, 0.045, 0.066) * vs_cap
		+ vec3(0.043, 0.061, 0.089) * (1.0 - vs_cap);
	vs_sky_add += vec3(0.076, 0.096, -0.043) * vs_moss;
	vs_sky_add += vec3(0.026, 0.043, 0.054) * vs_lip * max(0.0, vs_bed_paint) * 2.0;
	ambient_add = vs_mineral * vs_sky_add
		+ vec3(0.01, 0.018, 0.024) * vs_cap * (1.0 - vs_moss);

	// Post-light wet glow / dry meadow bounce and slab pocket tint.
	dry_tint = vec3(1.0);
	if (vs_is_wet) {
		light_extra = vs_wet * vec3(0.32, 0.72, 1.0) * (vs_sheen + 0.069 * vs_rim * vs_scuff);
	} else {
		light_extra = vec3(0.113, 0.111, 0.046) * (0.25 + 0.75 * vs_foot) * (1.0 - 0.84 * vs_cap);
		if (vs_slab > 0.5 && vs_lip < 0.5) {
			vec2 vs_p = (vs_bed * 2.0 - 1.0 - vec2(0.252, 0.192)) * vec2(6.4, 6.1);
			float vs_pocket = 1.0 - smoothstep(0.27, 1.14, length(vs_p) + 0.53 * vs_drag);
			dry_tint *= 1.0 - 0.149 * vs_pocket;
			float vs_lichen = valley_slate_band(0.168, vs_dab + 0.24 * vs_drag) * vs_pocket;
			dry_tint = mix(dry_tint, dry_tint * vec3(0.85, 1.05, 0.52), 0.68 * vs_lichen);
		}
	}

	stone_normal = vs_n;
	light_ctl = vec4(vs_sky_view, vs_moss, vs_is_wet ? 1.0 : 0.0, vs_drowned);
	return vs_mineral;
}
