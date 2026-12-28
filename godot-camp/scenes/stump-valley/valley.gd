extends "res://world/world_view.gd"

const ValleyShader = preload("res://shaders/valley.gdshader")
const ValleyRain = preload("res://shaders/valley_rain.gdshader")
const ValleyFront = preload("res://shaders/valley_front.gdshader")
const ValleyRiven = preload("res://shaders/valley_riven.gdshader")
const ValleyBrook = preload("res://shaders/valley_brook.gdshader")
const ValleyLeaves = preload("res://shaders/valley_leaves.gdshader")
const ValleyField = preload("res://art/valley_field.res")
const ValleyCrowns = preload("res://art/valley_crowns.res")
const StumpPaint = preload("res://art/stump_paint.res")
const ValleySwatches = preload("res://art/valley_swatches.res")
const ValleyTide = preload("res://gallery/data/textures/brush_4ef3ed0569c350c855ff3325f4fdd079361961d743eae882ced51d4b694261e3.res")
const ValleyTufts = preload("res://gallery/data/textures/brush_9fc326626abfe7c37193fad664ea7cca523679ebcd9d26e0aab588125830d076.res")
const ValleyPaper = preload("res://gallery/data/textures/brush_bbf49a1d2227d4c9cde58ec11d790c916e0363101d31b8567dfe9b9460bd87d8.res")
const ValleyContacts = preload("res://art/valley_contacts.res")
const ValleyJSON = preload("res://art/valley.json")
const FrontJSON = preload("res://art/front.json")
const WALK_SPEED := 2.25
const RAIN_BOUNDS := AABB(Vector3(-40.,-40.,-40.),Vector3(80.,80.,80.))

class Tile:
	var label: String
	var center: Vector2
	var enter: float
	var leave: float
	var always: bool
	var role: int
	var node: MeshInstance3D

var progress: float = 0.0
var travel := HSlider.new()
var distance_label := Label.new()
var field_image: Image
var field_material: ShaderMaterial
var riven_material: ShaderMaterial
var brook_material: ShaderMaterial
var leaves_material: ShaderMaterial
var hero_material: ShaderMaterial
@export var blender_stump := false
var rain_ready := false
var tiles: Array[Tile] = []
var route := PackedVector3Array()
var angles := PackedVector2Array()
var route_dist := PackedFloat64Array()
var route_total := 0.0
var path_position := Vector3.ZERO
var path_yaw := 0.0
var path_pitch := 0.0
var last_tile_center := Vector2(INF,INF)
var _window_scale_viewport: Viewport
var _window_scale_previous := 1.0

func rain_shader() -> Shader:
	return ValleyRain

func _ready():
	for arg in OS.get_cmdline_user_args():
		if arg.begins_with("--walk="):
			progress = clampf(arg.trim_prefix("--walk=").to_float(),0.,1.)
		elif arg == "--blender-stump":
			blender_stump = true
	var viewport := get_viewport()
	if viewport:
		_window_scale_viewport = viewport
		_window_scale_previous = viewport.scaling_3d_scale
		viewport.size_changed.connect(_update_window_scale)
		_update_window_scale()
	super._ready()
	_walk_controls()

func _update_window_scale() -> void:
	if _window_scale_viewport == null:
		return
	var native_scale := OS.get_cmdline_user_args().has("--native-scale") or OS.get_cmdline_args().has("--native-scale")
	if is_equal_approx(_window_scale_previous, 1.0) and DisplayServer.get_name() != "headless" and not native_scale:
		var size := _window_scale_viewport.get_visible_rect().size
		var pixels := size.x * size.y
		if pixels <= 1000000.0:
			_window_scale_viewport.scaling_3d_scale = 2.0
			return
		if pixels <= 1650000.0:
			_window_scale_viewport.scaling_3d_scale = 1.5
			return
	_window_scale_viewport.scaling_3d_scale = _window_scale_previous

func _exit_tree() -> void:
	if _window_scale_viewport == null:
		return
	if _window_scale_viewport.size_changed.is_connected(_update_window_scale):
		_window_scale_viewport.size_changed.disconnect(_update_window_scale)
	_window_scale_viewport.scaling_3d_scale = _window_scale_previous
	_window_scale_viewport = null

func _walk_controls():
	var panel:=PanelContainer.new()
	panel.name="Walk"
	bar.add_child(panel)
	panel.position=Vector2(16,66)
	panel.add_theme_stylebox_override("panel",bar.panel_style(Color("243e42dd"),12,14))
	var row:=HBoxContainer.new()
	panel.add_child(row)
	row.add_theme_constant_override("separation",10)
	var hint:=Label.new()
	hint.text="W / S  行走"
	row.add_child(hint)
	travel.max_value=1.
	travel.step=.001
	travel.custom_minimum_size=Vector2(145,24)
	travel.focus_mode=Control.FOCUS_NONE
	travel.scrollable=false
	travel.tooltip_text="沿溪谷路线移动，Home 回到起点"
	travel.value_changed.connect(set_progress)
	row.add_child(travel)
	distance_label.custom_minimum_size.x=93
	row.add_child(distance_label)
	_show_distance()

func _show_distance():
	travel.set_value_no_signal(progress)
	distance_label.text="%d / %d m" % [roundi(route_total*progress),roundi(route_total)]

func setup_local_effects():
	field_material = ShaderMaterial.new()
	field_material.shader = ValleyShader
	field_material.set_shader_parameter("field",ValleyField)
	field_material.set_shader_parameter("tufts",ValleyTufts)
	field_material.set_shader_parameter("paper",ValleyPaper)
	field_material.set_shader_parameter("crowns_ink",ValleyCrowns)
	field_material.set_shader_parameter("mountain_brush",preload("res://art/valley_mountain.res"))
	field_material.set_shader_parameter("mineral_paper",preload("res://art/valley_mineral.res"))
	paints.append(field_material)
	riven_material = ShaderMaterial.new()
	riven_material.shader = ValleyRiven
	riven_material.set_shader_parameter("field",ValleyField)
	riven_material.set_shader_parameter("paintAtlas",StumpPaint)
	paints.append(riven_material)
	brook_material = ShaderMaterial.new()
	brook_material.shader = ValleyBrook
	brook_material.set_shader_parameter("field",ValleyField)
	brook_material.set_shader_parameter("brush",ValleyTide)
	brook_material.set_shader_parameter("ink",ValleyContacts)
	paints.append(brook_material)
	leaves_material = ShaderMaterial.new()
	leaves_material.shader = ValleyLeaves
	leaves_material.set_shader_parameter("field",ValleyField)
	leaves_material.set_shader_parameter("crowns_ink",ValleyCrowns)
	leaves_material.set_shader_parameter("swatches",ValleySwatches)
	paints.append(leaves_material)
	if blender_stump:
		if OS.get_cmdline_user_args().has("--original-wood") or not ResourceLoader.exists("res://shaders/stump_wood.gdshader"):
			hero_material = field_material
		else:
			hero_material = ShaderMaterial.new()
			hero_material.shader = load("res://shaders/stump_wood.gdshader")
			hero_material.set_shader_parameter("field",ValleyField)
			hero_material.set_shader_parameter("paintAtlas",preload("res://art/stump_paint.res"))
			paints.append(hero_material)
	$Horizon.material_override = $Horizon.material_override.duplicate()
	var horizon_material := $Horizon.material_override as ShaderMaterial
	horizon_material.set_shader_parameter("mountain_brush",preload("res://art/valley_mountain.res"))
	paints.append($Horizon.material_override)
	_add_cloud_front()
	var mist: MeshInstance3D = preload("res://scenes/stump-valley/pass_mist.gd").build()
	add_child(mist)
	paints.append(mist.material_override as ShaderMaterial)
	_load_route()
	_load_tiles()

func _add_cloud_front():
	var data: Dictionary = FrontJSON.data
	var rows := int(data["rows"])
	var quad := QuadMesh.new()
	quad.size = Vector2(1.,1.)
	var batch := MultiMesh.new()
	batch.transform_format = MultiMesh.TRANSFORM_3D
	batch.mesh = quad
	batch.instance_count = 128*rows
	for i in batch.instance_count:
		batch.set_instance_transform(i,Transform3D.IDENTITY)
	batch.custom_aabb = AABB(Vector3(-2200.,-2200.,-2200.),Vector3(4400.,4400.,4400.))
	var front := MultiMeshInstance3D.new()
	front.name = "CloudFront"
	front.multimesh = batch
	front.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	var material := ShaderMaterial.new()
	material.shader = ValleyFront
	material.set_shader_parameter("marks",preload("res://art/front_marks.res"))
	var volume_data := preload("res://art/front_volume.res").get_image().get_data()
	var slices: Array[Image] = []
	var slice_size := 181 * 92 * 2
	for z in 82:
		slices.append(Image.create_from_data(181, 92, false, Image.FORMAT_RG8, volume_data.slice(z * slice_size, (z + 1) * slice_size)))
	var volume := ImageTexture3D.new()
	var err := volume.create(Image.FORMAT_RG8, 181, 92, 82, false, slices)
	assert(err == OK)
	material.set_shader_parameter("volume",volume)
	material.set_shader_parameter("wisps",preload("res://art/front_wisps.res"))
	var origin: Array = data["origin"]
	var inv_size: Array = data["invSize"]
	var m: Array = data["matrix"]
	material.set_shader_parameter("origin",Vector3(float(origin[0]),float(origin[1]),float(origin[2])))
	material.set_shader_parameter("inv_size",Vector3(float(inv_size[0]),float(inv_size[1]),float(inv_size[2])))
	material.set_shader_parameter("front_transform",Transform3D(
		Basis(
			Vector3(float(m[0]),float(m[1]),float(m[2])),
			Vector3(float(m[4]),float(m[5]),float(m[6])),
			Vector3(float(m[8]),float(m[9]),float(m[10]))),
		Vector3(float(m[12]),float(m[13]),float(m[14]))))
	material.set_shader_parameter("thickness",float(data["thickness"]))
	front.material_override = material
	add_child(front)
	paints.append(material)

func _load_route():
	var previous := Vector2.ZERO
	for row in ValleyJSON.data.route:
		var point := Vector2(row[0],row[2])
		if not route.is_empty():
			route_total += point.distance_to(previous)
		route.append(Vector3(row[0],row[1],row[2]))
		angles.append(Vector2(row[3],row[4]))
		route_dist.append(route_total)
		previous = point

func _load_tiles():
	for entry in ValleyJSON.data.tiles:
		var tile := Tile.new()
		tile.label = str(entry["name"])
		tile.center = Vector2(float(entry["x"]),float(entry["z"]))
		var reach := float(entry["range"])
		tile.enter = float(entry["radius"]) + reach
		tile.leave = tile.enter + 4.
		tile.always = reach >= 200.
		tile.role = int(entry["role"])
		tiles.append(tile)

func _path_at(value: float):
	# Arc length keeps walking speed constant even on the hairpin at the ford.
	var distance := value * route_total
	var high := clampi(route_dist.bsearch(distance),1,route.size()-1)
	var low := high-1
	var t := inverse_lerp(route_dist[low],route_dist[high],distance)
	path_position = route[low].lerp(route[high],t)
	path_yaw = lerp_angle(angles[low].x,angles[high].x,t)
	path_pitch = lerpf(angles[low].y,angles[high].y,t)

func _refresh_tiles(center: Vector2):
	if center == last_tile_center:
		return
	last_tile_center = center
	for tile in tiles:
		if tile.always:
			if tile.node == null:
				_attach_tile(tile)
		elif tile.node == null:
			if center.distance_to(tile.center) <= tile.enter:
				_attach_tile(tile)
		elif center.distance_to(tile.center) > tile.leave:
			_detach_tile(tile)

func _attach_tile(tile: Tile):
	var blender_tile := blender_stump and tile.role == 2
	var mesh_path := "res://art/valley_blender.res" if blender_tile else ("res://art/%s.res" % tile.label)
	var mesh := load(mesh_path) as ArrayMesh
	if mesh == null:
		push_error("Missing valley tile "+tile.label)
		return
	if blender_tile:
		var surfaces := mesh.get_surface_count()
		if surfaces != 2:
			push_error("Expected 2 surfaces in valley_blender.res, got %d" % surfaces)
			assert(false)
			return
	var instance := MeshInstance3D.new()
	instance.name = tile.label
	instance.mesh = mesh
	if blender_tile:
		instance.set_surface_override_material(0,field_material)
		instance.set_surface_override_material(1,hero_material)
	else:
		instance.material_override = _tile_material(tile.role)
	instance.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF if (tile.role == 3 or tile.role == 7) else GeometryInstance3D.SHADOW_CASTING_SETTING_ON
	$Landscape.add_child(instance)
	tile.node = instance

func _tile_material(role: int) -> ShaderMaterial:
	match role:
		2:
			return riven_material
		3:
			return brook_material
		5:
			return leaves_material
	return field_material

func _detach_tile(tile: Tile):
	if tile.node == null:
		return
	$Landscape.remove_child(tile.node)
	tile.node.queue_free()
	tile.node = null

func _sync_rain():
	rain.position = eye.position
	if rain_ready:
		return
	rain_ready = true
	rain.multimesh.custom_aabb = RAIN_BOUNDS
	var material := rain.material_override as ShaderMaterial
	if material:
		material.set_shader_parameter("field",ValleyField)

func set_progress(value: float) -> void:
	progress = clampf(value,0.,1.)
	_show_distance()
	frame()

func frame():
	_path_at(progress)
	eye.position = path_position
	$Horizon.position = path_position
	eye.rotation = Vector3(clampf(path_pitch+tilt,-1.5,1.5),path_yaw+yaw,0.)
	# Match the web lookout, widening into the walk on descent.
	var size := get_viewport().get_visible_rect().size
	if field_material:
		field_material.set_shader_parameter("output_height",size.y)
	var aspect := size.x/size.y
	var tall := 1.-smoothstep(.53,1.77,aspect)
	var away := smoothstep(.1,13.,Vector2(path_position.x,path_position.z).length())
	var home := 1.-away
	var fov := lerpf(44.+32.*tall,61.+15.*tall,away)/zoom
	eye.fov = fov
	# The web lens shifts the near plane by .084*tall*home of the horizontal
	# field at home. KEEP_HEIGHT makes the frustum size vertical, so the
	# equivalent positive horizontal offset is that fraction of size*aspect.
	var near_height := 2.*eye.near*tan(deg_to_rad(fov)*.5)
	var shift := 0.
	if tall>.01 and home>0.:
		shift = .084*tall*home*near_height*aspect
	eye.set_frustum(near_height,Vector2(shift,0.),eye.near,eye.far)
	if rain:
		_sync_rain()
	_refresh_tiles(Vector2(path_position.x,path_position.z))

func _process(delta):
	super._process(delta)
	var step := 0.0
	if Input.is_key_pressed(KEY_W) or Input.is_key_pressed(KEY_UP):
		step += 1.0
	if Input.is_key_pressed(KEY_S) or Input.is_key_pressed(KEY_DOWN):
		step -= 1.0
	if step != 0. and route_total > 0.:
		var next := clampf(progress+step*WALK_SPEED*delta/route_total,0.,1.)
		if next != progress:
			set_progress(next)

func _unhandled_input(event):
	if event is InputEventKey:
		var key := event as InputEventKey
		var code := key.keycode if key.keycode != 0 else key.physical_keycode
		if key.pressed and not key.echo and code == KEY_HOME:
			set_progress(0.)
	if event is InputEventMouseMotion and orbiting and not guiding_sun:
		var motion := event as InputEventMouseMotion
		orbiting = orbiting and (motion.button_mask & MOUSE_BUTTON_MASK_LEFT) != 0
		yaw -= motion.relative.x*.006
		tilt = clampf(tilt-motion.relative.y*.005,-1.4,1.4)
		frame()
		return
	super._unhandled_input(event)

func _cover(point: Vector3) -> float:
	if field_image == null:
		field_image = ValleyField.get_image()
	var uv := (Vector2(point.x,point.z)-Vector2(-48.,-96.))/Vector2(112.,112.)
	if not Rect2(0,0,1,1).has_point(uv):
		return 0.
	var size := field_image.get_size()
	var texel := Vector2i(
		clampi(floori(uv.x*size.x),0,size.x-1),
		clampi(floori(uv.y*size.y),0,size.y-1))
	var cell := field_image.get_pixelv(texel)
	return cell.b if point.y < cell.g else 0.

func rain_at(point: Vector3) -> Dictionary:
	var covered := _cover(point)
	var offset := clampf(.135*point.x+.098*point.z,-8.,8.)
	var water := Shower.rain_at(elapsed,offset,covered)
	return {"rain": water.x, "drip": water.y, "through": water.z,
		"canopy": covered, "shelter": false}
