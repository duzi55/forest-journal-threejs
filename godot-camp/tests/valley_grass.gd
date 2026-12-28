extends SceneTree

const SCENE_PATH := "res://scenes/stump-valley/blender_preview.tscn"
const Survey = preload("res://art/valley.json")
const WALK := [0.0, 0.485, 1.0, 0.485, 0.0]
const NEAR_END := 32.0
const MID_END := 64.0
const SAMPLE_LIMIT := 8192
const EPS := 1e-4

var _have_near := false
var _have_mid := false
var _have_upland := false
var _near_root := false
var _near_tip := false
var _near_height_min := INF
var _near_height_max := -INF
var _near_crest_min := INF
var _near_crest_max := -INF
var _near_vertices := 0
var _inspected := {}


func _init() -> void:
	call_deferred("check")


func _fail(message: String) -> bool:
	push_error("FAIL: " + message)
	quit(1)
	return false


func _check(condition: bool, message: String) -> bool:
	if not condition:
		return _fail(message)
	return true


func _inspect_uv(uv: Vector2, label: String, surface: int, index: int) -> bool:
	var where := "%s surface %d UV %d" % [label, surface, index]
	if not _check(is_finite(uv.x) and is_finite(uv.y), "%s is not finite: %s" % [where, uv]):
		return false
	if uv.x < 0.0:
		return _fail("%s has negative UV.x %.6f" % [where, uv.x])
	if uv.x < NEAR_END:
		var height := absf(uv.y) - 2.0
		if not _check(is_finite(height) and height > 0.0,
				"%s has invalid height %.6f from uv.y %.6f" % [where, height, uv.y]):
			return false
		_have_near = true
		var id := floori(uv.x / 2.0)
		var q := uv.x - 2.0 * float(id)
		var side_column := floori(q * 2.0 + 0.001)
		if not _check(side_column >= 0 and side_column <= 2,
				"%s has side column %d outside [0,2] (uv.x %.6f, id %d, q %.6f)" % [where, side_column, uv.x, id, q]):
			return false
		var crest := (q - 0.5 * float(side_column)) / 0.20
		if not _check(is_finite(crest) and crest >= -EPS and crest <= 1.0 + EPS,
				"%s has crest %.6f outside [0,1] (uv.x %.6f, id %d, q %.6f, side %d)" % [where, crest, uv.x, id, q, side_column]):
			return false
		_near_height_min = minf(_near_height_min, height)
		_near_height_max = maxf(_near_height_max, height)
		_near_crest_min = minf(_near_crest_min, crest)
		_near_crest_max = maxf(_near_crest_max, crest)
		_near_vertices += 1
		if uv.y < 0.0:
			_near_root = true
		else:
			_near_tip = true
	elif uv.x < MID_END:
		_have_mid = true
	else:
		_have_upland = true
	return true


func _inspect_mesh(label: String, mesh: ArrayMesh) -> bool:
	var surface_count := mesh.get_surface_count()
	if not _check(surface_count > 0, "Role 6 tile %s has no surfaces" % label):
		return false
	for surface in surface_count:
		var arrays := mesh.surface_get_arrays(surface)
		if not _check(arrays.size() > Mesh.ARRAY_TEX_UV,
				"Role 6 tile %s surface %d is missing texture UV arrays" % [label, surface]):
			return false
		var vertex_data = arrays[Mesh.ARRAY_VERTEX]
		var uv_data = arrays[Mesh.ARRAY_TEX_UV]
		if not _check(typeof(vertex_data) == TYPE_PACKED_VECTOR3_ARRAY and typeof(uv_data) == TYPE_PACKED_VECTOR2_ARRAY,
				"Role 6 tile %s surface %d has wrong mesh array types" % [label, surface]):
			return false
		var vertices: PackedVector3Array = vertex_data
		var uvs: PackedVector2Array = uv_data
		if not _check(vertices.size() > 0 and uvs.size() == vertices.size(),
				"Role 6 tile %s surface %d UVs missing or mismatched (%d vertices, %d UVs)" % [label, surface, vertices.size(), uvs.size()]):
			return false
		var count := uvs.size()
		var stride := maxi(1, ceili(float(count) / float(SAMPLE_LIMIT)))
		for i in range(0, count, stride):
			if not _inspect_uv(uvs[i], label, surface, i):
				return false
		var last := count - 1
		if last % stride != 0:
			if not _inspect_uv(uvs[last], label, surface, last):
				return false
	return true


func check() -> void:
	var packed := load(SCENE_PATH) as PackedScene
	if not _check(packed != null, "Missing blender preview scene"):
		return
	var world = packed.instantiate()
	if not _check(world != null, "Could not instantiate blender preview scene"):
		return
	root.add_child(world)
	current_scene = world
	world.set_process(false)

	if not _check(world.blender_stump, "Expected blender_stump to be enabled"):
		return
	var eye := world.eye as Camera3D
	if not _check(eye != null, "Missing world eye Camera3D"):
		return
	var landscape := world.get_node_or_null("Landscape") as Node
	if not _check(landscape != null, "Missing Landscape node"):
		return
	if not _check(world.route_total > 0.0, "Valley route is empty"):
		return

	var home_position := eye.position
	var home_rotation := eye.rotation
	var home_fov := eye.fov
	var home_projection := eye.projection
	var home_size := eye.size
	var home_frustum_offset := eye.frustum_offset
	var home_near := eye.near
	var home_far := eye.far

	var roles := {}
	for entry in Survey.data.tiles:
		roles[str(entry["name"])] = int(entry["role"])

	var home_tiles := {}
	var home_child_count := 0
	var positions: Array[Vector3] = []
	for step in WALK.size():
		var progress: float = WALK[step]
		world.set_progress(progress)
		if not _check(is_equal_approx(float(world.progress), progress),
				"Route did not accept walk %.3f (got %.3f)" % [progress, world.progress]):
			return
		var position: Vector3 = eye.position
		if step == 0:
			if not _check(position.is_equal_approx(home_position), "Camera moved on the first home sample"):
				return
			home_child_count = landscape.get_child_count()
		elif step == 1:
			if not _check(not position.is_equal_approx(home_position), "Route did not move at walk 0.485"):
				return
		elif step == 2:
			if not _check(not position.is_equal_approx(positions[1]), "Route did not move at walk 1"):
				return
		elif step == 3:
			if not _check(position.is_equal_approx(positions[1]), "Walk 0.485 changed after passing walk 1"):
				return
		elif step == 4:
			if not _check(position.is_equal_approx(home_position), "Home position changed after roundtrip"):
				return
		positions.append(position)

		var names := {}
		var role6_count := 0
		for child in landscape.get_children():
			if not (child is MeshInstance3D):
				continue
			var tile := child as MeshInstance3D
			var label := String(tile.name)
			if not _check(roles.has(label), "Landscape tile %s is not in the valley survey" % label):
				return
			if not _check(not names.has(label), "Duplicate landscape tile %s at walk %.3f" % [label, progress]):
				return
			names[label] = true
			if int(roles[label]) != 6:
				continue
			role6_count += 1
			var mesh := tile.mesh as ArrayMesh
			if not _check(mesh != null, "Role 6 tile %s is not an ArrayMesh" % label):
				return
			if not _inspected.has(label):
				if not _inspect_mesh(label, mesh):
					return
				_inspected[label] = true
		if not _check(role6_count > 0, "No role 6 grass tile loaded at walk %.3f" % progress):
			return
		if step == 0:
			home_tiles = names.duplicate()
		elif step == WALK.size() - 1:
			if not _check(landscape.get_child_count() == home_child_count,
					"Landscape tile count changed after roundtrip: %d -> %d" % [home_child_count, landscape.get_child_count()]):
				return
			if not _check(names.size() == home_tiles.size(),
					"Landscape tile set size changed after roundtrip: %d -> %d" % [home_tiles.size(), names.size()]):
				return
			for label in home_tiles:
				if not _check(names.has(label), "Missing home tile %s after roundtrip" % label):
					return
			for label in names:
				if not _check(home_tiles.has(label), "Unexpected tile %s after roundtrip" % label):
					return

	if not _check(_have_near, "Role 6 grass data has no near UVs (uv.x < 32)"):
		return
	if not _check(_have_mid, "Role 6 grass data has no mid UVs (32 <= uv.x < 64)"):
		return
	if not _check(_have_upland, "Role 6 grass data has no upland UVs (uv.x >= 64)"):
		return
	if not _check(_near_vertices > 0 and _near_root and _near_tip,
			"Near grass data must include both negative roots and positive tips"):
		return
	if not _check(is_finite(_near_height_min) and is_finite(_near_height_max) and _near_height_max - _near_height_min > EPS,
			"Near grass heights are not varying (min %.6f max %.6f)" % [_near_height_min, _near_height_max]):
		return
	if not _check(is_finite(_near_crest_min) and is_finite(_near_crest_max) and _near_crest_max - _near_crest_min > EPS,
			"Near grass crests are not varying (min %.6f max %.6f)" % [_near_crest_min, _near_crest_max]):
		return

	if not _check(eye.position.is_equal_approx(home_position),
			"Home camera position changed after roundtrip: %s -> %s" % [home_position, eye.position]):
		return
	if not _check(eye.rotation.is_equal_approx(home_rotation),
			"Home camera rotation changed after roundtrip: %s -> %s" % [home_rotation, eye.rotation]):
		return
	if not _check(is_equal_approx(eye.fov, home_fov), "Home camera FOV changed after roundtrip"):
		return
	if not _check(eye.projection == home_projection, "Home camera projection changed after roundtrip"):
		return
	if not _check(is_equal_approx(eye.size, home_size), "Home camera size changed after roundtrip"):
		return
	if not _check(eye.frustum_offset.is_equal_approx(home_frustum_offset),
			"Home camera frustum offset changed after roundtrip"):
		return
	if not _check(is_equal_approx(eye.near, home_near) and is_equal_approx(eye.far, home_far),
			"Home camera clip planes changed after roundtrip"):
		return

	print("PASS: valley grass near/mid/upland, route roundtrip and home camera")
	quit()
