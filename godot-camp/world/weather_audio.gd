extends Node

# Seeded, seamless filtered noise. Keep the wind and nearby rainfall independent.
var layers: Array[AudioStreamPlayer] = []
var audible := false

func _ready():
	for i in 2:
		var player:=AudioStreamPlayer.new()
		add_child(player)
		layers.append(player)

func make_loop(index:int) -> AudioStreamWAV:
	var source:=AudioStreamWAV.new()
	source.mix_rate=22050
	source.format=AudioStreamWAV.FORMAT_16_BITS
	source.loop_mode=AudioStreamWAV.LOOP_FORWARD
	source.loop_end=source.mix_rate*(4+index)
	var rng:=RandomNumberGenerator.new()
	rng.seed=1348+index
	var b:=PackedByteArray()
	b.resize(source.loop_end*2)
	var low:=0.
	for i in source.loop_end:
		var x:=rng.randf_range(-1.,1.)
		low=lerpf(low,x,.037 if index==0 else .52)
		var v:=clampf(low*2.2,-1.,1.) if index==0 else (x-low)
		var ramp:=smoothstep(0.,230.,float(mini(i,source.loop_end-i)))
		b.encode_s16(i*2,int(v*ramp*29000.))
	source.data=b
	return source

func sync(t:float, gust:float, wet:float, running:bool):
	for i in 2:
		var p:=layers[i]
		if not audible or not running:
			p.stream_paused=true
			continue
		var rain:=smoothstep(24.,39.,t)-smoothstep(53.,66.,t)
		var volume:=gust*.39 if i==0 else rain*.25+.025*wet
		p.volume_db=linear_to_db(maxf(.00001,volume))
		if not p.stream:
			p.stream=make_loop(i)
			p.play()
		p.stream_paused=false
