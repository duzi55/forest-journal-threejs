extends Node3D

const SUN := Vector3(-.68604,.71945,.10838)
const TILT := .475
var paints: Array[ShaderMaterial] = []
var flames: Array[MeshInstance3D] = []
var clouds: Array[MeshInstance3D] = []
var rain: MultiMeshInstance3D
var year:=2.0
var cycling:=false
var depth:SubViewport
var depth_paint:=ShaderMaterial.new()
const PALETTES=preload("res://art/rows.gd").PALETTES
var elapsed := 0.0
var playing := true
var bar:=preload("res://weather_bar.gd").new()
var sound:=preload("res://weather_audio.gd").new()
var orbiting:=false
var yaw := 0.0
var tilt := TILT
var zoom := 1.0
var shots := PackedStringArray()
@onready var eye: Camera3D = $Eye

func particles(label: String,count: int) -> MultiMeshInstance3D:
	var batch := MultiMesh.new()
	batch.mesh=QuadMesh.new()
	batch.transform_format=MultiMesh.TRANSFORM_3D
	batch.use_custom_data=true
	batch.instance_count=count
	var rng := RandomNumberGenerator.new()
	rng.seed=17571
	var lights=preload("res://art/lanterns.json").data
	for i in count:
		var p := Vector3.ZERO
		if label=="glow":
			if i<lights.size():
				var a=lights[i]
				p=Vector3(a[0],a[1],a[2])
			else:
				var angle := rng.randf()*TAU
				var r := rng.randf_range(2.4,6.23)
				p=Vector3(r*cos(angle),rng.randf_range(.57,2.52),r*.72*sin(angle))
		batch.set_instance_transform(i,Transform3D(Basis.IDENTITY,p))
		batch.set_instance_custom_data(i,Color(rng.randf(),rng.randf(),rng.randf(),rng.randf()))
	batch.custom_aabb=AABB(Vector3(-9,-2,-8),Vector3(18,11,16))
	var node := MultiMeshInstance3D.new()
	node.name=label
	node.multimesh=batch
	var mat:=ShaderMaterial.new()
	mat.shader=preload("res://shaders/rain.gdshader") if label=="rain" else preload("res://shaders/glow.gdshader")
	if label=="rain": mat.set_shader_parameter("exposure_map",preload("res://art/exposure.res"))
	paints.append(mat)
	node.material_override=mat
	node.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(node)
	return node


func setup_streamers():
	# Keep the same topology for every frame. Vertex IDs drive the folds.
	var vertices:=PackedVector3Array()
	vertices.resize(174)
	var indices:=PackedInt32Array()
	for j in 3:
		for i in range(1,25):
			var k:=2*(25*j+i)
			indices.append_array([k-2,k-1,k,k,k-1,k+1])
	for i in range(150,174): indices.append(i)
	var arrays:=[]
	arrays.resize(Mesh.ARRAY_MAX)
	arrays[Mesh.ARRAY_VERTEX]=vertices
	arrays[Mesh.ARRAY_INDEX]=indices
	var mesh:=ArrayMesh.new()
	mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,arrays)
	var strokes:=MeshInstance3D.new()
	strokes.name="Streamers"
	strokes.mesh=mesh
	strokes.custom_aabb=AABB(Vector3(-2,-1.4,-.6),Vector3(4.5,2.,1.5))
	strokes.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	var mat:=ShaderMaterial.new()
	mat.shader=preload("res://shaders/streamers.gdshader")
	strokes.material_override=mat
	clouds[0].add_child(strokes)
	paints.append(mat)

func setup_crown_light():
	# The same batch in a sun-facing orthographic pass, independent of viewer zoom.
	depth=SubViewport.new()
	depth.size=Vector2i(1024,1024)
	depth.own_world_3d=true
	depth.transparent_bg=true
	depth.render_target_update_mode=SubViewport.UPDATE_ONCE
	add_child(depth)
	var camera:=Camera3D.new()
	camera.projection=Camera3D.PROJECTION_ORTHOGONAL
	camera.size=16.
	depth.add_child(camera)
	var canopy:=MeshInstance3D.new()
	canopy.mesh=$Landscape/Crown.mesh
	depth_paint.shader=preload("res://shaders/shade_depth.gdshader")
	canopy.material_override=depth_paint
	depth.add_child(canopy)
	var m:ShaderMaterial=$Landscape/Crown.material_override
	m.set_shader_parameter("crown_map",depth.get_texture())
	m.set_shader_parameter("year_rows",Vector4(PALETTES[0],PALETTES[1],PALETTES[2],PALETTES[3]))

func set_sun(direction:Vector3):
	var axis:=direction.normalized()
	var up:=Vector3.FORWARD if absf(axis.y)>.999 else Vector3.UP
	$Sun.look_at(-axis,up)
	var camera:=depth.get_camera_3d()
	camera.position=axis*22.
	camera.look_at(Vector3.ZERO,up)
	for mat in paints: mat.set_shader_parameter("sun",axis)
	var crown:ShaderMaterial=$Landscape/Crown.material_override
	crown.set_shader_parameter("up_axis",camera.basis.y)
	crown.set_shader_parameter("right_axis",camera.basis.x)
	depth.render_target_update_mode=SubViewport.UPDATE_ONCE

func set_year(value:float):
	cycling=false
	update_year(value)

func cycle_year():
	cycling=not cycling
	bar.show_year(year,cycling)

func update_year(value:float):
	year=fposmod(value,4.)
	if bar.is_inside_tree(): bar.show_year(year,cycling)
	for mat in paints:
		mat.set_shader_parameter("year",year)
	depth_paint.set_shader_parameter("year",year)
	depth.render_target_update_mode=SubViewport.UPDATE_ONCE

func _ready():
	for obj in $Landscape.get_children():
		if obj is MeshInstance3D and obj.material_override is ShaderMaterial:
			paints.append(obj.material_override)
	setup_crown_light()
	var litter:=MeshInstance3D.new()
	litter.name="Litter"
	litter.mesh=preload("res://art/Litter.res")
	litter.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	litter.extra_cull_margin=3.
	var mat_litter:=ShaderMaterial.new()
	mat_litter.shader=preload("res://shaders/litter.gdshader")
	mat_litter.set_shader_parameter("brush",preload("res://art/brush.res"))
	mat_litter.set_shader_parameter("swatches",preload("res://art/swatches.res"))
	mat_litter.set_shader_parameter("exposure_map",preload("res://art/exposure.res"))
	litter.material_override=mat_litter
	add_child(litter)
	paints.append(mat_litter)
	clouds.append($Landscape/Cloud)
	for i in 3:
		var bank:MeshInstance3D=$Landscape/Cloud.duplicate()
		add_child(bank,true)
		clouds.append(bank)
	setup_streamers()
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
	particles("glow",144)
	rain=particles("rain",3750)
	for m in paints:
		m.set_shader_parameter("cover_map",preload("res://art/cover.res"))
	set_sun(SUN)
	update_year(2.)
	get_viewport().size_changed.connect(frame)
	frame()
	for arg in OS.get_cmdline_user_args():
		if arg.begins_with("--shots="): shots=arg.trim_prefix("--shots=").split(",")
	add_child(sound)
	add_child(bar)
	bar.change_time.connect(seek)
	bar.play.connect(toggle)
	bar.sound.connect(toggle_sound)
	bar.move_year.connect(set_year)
	bar.cycle_year.connect(cycle_year)
	bar.show_year(year,cycling)
	if shots.is_empty():
		sample(0.)
	else:
		bar.visible=OS.get_cmdline_user_args().has("--show-bar")
		frame()
		set_process(false)
		capture()

func frame():
	var size := get_viewport().get_visible_rect().size
	eye.size=maxf(12.35,15.65*size.y/size.x)/.956554/zoom
	var target := Vector3(0,1.81 if bar.visible else 2.072,0)
	eye.position=target+22.*Vector3(cos(tilt)*sin(yaw),sin(tilt),cos(tilt)*cos(yaw))
	eye.look_at(target)

# A separate 90-second weather envelope leaves the hearth and brook moving.
func sample(t:float):
	var cover := smoothstep(4.,35.,t)-smoothstep(54.,82.,t)
	var gust := smoothstep(8.,34.,t)-smoothstep(49.,74.,t)
	var mist := smoothstep(16.,41.,t)-smoothstep(56.,88.,t)
	var wet := smoothstep(29.,49.,t)-smoothstep(57.,85.,t)
	var heat := (1.-wet*.34)*(1.+.075*sin(7.*t)+.045*sin(10.92*t))
	bar.refresh(t,playing,sound.audible)
	sound.sync(t,gust,wet,playing)
	for mat in paints:
		mat.set_shader_parameter("moment",t)
		mat.set_shader_parameter("weather",Vector4(t,cover,gust,mist))
		mat.set_shader_parameter("fire",heat)
	rain.visible=t>18. and t<86.
	for i in clouds.size():
		var cloud:=clouds[i]
		cloud.visible=i==0 or cover>.002
		# Different heights, widths and lean merge the banks into one front.
		var drift:=.41*sin(.067*t)
		var shift:=1.-cover
		match i:
			0:
				cloud.scale=Vector3(.89+.49*cover,.89+.48*cover,.89)
				cloud.position=Vector3(.096+drift,5.76-.19*cover,-.78)
			1:
				cloud.scale=Vector3(1.03,1.28,.75)*maxf(.001,cover)
				cloud.rotation.y=PI
				cloud.position=Vector3(.27+drift+shift*1.2,5.81,-1.37)
			2:
				cloud.scale=Vector3(1.08,.60,.7)*maxf(.001,cover)
				cloud.position=Vector3(-1.1+drift-2.*shift,5.16,-1.72)
			3:
				cloud.scale=Vector3(.91,.73,.6)*maxf(.001,cover)
				cloud.rotation.y=.65
				cloud.position=Vector3(1.72+drift+shift,5.06,-1.91)
	for j in flames.size():
		var f:=flames[j]
		var a:=7.*t+11.*j
		var h:=(.238+.085*sin(a)+.07*sin(1.56*a))*heat
		f.position=Vector3(.81+.125*sin(j*5.)+.05*sin(a),.45+h*.59,2.11+.143*cos(j*5.))
		f.rotation.z=.32*sin(a)-.44*gust
		f.scale=Vector3(.09,h,.115)

func _process(delta):
	if cycling:
		var seconds:float=[6.3,7.8,10.8,7.6][int(year)]
		update_year(year+delta/seconds)
	if playing:
		elapsed+=delta
		sample(elapsed)

func seek(value:float):
	playing=false
	elapsed=clampf(value,0.,90.)
	sample(elapsed)

func toggle():
	if elapsed>=90. and not playing:
		elapsed=0.
		playing=true
	else:
		playing=not playing
	sample(elapsed)

func toggle_sound():
	sound.audible=not sound.audible
	sample(elapsed)

func _unhandled_input(event):
	if event is InputEventKey and event.pressed and not event.echo:
		match event.keycode:
			KEY_SPACE: toggle()
			KEY_R: seek(0.); toggle()
			KEY_HOME: yaw=0.; tilt=TILT; zoom=1.; frame()
			KEY_H: bar.visible=not bar.visible; frame()
			KEY_Y: cycle_year()
			KEY_BRACKETLEFT: cycling=false; update_year(year-.05)
			KEY_BRACKETRIGHT: cycling=false; update_year(year+.05)
			KEY_M: toggle_sound()
			KEY_LEFT: seek(minf(90.,elapsed)-5.)
			KEY_RIGHT: seek(elapsed+5.)
			KEY_1: seek(0.)
			KEY_2: seek(43.)
			KEY_3: seek(76.)
			KEY_4: seek(90.)
	if event is InputEventMouseButton:
		if event.button_index==MOUSE_BUTTON_LEFT:
			orbiting=event.pressed
		if event.pressed and event.button_index in [MOUSE_BUTTON_WHEEL_UP,MOUSE_BUTTON_WHEEL_DOWN]:
			zoom=clampf(zoom*(1.11 if event.button_index==MOUSE_BUTTON_WHEEL_UP else 1./1.11),.7,2.7)
			frame()
	if event is InputEventMouseMotion and orbiting:
		orbiting=event.button_mask&MOUSE_BUTTON_MASK_LEFT != 0
		if orbiting:
			yaw-=event.relative.x*.006
			tilt=clampf(tilt+event.relative.y*.005,.12,1.31)
			frame()

func capture():
	for value in shots:
		var pair=value.split("@")
		if pair.size()==2: update_year(float(pair[1]))
		sample(float(pair[0]))
		await RenderingServer.frame_post_draw
		var started:=Time.get_ticks_usec()
		await RenderingServer.frame_post_draw
		print("Frame interval (ms) ",(Time.get_ticks_usec()-started)/1000.)
		var im:=get_viewport().get_texture().get_image()
		print(value, " written ",im.save_png("user://camp-"+value+".png")," ",OS.get_user_data_dir(), " calls ",Performance.get_monitor(Performance.RENDER_TOTAL_DRAW_CALLS_IN_FRAME)," tris ",Performance.get_monitor(Performance.RENDER_TOTAL_PRIMITIVES_IN_FRAME))
	get_tree().quit()
