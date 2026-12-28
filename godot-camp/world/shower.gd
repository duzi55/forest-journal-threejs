extends RefCounted
## Weather envelopes are functions of scene seconds. No accumulated frame state.
## Reference: src/environment/weather.js in the web version.
const DURATION := 90.0
const DRY_END := 115.0

static func band(t: float, a: float, b: float, c: float, d: float) -> float:
	return smoothstep(a, b, t) - smoothstep(c, d, t)

static func sample(t: float) -> Vector4:
	return Vector4(t, band(t, 4, 35, 54, 82), band(t, 8, 34, 49, 74), band(t, 16, 41, 56, 88))

static func phase(t: float) -> String:
	if t <= 0: return "晴间多云"
	if t < 25: return "雨云渐近"
	if t < 37: return "初雨"
	if t < 55: return "阵雨"
	if t < 67: return "雨势渐弱"
	if t < 81: return "云开见日"
	return "雨后放晴"

static func rain_at(t: float, offset: float, cover: float) -> Vector3:
	var local := t - offset
	var rain := band(local, 25, 39, 52, 65)
	var drip := cover * band(local, 33, 49, 60, 79)
	return Vector3(rain, drip, rain * (1.0 - 0.83 * cover) + 0.23 * drip)
