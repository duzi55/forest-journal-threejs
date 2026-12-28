extends SceneTree
## Run through tools/check.mjs. Reference values come from the current web source.
const Shower=preload("res://world/shower.gd")
const Season=preload("res://world/season.gd")

func _init():
	var reference = JSON.parse_string(FileAccess.get_file_as_string("res://.godot/reference.json"))
	for row in reference.weather:
		var native:=Shower.sample(row.t)
		assert(Shower.phase(row.t)==row.phase)
		assert(absf(native.y-row.cloud)<.00001)
		assert(absf(native.z-row.gust)<.00001)
		assert(absf(native.w-row.mist)<.00001)
		for point in row.points:
			var result:=Shower.rain_at(row.t,point.delay,point.cover)
			assert(absf(result.x-point.rain)<.00001)
			assert(absf(result.y-point.drip)<.00001)
			assert(absf(result.z-point.through)<.00001)
	for row in reference.year:
		assert(Season.phase(row.position)==row.phase)
	for row in reference.steps:
		assert(absf(Season.advance(row.position,.175)-row.next)<.00001)
	print("PASS: ",reference.weather.size()," weather times, ",reference.year.size()," year positions, ",reference.steps.size()," playback samples match Three.js")
	quit()
