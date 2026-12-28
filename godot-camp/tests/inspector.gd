extends SceneTree

const GALLERY_SCENE := "res://gallery/gallery.tscn"
const EPSILON := 0.0001

var _failures: Array[String] = []
var _checks: int = 0


func _init() -> void:
	call_deferred("_run")


func _run() -> void:
	var packed := load(GALLERY_SCENE) as PackedScene
	if packed == null:
		_fail("could not load gallery scene")
		_finish()
		return
	var gallery: Variant = packed.instantiate()
	if gallery == null:
		_fail("could not instantiate gallery scene")
		_finish()
		return
	root.add_child(gallery)
	await process_frame
	await process_frame

	_check(bool(gallery.dispatch_command("{not json")), false, "malformed JSON must fail")
	_check(bool(gallery.dispatch_command("[]")), false, "non-object payload must fail")
	_check(_command(gallery, {"action": "select", "value": "tree.missing-asset"}), false, "unknown select must fail")
	_check(str(gallery.current_id) != "tree.missing-asset", true, "failed select must not change current_id")
	_check(_command(gallery, {"action": "select", "value": "tree.apple-ink"}), true, "valid select apple-ink must succeed")
	_check(str(gallery.current_id) == "tree.apple-ink", true, "current_id must be tree.apple-ink")
	_check(gallery.model != null and is_instance_valid(gallery.model), true, "apple-ink model must be instantiated")

	var paper_uniform := false
	var floor_material: ShaderMaterial = gallery._floor_material
	if floor_material != null and floor_material.shader != null:
		for entry in floor_material.shader.get_shader_uniform_list():
			if entry is Dictionary and str((entry as Dictionary).get("name", "")) == "paper_color":
				paper_uniform = true
	_check(paper_uniform, true, "paper shader must expose paper_color")
	_check(_near(float(gallery._effective_fruit_count()), 38.0), true, "age 1 must be fully mature with 38 fruit")

	_check(_command(gallery, {"action": "growth", "value": {"age": 0.0, "season": "auto", "decline": 0.0}}), true, "growth age 0 must succeed")
	_check(_near(float(gallery._effective_fruit_count()), 0.0), true, "youngest age must have zero fruit")
	_check(_command(gallery, {"action": "growth", "value": {"age": 1.0, "season": "winter", "decline": 0.0}}), true, "winter growth must succeed")
	_check(_near(float(gallery._effective_fruit_count()), 0.0), true, "winter must have zero fruit")
	_check(_command(gallery, {"action": "growth", "value": {"age": 1.0, "season": "summer", "decline": 0.5}}), true, "decline growth must succeed")
	_check(_near(float(gallery._effective_fruit_count()), 19.0), true, "decline 0.5 must halve mature fruit")
	_check(_command(gallery, {"action": "growth", "value": {"age": 0.5, "season": "summer", "decline": 0.0}}), true, "growth update must succeed")
	_check(_command(gallery, {"action": "growth", "value": {"age": 0.25, "season": "monsoon"}}), false, "invalid season must fail")
	_check(_near(float(gallery._study_age), 0.5) and str(gallery._study_season) == "summer", true, "invalid growth must not partially mutate state")
	_check(_command(gallery, {"action": "growth", "value": {"age": 1.0, "season": "auto", "decline": 0.0}}), true, "growth reset must succeed")

	_check(_command(gallery, {"action": "params", "value": {"wind": 2.0, "fruit": 30.0, "density": 1.2}}), true, "valid params must succeed")
	_check(_near(float(gallery._inspector_wind), 2.0), true, "wind param must update")
	_check(_near(float(gallery._inspector_fruit), 30.0), true, "fruit param must update")
	_check(_near(float(gallery._inspector_density), 1.2), true, "density param must update")
	var solid := _find_material(gallery, "solid.gdshader")
	_check(solid != null, true, "apple-ink must have solid shader material")
	if solid != null:
		_check(bool(solid.get_shader_parameter("study_apple")), true, "apple solid material must enable study_apple")
		_check(_near(_param_float(solid, "study_fruit"), 30.0), true, "solid material must receive effective fruit")
	_check(_command(gallery, {"action": "params", "value": {"wind": 4.0, "fruit": "bad"}}), false, "malformed param must fail")
	_check(_near(float(gallery._inspector_wind), 2.0), true, "invalid params must not partially mutate state")
	_check(_command(gallery, {"action": "params", "value": {"fruit": 38.0}}), true, "fruit 38 params must succeed")
	_check(_near(float(gallery._effective_fruit_count()), 38.0), true, "mature fruit param must stay 38")
	if solid != null:
		_check(_near(_param_float(solid, "study_fruit"), 38.0), true, "solid material must receive 38 fruit")

	_check(_command(gallery, {"action": "growth", "value": {"age": 1.0, "season": "autumn", "decline": 0.25}}), true, "autumn growth must succeed")
	var spray := _find_spray_material(gallery)
	_check(spray != null, true, "apple-ink must have spray shader material")
	if spray != null:
		_check(_near(_param_float(spray, "study_leaf"), 0.75), true, "season must not double attenuate study_leaf")
		_check(_near(_param_float(spray, "study_season"), 3.0), true, "autumn season code must reach spray")
		_check(_near(_param_float(spray, "study_density"), 1.2), true, "density must reach spray")
	if solid != null:
		_check(_near(_param_float(solid, "study_fruit"), 38.0 * 0.65 * 0.75), true, "autumn decline must scale fruit")

	_check(_command(gallery, {"action": "growth", "value": {"age": 1.0, "season": "winter", "decline": 0.0}}), true, "deciduous winter growth must succeed")
	if spray != null:
		_check(_near(_param_float(spray, "study_season"), 4.0), true, "deciduous winter must keep season code 4")
		_check(_near(_param_float(spray, "study_leaf"), 1.0), true, "winter study_leaf must only reflect decline")
	if solid != null:
		_check(_near(_param_float(solid, "study_fruit"), 0.0), true, "winter must zero fruit")

	var evergreen_id := _find_evergreen_id(gallery)
	_check(not evergreen_id.is_empty(), true, "catalog must contain an evergreen tree")
	if not evergreen_id.is_empty():
		_check(_command(gallery, {"action": "select", "value": evergreen_id}), true, "evergreen select must succeed")
		_check(str(gallery._study_season) == "auto" and _near(float(gallery._study_age), 1.0), true, "select must reset inspector growth state")
		_check(_command(gallery, {"action": "growth", "value": {"season": "winter"}}), true, "evergreen winter growth must succeed")
		var evergreen_spray := _find_spray_material(gallery)
		_check(evergreen_spray != null, true, "evergreen must have spray shader material")
		if evergreen_spray != null:
			_check(_near(_param_float(evergreen_spray, "study_season"), 0.0), true, "winter evergreen must pass season code 0 to avoid culling")
			_check(_near(_param_float(evergreen_spray, "study_leaf"), 1.0), true, "winter evergreen leaf must not be attenuated by gallery")

	_check(_command(gallery, {"action": "select", "value": "tree.apple-ink"}), true, "reselect apple-ink must succeed")
	_check(_command(gallery, {"action": "level", "value": "far"}), true, "far level must succeed")
	_check(str(gallery._study_level) == "far" and _near(float(gallery._level_detail_factor()), 0.42), true, "far level must apply detail factor")
	var geometry := _first_geometry(gallery.model)
	_check(geometry != null and geometry.lod_bias > 1.0, true, "far level must raise tree LOD bias")
	_check(_command(gallery, {"action": "level", "value": "bogus"}), false, "unknown level must fail")
	_check(str(gallery._study_level) == "far", true, "invalid level must not change state")
	_check(_command(gallery, {"action": "level", "value": "near"}), true, "near level must succeed")

	_check(_command(gallery, {"action": "rotate", "value": true}), true, "rotate on must succeed")
	_check(bool(gallery._auto_rotate), true, "rotate must enable auto rotation")
	_check(_command(gallery, {"action": "reset"}), true, "reset must succeed")
	_check(not bool(gallery._auto_rotate), true, "reset must stop auto rotation")
	_check(_near(float(gallery._camera_zoom), 1.0), true, "reset must restore zoom")
	_check(_command(gallery, {"action": "light", "value": "yes"}), false, "non-bool light must fail")
	_check(_command(gallery, {"action": "light", "value": true}), true, "light on must succeed")
	_check(bool(gallery._light_mode), true, "light must enable light mode")
	_check(_command(gallery, {"action": "light", "value": false}), true, "light off must succeed")
	_check(not bool(gallery._light_mode), true, "light must disable light mode")

	gallery.queue_free()
	await process_frame
	_finish()


func _command(gallery: Variant, payload: Dictionary) -> bool:
	return bool(gallery.dispatch_command(JSON.stringify(payload)))


func _check(actual: bool, expected: bool, message: String) -> void:
	_checks += 1
	if actual != expected:
		_failures.append(message)


func _near(actual: float, expected: float) -> bool:
	return absf(actual - expected) <= EPSILON


func _param_float(material: ShaderMaterial, name: String) -> float:
	var value: Variant = material.get_shader_parameter(name)
	if value == null:
		return NAN
	return float(value)


func _find_material(gallery: Variant, suffix: String) -> ShaderMaterial:
	for material in gallery._materials:
		if material is ShaderMaterial and material.shader != null:
			var path := str(material.shader.resource_path)
			if path.ends_with(suffix):
				return material as ShaderMaterial
	return null


func _find_spray_material(gallery: Variant) -> ShaderMaterial:
	for material in gallery._materials:
		if not (material is ShaderMaterial) or material.shader == null:
			continue
		var shader_material := material as ShaderMaterial
		if str(shader_material.shader.resource_path).to_lower().contains("spray"):
			return shader_material
		for entry in shader_material.shader.get_shader_uniform_list():
			if entry is Dictionary and str((entry as Dictionary).get("name", "")) == "study_leaf":
				return shader_material
	return null


func _find_evergreen_id(gallery: Variant) -> String:
	var assets: Dictionary = gallery._assets
	for key in gallery.TREE_EVERGREENS:
		var candidate := "tree." + str(key)
		if assets.has(candidate):
			return candidate
	for id_value in assets.keys():
		var id := str(id_value)
		if id.begins_with("tree.") and bool(gallery._is_evergreen_asset(id, assets[id])):
			return id
	return ""


func _first_geometry(node: Node) -> GeometryInstance3D:
	if node == null:
		return null
	if node is GeometryInstance3D:
		return node as GeometryInstance3D
	for child in node.get_children():
		var found := _first_geometry(child)
		if found != null:
			return found
	return null


func _fail(message: String) -> void:
	_failures.append(message)


func _finish() -> void:
	if _failures.is_empty():
		print("PASS: inspector validation passed (%d checks)." % _checks)
		quit(0)
	else:
		for failure in _failures:
			push_error("FAIL: " + failure)
		printerr("FAIL: inspector validation failed with %d error(s)." % _failures.size())
		quit(1)
