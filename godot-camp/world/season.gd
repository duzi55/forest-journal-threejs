extends RefCounted
## Spring to summer, summer to autumn, autumn to winter, winter to spring.
## Keep the fractional remainder across boundaries, including a long frame.
const DURATIONS := [6.3, 7.8, 10.8, 7.6]
const PERIOD := 32.5

static func advance(position: float, delta: float) -> float:
	var elapsed := 0.0
	for i in int(position):
		elapsed += DURATIONS[i]
	elapsed = fposmod(elapsed + fmod(position, 1.0) * DURATIONS[int(position)] + delta, PERIOD)
	for i in DURATIONS.size():
		if elapsed < DURATIONS[i]:
			return i + elapsed / DURATIONS[i]
		elapsed -= DURATIONS[i]
	return 0.0

static func phase(position: float) -> String:
	var stage:=floori(position)
	var fraction:=position-stage
	if stage==2 and fraction>.1 and fraction<.94: return "落叶"
	if stage==3 and fraction>.09 and fraction<.91: return "萌芽"
	return ["春","夏","秋","冬"][(stage + int(fraction>=.55)) % 4]
