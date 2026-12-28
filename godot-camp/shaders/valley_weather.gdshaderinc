// Stump valley: shared field, shower clock, wet film and palette helpers.
// Display colours are authored for Godot 4 Compatibility sRGB output.
uniform sampler2D field : filter_nearest, repeat_disable;
uniform vec4 weather = vec4(0.0, 0.0, 0.0, 0.0); // seconds, cloud, gust, mist
uniform float moment = 0.0;
uniform float year = 2.0;
uniform vec3 sun = vec3(0.0, 1.0, 0.0); // toward the light

const vec2 FIELD_ORIGIN = vec2(-48.0, -96.0); // world-space west/north origin
const float FIELD_EXTENT = 112.0;

// The same envelopes as world/shower.gd.
float valley_band(float t, float a, float b, float c, float d) {
	return smoothstep(a, b, t) - smoothstep(c, d, t);
}
vec4 valley_weather(float t) {
	return vec4(t, valley_band(t, 4.0, 35.0, 54.0, 82.0), valley_band(t, 8.0, 34.0, 49.0, 74.0),
		valley_band(t, 16.0, 41.0, 56.0, 88.0));
}
float valley_rain_rate(float t) {
	return valley_band(t, 25.0, 39.0, 52.0, 65.0);
}
float valley_drip_rate(float t) {
	return valley_band(t, 33.0, 49.0, 60.0, 79.0);
}
float valley_age(vec3 p) {
	return weather.x - clamp(dot(p.xz, vec2(0.135, 0.098)), -8.0, 8.0);
}
// rain_at(t, offset, cover) from shower.gd: x rain, y drip, z through.
vec3 valley_shower(float t, float cover) {
	float rain = valley_rain_rate(t);
	float drip = clamp(cover, 0.0, 1.0) * valley_drip_rate(t);
	return vec3(rain, drip, rain * (1.0 - 0.83 * cover) + 0.23 * drip);
}
float valley_winter() {
	return smoothstep(2.08, 2.97, year) * (1.0 - smoothstep(3.13, 3.98, year));
}

vec2 valley_uv(vec2 xz) {
	return (xz - FIELD_ORIGIN) / FIELD_EXTENT;
}
bool valley_inside(vec2 xz) {
	vec2 uv = valley_uv(xz);
	return uv.x >= 0.0 && uv.x <= 1.0 && uv.y >= 0.0 && uv.y <= 1.0;
}
// R solid/water surface y, G canopy top y, B cover. Outside is open, no shelter.
vec3 valley_field(vec3 p) {
	if (!valley_inside(p.xz)) return vec3(0.0);
	return textureLod(field, valley_uv(p.xz), 0.0).rgb;
}
float valley_cover(vec3 p) {
	vec3 f = valley_field(p);
	return clamp(f.b * step(p.y, f.g), 0.0, 1.0);
}
// filmAt() exposed term: crown cover fades over the 0.7 m below its top.
float valley_exposed(vec3 p) {
	if (!valley_inside(p.xz)) return 1.0;
	vec3 f = valley_field(p);
	return 1.0 - clamp(f.b, 0.0, 1.0) * smoothstep(p.y, p.y + 0.7, f.g);
}
// filmAt() from src/environment/precipitation.js. sun.y proxies its sun
// argument so the existing valley_film(vec3 p) signature remains unchanged.
float valley_film(vec3 p) {
	if (weather.x < 17.0) return 0.0;
	float roof = 1.0;
	float exposed = 1.0;
	if (valley_inside(p.xz)) {
		vec3 f = valley_field(p);
		roof = 1.0 - smoothstep(p.y + 0.25, p.y + 0.75, f.r);
		exposed = 1.0 - clamp(f.b, 0.0, 1.0) * smoothstep(p.y, p.y + 0.7, f.g);
	}
	float t = valley_age(p);
	float sunY = clamp(sun.y, 0.0, 1.0);
	float dry = smoothstep(64.0, 107.0 - 21.0 * sunY * exposed, t);
	return roof * (0.38 + 0.62 * exposed) * smoothstep(26.0, 45.0, t) * (1.0 - dry);
}
vec3 valley_mist_color() {
	return vec3(0.55, 0.68, 0.80);
}

// src/scenes/stump-valley/shower.js: sunControl.x and sunAmbient offsets.
const vec3 VALLEY_AMBIENT = vec3(0.511, 0.524, 0.561);
const vec3 VALLEY_AMBIENT_OFFSET = vec3(-0.093, -0.018, 0.046);
float valley_sun_control() {
	return 1.0 - 0.82 * weather.y;
}
vec3 valley_ambient_offset() {
	return VALLEY_AMBIENT_OFFSET * weather.y;
}
vec3 valley_ambient() {
	return VALLEY_AMBIENT + valley_ambient_offset();
}
vec3 valley_ambient_scale() {
	return valley_ambient() / VALLEY_AMBIENT;
}
// src/environment/precipitation.js rainAir(), with mist = weather.w.
float valley_rain_veil(vec3 p, vec3 camera_pos) {
	float d = distance(p, camera_pos);
	return weather.w * (1.0 - exp(-0.0088 * d)) * 0.71;
}
vec3 valley_rain_color(float day) {
	return mix(vec3(0.086, 0.137, 0.21), vec3(0.508, 0.632, 0.70), day);
}
vec3 valley_rain_air(vec3 c, vec3 p, vec3 camera_pos, float day) {
	float d = distance(p, camera_pos);
	float veil = weather.w * (1.0 - exp(-0.0088 * d));
	return mix(c, valley_rain_color(day), veil * 0.71);
}
