extends "res://world/world_view.gd"

var flames: Array[MeshInstance3D] = []

func hearth(t: float, wet: float) -> float:
	return (1.-wet*.34)*(1.+.075*sin(7.*t)+.045*sin(10.92*t))

func place_glow(i: int, rng: RandomNumberGenerator) -> Vector3:
	var lights=preload("res://art/lanterns.json").data
	if i<lights.size():
		var a=lights[i]
		return Vector3(a[0],a[1],a[2])
	var angle:=rng.randf()*TAU
	var radius:=rng.randf_range(2.4,6.23)
	return Vector3(radius*cos(angle),rng.randf_range(.57,2.52),radius*.72*sin(angle))

func setup_local_effects():
	for j in 10:
		var mat := StandardMaterial3D.new()
		mat.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
		mat.albedo_color=Color(["ff6816","ffb315","ffeb69","ffac09"][j%4])
		var flame:=MeshInstance3D.new()
		flame.name="Flame"
		flame.mesh=preload("res://art/Flame.res")
		flame.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		flame.material_override=mat
		add_child(flame,true)
		flames.append(flame)
	particles("glow",144,preload("res://shaders/glow.gdshader"),place_glow)

func update_local_effects(t: float, heat: float, gust: float):
	for j in flames.size():
		var f:=flames[j]
		var a:=7.*t+11.*j
		var h:=(.238+.085*sin(a)+.07*sin(1.56*a))*heat
		f.position=Vector3(.81+.125*sin(j*5.)+.05*sin(a),.45+h*.59,2.11+.143*cos(j*5.))
		f.rotation.z=.32*sin(a)-.44*gust
		f.scale=Vector3(.09,h,.115)
