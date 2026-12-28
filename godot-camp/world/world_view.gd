extends Node3D

const SUN := Vector3(-.68604,.71945,.10838)
const TILT := .475
var paints: Array[ShaderMaterial] = []
const Shower = preload("res://world/shower.gd")
const Season = preload("res://world/season.gd")
const Catalog = preload("res://art/catalog.json")
@export var scene_id: String = "camp"
@export var home_pitch: float = TILT
@export var home_y: float = 2.072
@export var min_height: float = 12.35
@export var min_width: float = 15.65
@export var fit: float = .956554
@export var cloud_origin := Vector3(.096,5.76,-.78)
@export var exposure_map: Texture2D
@export var cover_map: Texture2D
@export var litter_mesh: ArrayMesh
var sky:=preload("res://world/clouds.gd").new()
var rain: MultiMeshInstance3D
var rain_field: RefCounted
var year:=2.0
var cycling:=false
const CanopyLight = preload("res://world/canopy_light.gd")
var depth:CanopyLight
var elapsed := 0.0
var playing := true
var bar:=preload("res://ui/weather_bar.gd").new()
var sound:=preload("res://world/weather_audio.gd").new()
var orbiting:=false
var guiding_sun:=false
var yaw := 0.0
var tilt := TILT
var zoom := 1.0
var shots := PackedStringArray()
@onready var eye: Camera3D = $Eye

func particles(label: String,count: int, shader: Shader, place:=Callable()) -> MultiMeshInstance3D:
	var batch := MultiMesh.new()
	batch.mesh=QuadMesh.new()
	batch.transform_format=MultiMesh.TRANSFORM_3D
	batch.use_custom_data=true
	batch.instance_count=count
	var rng := RandomNumberGenerator.new()
	rng.seed=17571
	for i in count:
		var p := Vector3.ZERO
		if place.is_valid(): p=place.call(i,rng)
		batch.set_instance_transform(i,Transform3D(Basis.IDENTITY,p))
		batch.set_instance_custom_data(i,Color(rng.randf(),rng.randf(),rng.randf(),rng.randf()))
	batch.custom_aabb=AABB(Vector3(-9,-2,-8),Vector3(18,11,16))
	var node := MultiMeshInstance3D.new()
	node.name=label
	node.multimesh=batch
	var mat:=ShaderMaterial.new()
	mat.shader=shader
	paints.append(mat)
	node.material_override=mat
	node.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(node)
	return node


func rain_at(point:Vector3) -> Dictionary:
	if not rain_field:
		rain_field=preload("res://world/rain_field.gd").new(exposure_map,cover_map)
	return rain_field.at(point,elapsed,year)

func set_sun(direction:Vector3):
	if direction.is_zero_approx(): return
	var axis:=direction.normalized()
	var up:=Vector3.FORWARD if absf(axis.y)>.999 else Vector3.UP
	$Sun.look_at(-axis,up)
	if depth: depth.orient(axis,up)
	for mat in paints: mat.set_shader_parameter("sun",axis)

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
	if depth: depth.update_year(year)

# Scene hooks are only for local props such as the hearth.
func hearth(_t: float, _wet: float) -> float:
	return 0.0

func rain_shader() -> Shader:
	return preload("res://shaders/rain.gdshader")

func setup_local_effects():
	pass

func update_local_effects(_t: float, _heat: float, _gust: float):
	pass

func switch_scene(id: String):
	var next = Catalog.data.scenes.get(id)
	if not next or not next.path or scene_id==id:
		return
	var err:=get_tree().change_scene_to_file(next.path)
	if err!=OK: push_error("Could not open "+id+" ("+error_string(err)+")")

func _ready():
	tilt=home_pitch
	for obj in $Landscape.get_children():
		if obj is MeshInstance3D and obj.material_override is ShaderMaterial:
			# Never mutate a loaded material shared with another instance.
			obj.material_override=obj.material_override.duplicate()
			paints.append(obj.material_override)
	if has_node("Landscape/Crown"):
		depth=CanopyLight.new()
		add_child(depth)
		depth.attach($Landscape/Crown)
	if litter_mesh:
		var litter:=MeshInstance3D.new()
		litter.name="Litter"
		litter.mesh=litter_mesh
		litter.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		litter.extra_cull_margin=3.
		var mat_litter:=ShaderMaterial.new()
		mat_litter.shader=preload("res://shaders/litter.gdshader")
		mat_litter.set_shader_parameter("brush",preload("res://art/brush.res"))
		mat_litter.set_shader_parameter("swatches",preload("res://art/swatches.res"))
		mat_litter.set_shader_parameter("exposure_map",exposure_map)
		litter.material_override=mat_litter
		add_child(litter)
		paints.append(mat_litter)
	if has_node("Landscape/Cloud"):
		sky.attach(self,$Landscape/Cloud,cloud_origin,paints)
	setup_local_effects()
	rain=particles("rain",3750,rain_shader())
	for m in paints:
		m.set_shader_parameter("has_canopy",cover_map!=null)
		m.set_shader_parameter("cover_map",cover_map)
		m.set_shader_parameter("exposure_map",exposure_map)
	set_sun(SUN)
	update_year(2.)
	get_viewport().size_changed.connect(frame)
	frame()
	for arg in OS.get_cmdline_user_args():
		if arg.begins_with("--shots="): shots=arg.trim_prefix("--shots=").split(",")
	add_child(sound)
	add_child(bar)
	bar.list_scenes(Catalog.data.scenes,scene_id)
	bar.choose_scene.connect(switch_scene)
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
	eye.size=maxf(min_height,min_width*size.y/size.x)/fit/zoom
	var target := Vector3(0,home_y-(.262 if bar.visible else 0.),0)
	eye.position=target+22.*Vector3(cos(tilt)*sin(yaw),sin(tilt),cos(tilt)*cos(yaw))
	eye.look_at(target)

# A separate 90-second weather envelope leaves the hearth and brook moving.
func sample(t:float):
	var weather:=Shower.sample(t)
	var cover:=weather.y
	var gust:=weather.z
	var wet:=Shower.band(t,29,49,57,85)
	var heat := hearth(t,wet)
	bar.refresh(t,playing,sound.audible)
	sound.sync(t,gust,wet,playing)
	for mat in paints:
		mat.set_shader_parameter("moment",t)
		mat.set_shader_parameter("weather",weather)
		mat.set_shader_parameter("fire",heat)
		mat.set_shader_parameter("has_hearth",heat>0.)
	rain.visible=t>18. and t<86.
	sky.update(t,cover)
	update_local_effects(t,heat,gust)

func _process(delta):
	if cycling:
		update_year(Season.advance(year,delta))
	if playing:
		elapsed+=delta
		sample(elapsed)

func seek(value:float):
	playing=false
	elapsed=clampf(value,0.,Shower.DURATION)
	sample(elapsed)

func toggle():
	if elapsed>=Shower.DURATION and not playing:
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
			KEY_HOME: yaw=0.; tilt=home_pitch; zoom=1.; frame()
			KEY_H: bar.visible=not bar.visible; frame()
			KEY_Y: cycle_year()
			KEY_BRACKETLEFT: cycling=false; update_year(year-.05)
			KEY_BRACKETRIGHT: cycling=false; update_year(year+.05)
			KEY_M: toggle_sound()
			KEY_J: set_sun($Sun.basis.z.rotated(Vector3.UP,.25))
			KEY_L: set_sun($Sun.basis.z.rotated(Vector3.UP,-.25))
			KEY_K: set_sun(SUN)
			KEY_LEFT: seek(minf(Shower.DURATION,elapsed)-5.)
			KEY_RIGHT: seek(elapsed+5.)
			KEY_1: seek(0.)
			KEY_2: seek(43.)
			KEY_3: seek(76.)
			KEY_4: seek(90.)
	if event is InputEventMouseButton:
		if event.button_index==MOUSE_BUTTON_RIGHT:
			guiding_sun=event.pressed
		if event.button_index==MOUSE_BUTTON_LEFT:
			orbiting=event.pressed
		if event.pressed and event.button_index in [MOUSE_BUTTON_WHEEL_UP,MOUSE_BUTTON_WHEEL_DOWN]:
			zoom=clampf(zoom*(1.11 if event.button_index==MOUSE_BUTTON_WHEEL_UP else 1./1.11),.7,2.7)
			frame()
	if event is InputEventMouseMotion and (orbiting or guiding_sun):
		orbiting=orbiting and event.button_mask&MOUSE_BUTTON_MASK_LEFT != 0
		guiding_sun=guiding_sun and event.button_mask&MOUSE_BUTTON_MASK_RIGHT != 0
		if guiding_sun:
			var axis:Vector3=$Sun.basis.z
			var azimuth:float=atan2(axis.x,axis.z)+event.relative.x*.009
			var pitch:=clampf(asin(clampf(axis.y,-1.,1.))-event.relative.y*.007,.087,PI/2.)
			set_sun(Vector3(cos(pitch)*sin(azimuth),sin(pitch),cos(pitch)*cos(azimuth)))
		elif orbiting:
			yaw-=event.relative.x*.006
			tilt=clampf(tilt+event.relative.y*.005,.065,1.31)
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
		print(value, " written ",im.save_png("user://"+scene_id+"-"+value+".png")," ",OS.get_user_data_dir(), " calls ",Performance.get_monitor(Performance.RENDER_TOTAL_DRAW_CALLS_IN_FRAME)," tris ",Performance.get_monitor(Performance.RENDER_TOTAL_PRIMITIVES_IN_FRAME))
	get_tree().quit()
