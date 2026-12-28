// Stump valley cloud fields. World directions drive the distant front;
// the low bank at y=96 also supplies the sun shadow used by valley.gdshader.

float vc_grain(vec2 p) {
	vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973));
	q += dot(q, q.yzx + 33.33);
	return fract((q.x + q.y) * q.z);
}
float vc_wash(vec2 p) {
	vec2 i = floor(p), u = fract(p);
	u = u * u * (3.0 - 2.0 * u);
	return mix(mix(vc_grain(i), vc_grain(i + vec2(1.0, 0.0)), u.x),
		mix(vc_grain(i + vec2(0.0, 1.0)), vc_grain(i + vec2(1.0, 1.0)), u.x), u.y);
}

// Multi-frequency wash: slow shapes carry the broad masses, the rotated
// octaves break up their edges and add dry-brush grain.
float vc_fbm(vec2 p) {
	float s = .52 * (vc_wash(p) - .5);
	s += .27 * (vc_wash(p.yx * 2.03 + vec2(7.3, 2.1)) - .5);
	s += .14 * (vc_wash(p * 4.11 + vec2(1.7, 9.2)) - .5);
	s += .07 * (vc_wash(p.yx * 8.17 + vec2(5.4, 3.8)) - .5);
	return s;
}

// ---------------------------------------------------------------- high front
// Soft elliptical lobes in world azimuth/elevation (radians). The front is
// shaped from the original reference: clear left sky, low sunlit turrets
// near 30-48% of the opening view, then the tall bank filling the right.
float vc_lobe(vec2 p, vec2 c, vec2 r, float turn) {
	vec2 d = p - c;
	float s = sin(turn), k = cos(turn);
	d = vec2(k * d.x + s * d.y, -s * d.x + k * d.y);
	return 1.0 - smoothstep(.62, 1.0, length(d / r));
}

// Broken, directional gouache marks carried with the cloud field.
float vc_high_strokes(vec2 p) {
	// Long diagonal shear, cut into dry-brush teeth by the finer layers.
	float u = p.x * .80 + p.y * .60;
	float v = -p.x * .60 + p.y * .80;
	float h = vc_wash(vec2(u * 25.0 + v * 4.0 + 2.1, v * 122.0 - u * 7.0 + 4.7)) - .5;
	float f = vc_wash(vec2(u * 49.0 + v * 13.0 + 9.7, v * 238.0 + u * 16.0 + 3.4)) - .5;
	float d = vc_wash(vec2(u * 83.0 - v * 21.0 + 7.3, v * 317.0 - u * 39.0 + 8.2)) - .5;
	return .50 * h + .32 * f + .18 * d;
}

// Wind carries the field east at the far-front speed, about 2 m/s per km.
vec2 high_cloud_uv(vec3 ray, float t) {
	vec3 d = normalize(ray);
	float az = atan(d.x, -d.z);
	float el = asin(clamp(d.y, -1.0, 1.0));
	return vec2(az - t * .00175, el - t * .00010);
}

float high_cloud_mass(vec2 p) {
	// Domain-warp every ellipse with several octaves so lobes stay round but
	// their outlines wander and overlap like torn cumulus, not clean stickers.
	vec2 wp = p + vec2(
		vc_fbm(p * 2.45 + vec2(1.7, 8.2)),
		vc_fbm(p.yx * 2.85 + vec2(6.3, 2.4))) * .19;
	float c = 0.0;
	if (p.x > -.38 && p.x < 1.42 && p.y > -.14 && p.y < 1.20) {
		// Lower shelf and bases.
		c = c + vc_lobe(wp, vec2(-.045, .105), vec2(.230, .125), .00) * (1.0 - c);
		c = c + vc_lobe(wp, vec2(.255, .145), vec2(.500, .175), -.02) * (1.0 - c);
		c = c + vc_lobe(wp, vec2(.560, .045), vec2(.600, .140), -.04) * (1.0 - c);
		c = c + vc_lobe(wp, vec2(.420, .230), vec2(.420, .300), -.08) * (1.0 - c);
		// Towering right-hand mass, climbing beyond the top of the view.
		c = c + vc_lobe(wp, vec2(.225, .360), vec2(.250, .400), .02) * (1.0 - c);
		c = c + vc_lobe(wp, vec2(.460, .380), vec2(.380, .450), -.05) * (1.0 - c);
		c = c + vc_lobe(wp, vec2(.780, .320), vec2(.420, .500), .08) * (1.0 - c);
		// Separate sunlit turrets along the left shoulder.
		c = c + vc_lobe(wp, vec2(-.228, .183), vec2(.060, .063), .00) * (1.0 - c);
		c = c + vc_lobe(wp, vec2(-.165, .197), vec2(.054, .060), .00) * (1.0 - c);
		c = c + vc_lobe(wp, vec2(-.105, .192), vec2(.057, .064), .00) * (1.0 - c);
		c = c + vc_lobe(wp, vec2(-.048, .198), vec2(.052, .062), .00) * (1.0 - c);
	}
	// Other fronts sit low around the world horizon, outside the first view.
	c = c + vc_lobe(wp, vec2(-1.42, .035), vec2(.30, .075), .02) * (1.0 - c);
	c = c + vc_lobe(wp, vec2(-2.65, .040), vec2(.34, .085), -.03) * (1.0 - c);
	c = c + vc_lobe(wp, vec2(2.40, .045), vec2(.32, .080), .04) * (1.0 - c);
	c = c + vc_lobe(wp, vec2(2.95, .025), vec2(.22, .060), .00) * (1.0 - c);

	// Break the silhouette with independent mid/high octaves before sculpting
	// the interior. The union stays soft instead of stacking to a flat clip.
	float body = vc_fbm(p * 4.35 + vec2(2.6, 7.4));
	float fine = vc_fbm(p.yx * 10.7 + vec2(8.1, 1.9));
	float tooth = vc_fbm(p * 7.8 + vec2(4.4, 2.2));
	float brush = vc_high_strokes(p);
	c = smoothstep(.03, .97, c * (1.0 + .34 * brush + .30 * tooth));
	float sculpt = .85 + .13 * body + .12 * brush + .05 * fine;
	// Wash the foot of the bank into the horizon haze.
	return c * sculpt * smoothstep(-.085, .020, p.y + .012 * brush);
}

// Changing local normals from the sculpted mass, lit from the sun direction.
// No edge-only rim term: lobes turn light and shade across their whole bellies.
float high_cloud_light(vec2 p, float mass) {
	vec3 sd = normalize(sun);
	float saz = atan(sd.x, -sd.z);
	float sel = asin(clamp(sd.y, -1.0, 1.0));
	vec2 to_sun = normalize(vec2(saz - p.x, sel - p.y) + vec2(0.0001, 0.0));

	float e = .022;
	vec2 slope = vec2(
		high_cloud_mass(p + vec2(e, 0.0)) - high_cloud_mass(p - vec2(e, 0.0)),
		high_cloud_mass(p + vec2(0.0, e)) - high_cloud_mass(p - vec2(0.0, e))) * 9.0;
	vec3 n = normalize(vec3(-slope, 1.0));
	vec3 l = normalize(vec3(to_sun * .62, .78));
	float diff = clamp(dot(n, l), 0.0, 1.0);

	float layer = smoothstep(.000, .400, p.y);
	float sunward = 1.0 - smoothstep(-.32, .54, p.x);
	float belly = smoothstep(.10, .95, p.x) * (1.0 - smoothstep(.04, .52, p.y));
	float brush = vc_high_strokes(p);
	float lit = .055 + .56 * diff + .065 * layer + .34 * sunward
		+ .22 * brush - .085 * belly + .08 * (mass - .85);
	return clamp(lit, 0.0, 1.0);
}

vec3 vc_palette(float lit) {
	vec3 shade = vec3(.320, .420, .580); // deep blue grey bellies
	vec3 mid = vec3(.560, .660, .780);   // upper-right target average
	vec3 light = vec3(.800, .860, .920); // pale blue light
	vec3 cream = vec3(1.000, .950, .830); // sunstruck cream
	vec3 c = mix(shade, mid, smoothstep(.05, .62, lit));
	c = mix(c, light, smoothstep(.50, .88, lit));
	c = mix(c, cream, smoothstep(.81, .99, lit));
	return c;
}

// ------------------------------------------------------------------ low bank
// Overhead stratocumulus at y=96. cloud_uv projects the world ray onto that
// layer, so both the dome and the valley's sun light read the same field.
const float VC_BANK_Y = 96.0;
const vec2 VC_BANK_CENTER = vec2(-83.5, -28.25);

vec2 cloud_uv(vec3 origin, vec3 ray, float t) {
	vec3 dir = normalize(ray);
	if (dir.y <= .001) return vec2(9999.0);
	float travel = (VC_BANK_Y - origin.y) / dir.y;
	if (travel <= 0.0) return vec2(9999.0);
	vec2 drift = vec2(8.29 * sin(.024 * t), 4.21 * sin(.028 * t));
	vec2 hit = origin.xz + dir.xz * travel;
	return hit - (VC_BANK_CENTER + drift);
}

float vc_low_lobe(float m, vec2 p, vec2 c, vec2 rad, float ly, float ry,
		vec2 lift, vec2 liftSq, float edge) {
	// Project the ellipsoid along the actual sun ray onto y=96.
	vec2 rr = sqrt(rad * rad + liftSq * (ry * ry));
	vec2 d = (p - (c + lift * ly)) / rr;
	float q = length(d) + edge;
	return m + (1.0 - smoothstep(.58, 1.0, q));
}

// Keep the foreground window clear even where a long sun projection would
// otherwise drag a lobe across it.
float vc_low_opening(vec2 p) {
	vec2 a = vec2(-1.0, -14.0);
	vec2 ab = vec2(10.0, -16.0);
	float h = clamp(dot(p - a, ab) / dot(ab, ab), 0.0, 1.0);
	float d = length(p - (a + ab * h));
	return 1.0 - smoothstep(5.0, 9.5, d);
}

float cloud_mass(vec2 p) {
	if (p.x < -130.0 || p.x > 140.0 || p.y < -140.0 || p.y > 130.0) return 0.0;
	float sy = max(sun.y, .05);
	vec2 lift = -sun.xz / sy;
	vec2 liftSq = lift * lift;
	float edge = (vc_wash(p * .083 + vec2(3.1, 7.7)) - .5) * .16;
	float m = 0.0;
	m = vc_low_lobe(m, p, vec2(-65.5, 23.3), vec2(41.0, 47.0), 7.0, 9.0, lift, liftSq, edge);
	m = vc_low_lobe(m, p, vec2(-67.0, -28.0), vec2(31.0, 21.0), 9.0, 10.0, lift, liftSq, edge);
	m = vc_low_lobe(m, p, vec2(-51.3, -39.0), vec2(17.0, 13.0), 11.0, 6.6, lift, liftSq, edge);
	m = vc_low_lobe(m, p, vec2(-46.0, -28.0), vec2(12.0, 14.0), -3.1, 6.1, lift, liftSq, edge);
	m = vc_low_lobe(m, p, vec2(-66.0, -61.0), vec2(22.0, 15.0), 5.23, 5.3, lift, liftSq, edge);
	m = vc_low_lobe(m, p, vec2(-51.0, -54.0), vec2(14.0, 9.0), 11.7, 8.3, lift, liftSq, edge);
	m = vc_low_lobe(m, p, vec2(-30.0, 10.3), vec2(25.0, 15.5), .7, 5.2, lift, liftSq, edge);
	m = vc_low_lobe(m, p, vec2(-23.3, 1.7), vec2(16.0, 6.31), -2.3, 2.76, lift, liftSq, edge);
	m = vc_low_lobe(m, p, vec2(-14.1, 11.64), vec2(11.4, 5.31), 5.2, 3.52, lift, liftSq, edge);
	m = vc_low_lobe(m, p, vec2(-31.1, 43.6), vec2(28.0, 23.0), 3.3, 8.6, lift, liftSq, edge);
	m = vc_low_lobe(m, p, vec2(-37.0, 62.0), vec2(35.0, 23.0), 4.2, 7.4, lift, liftSq, edge);
	m = vc_low_lobe(m, p, vec2(-8.0, 53.0), vec2(22.0, 15.0), 11.5, 7.9, lift, liftSq, edge);
	m = vc_low_lobe(m, p, vec2(76.0, -28.0), vec2(31.0, 36.0), 10.0, 12.0, lift, liftSq, edge);
	m = vc_low_lobe(m, p, vec2(69.0, -53.0), vec2(21.0, 23.0), 8.0, 9.5, lift, liftSq, edge);
	m = vc_low_lobe(m, p, vec2(48.0, -17.0), vec2(18.0, 18.0), 7.1, 8.1, lift, liftSq, edge);
	m = vc_low_lobe(m, p, vec2(46.0, -21.0), vec2(11.0, 13.0), -3.7, 4.14, lift, liftSq, edge);
	m = vc_low_lobe(m, p, vec2(53.0, 5.2), vec2(23.0, 22.0), 3.8, 6.46, lift, liftSq, edge);
	m = vc_low_lobe(m, p, vec2(36.1, 2.3), vec2(17.9, 6.7), -4.6, 4.6, lift, liftSq, edge);
	m = vc_low_lobe(m, p, vec2(28.3, 8.91), vec2(19.0, 6.1), 6.2, 4.46, lift, liftSq, edge);
	m = vc_low_lobe(m, p, vec2(43.8, 22.0), vec2(17.0, 12.7), -1.2, 6.1, lift, liftSq, edge);
	m = vc_low_lobe(m, p, vec2(32.0, 39.6), vec2(27.0, 19.0), -3.6, 10.3, lift, liftSq, edge);
	m = vc_low_lobe(m, p, vec2(22.0, 69.0), vec2(31.0, 24.0), 2.1, 10.0, lift, liftSq, edge);
	m = vc_low_lobe(m, p, vec2(-8.1, 11.62), vec2(12.7, 4.42), 7.3, 3.65, lift, liftSq, edge);
	m = vc_low_lobe(m, p, vec2(-10.4, 16.8), vec2(15.3, 7.1), -3.3, 4.75, lift, liftSq, edge);
	m = vc_low_lobe(m, p, vec2(7.9, 20.68), vec2(14.3, 5.32), 3.17, 4.81, lift, liftSq, edge);
	m = vc_low_lobe(m, p, vec2(14.1, 26.4), vec2(10.0, 8.7), 3.5, 6.1, lift, liftSq, edge);
	m = vc_low_lobe(m, p, vec2(-18.0, -41.0), vec2(7.7, 8.0), -5.1, 4.3, lift, liftSq, edge);
	m = vc_low_lobe(m, p, vec2(-14.1, -48.0), vec2(5.4, 5.0), -4.7, 2.66, lift, liftSq, edge);
	m = vc_low_lobe(m, p, vec2(7.6, 16.84), vec2(11.7, 1.63), 1.4, 1.49, lift, liftSq, edge);
	m = vc_low_lobe(m, p, vec2(21.1, -20.0), vec2(16.2, 3.43), 3.5, 1.52, lift, liftSq, edge);
	m = vc_low_lobe(m, p, vec2(-20.4, -23.9), vec2(16.7, 4.13), 3.1, 1.48, lift, liftSq, edge);
	m = vc_low_lobe(m, p, vec2(27.2, -11.4), vec2(13.2, 6.8), .8, 3.4, lift, liftSq, edge);
	m = vc_low_lobe(m, p, vec2(16.8, -1.04), vec2(9.8, 3.13), -1.3, 1.8, lift, liftSq, edge);
	// Strong foreground patch at (-8, 27); the .98 ceiling matches the shade
	// density without flattening the surrounding lobes.
	float foreground = vc_low_lobe(0.0, p, vec2(-8.0, 27.0), vec2(14.5, 11.0),
		0.0, 0.0, lift, liftSq, edge) * .98;
	m = max(m, foreground);
	float core = 1.0 - smoothstep(0.0, 4.0, length(p - vec2(-8.0, 27.0)));
	m = mix(m, .98, core);
	m *= 1.0 - vc_low_opening(p);
	return clamp(m, 0.0, 1.0);
}

float low_cloud_light(vec2 p, float mass) {
	vec2 dir = normalize(sun.xz + vec2(0.00001, 0.0));
	float toward = cloud_mass(p + dir * 3.0);
	float away = cloud_mass(p - dir * 3.0);
	float rim = clamp((mass - toward) * 2.6, 0.0, 1.0);
	float belly = clamp((mass - away) * 2.2, 0.0, 1.0);
	float brush = vc_wash(p * .055 + vec2(4.3, 1.7)) - .5;
	return clamp(.44 + .13 * brush + 1.35 * rim - .90 * belly, 0.0, 1.0);
}
