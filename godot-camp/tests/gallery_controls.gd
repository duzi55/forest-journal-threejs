extends SceneTree

const SUN_BASE := Vector3(-0.68604, 0.71945, 0.10838)
const ORIGINAL_TOOLTIP := "在 Three.js 原版中查看生成参数、阶段与远近层级"

var _failures: Array[String] = []


func _initialize() -> void:
	_run.call_deferred()


func _run() -> void:
	var packed := load("res://gallery/gallery.tscn") as PackedScene
	_check(packed != null, "gallery.tscn loads")
	if packed == null:
		_finish()
		return
	var gallery = packed.instantiate()
	_check(gallery != null, "gallery instantiates")
	if gallery == null:
		_finish()
		return
	root.add_child(gallery)
	await process_frame
	await process_frame

	gallery.select_asset("house.farm")
	await process_frame
	_check(gallery.current_id == "house.farm", "selects house.farm")
	_check(gallery.model != null and is_instance_valid(gallery.model), "house.farm model loaded")
	var floor_mesh: MeshInstance3D = gallery._floor_mesh
	var camera: Camera3D = gallery.camera
	_check(floor_mesh != null and floor_mesh.visible, "house.farm floor visible")
	if floor_mesh != null:
		var floor_y := floor_mesh.position.y
		_check(floor_y < gallery._bounds.position.y, "floor below house.farm bounds")
		_check(camera != null and camera.position.y > floor_y, "camera above floor")
		var base_pitch: float = gallery._base_pitch
		gallery._camera_pitch = -0.2
		gallery._update_camera()
		_check(not floor_mesh.visible, "floor hidden below horizon")
		gallery._camera_pitch = base_pitch
		gallery._update_camera()
		_check(floor_mesh.visible, "floor restored above horizon")
	_check_house_atlas(gallery, "house.farm")

	var light_button := gallery.find_child("LightToggle", true, false) as Button
	var branch_button := gallery.find_child("BranchDetail", true, false) as Button
	var auto_button := gallery.find_child("AutoRotate", true, false) as Button
	var reset_button := gallery.find_child("ResetSun", true, false) as Button
	var reset_view_button := gallery.find_child("ResetView", true, false) as Button
	var original_button := gallery.find_child("OriginalParams", true, false) as Button
	var hint_label := gallery.find_child("StageHint", true, false) as Label
	_check(light_button != null and light_button.toggle_mode, "LightToggle is a real toggle button")
	_check(branch_button != null, "BranchDetail exists")
	_check(auto_button != null and auto_button.toggle_mode, "AutoRotate is a real toggle button")
	_check(reset_button != null, "ResetSun exists")
	_check(reset_view_button != null, "ResetView exists")
	_check(original_button != null, "OriginalParams exists")
	_check(hint_label != null, "StageHint exists")
	if light_button == null or branch_button == null or auto_button == null or reset_button == null or reset_view_button == null or original_button == null or hint_label == null:
		_finish()
		return
	_check(original_button.tooltip_text == ORIGINAL_TOOLTIP, "OriginalParams tooltip is concise Chinese")
	_check(original_button.get_index() <= 1, "OriginalParams near front of scrollable toolbar")
	_check(not branch_button.visible, "BranchDetail hidden for house.farm")

	light_button.button_pressed = true
	_check(gallery._light_mode, "light button toggles light mode")
	var dial = gallery._sun_dial
	_check(dial != null and is_instance_valid(dial), "SunDial exists")
	_check(dial != null and is_instance_valid(dial) and dial.visible, "SunDial visible in light mode")
	_check(not reset_button.disabled, "ResetSun enabled in light mode")
	_check(hint_label.text.contains("拖动光源") and hint_label.text.contains("双击复位"), "light hint explains drag-light and double-click reset")

	var adjusted := Vector3(0.3, 0.8, -0.5).normalized()
	dial.emit_signal("direction_changed", adjusted)
	var sun_axis: Vector3 = gallery._sun_axis
	_check(sun_axis.is_equal_approx(adjusted), "direction_changed updates sun axis")
	_check_material_sun(gallery, adjusted, "after direction_changed")

	dial.emit_signal("reset_requested")
	var base_axis := SUN_BASE.normalized()
	sun_axis = gallery._sun_axis
	_check(sun_axis.is_equal_approx(base_axis), "reset_requested restores sun axis")
	_check_material_sun(gallery, base_axis, "after reset_requested")

	auto_button.button_pressed = true
	_check(gallery._auto_rotate, "auto rotate button enables autorevolve")
	var yaw_before: float = gallery._camera_yaw
	gallery._process(1.0)
	_check(is_equal_approx(float(gallery._camera_yaw), yaw_before), "auto orbit paused while adjusting light")

	light_button.button_pressed = false
	_check(not gallery._light_mode, "light button exits light mode")
	_check(not dial.visible, "SunDial hidden when light mode off")
	var yaw_off: float = gallery._camera_yaw
	var sun_before: Vector3 = gallery._sun_axis
	var sun_pos_before: Vector3 = gallery.sun.position
	gallery._process(1.0)
	_check(not is_equal_approx(float(gallery._camera_yaw), yaw_off), "autorevolve changes camera yaw when dial off")
	sun_axis = gallery._sun_axis
	_check(sun_axis.is_equal_approx(sun_before), "autorevolve leaves sun axis unchanged")
	var sun_pos_after: Vector3 = gallery.sun.position
	_check(sun_pos_after.is_equal_approx(sun_pos_before), "autorevolve leaves sun light unchanged")
	_check_material_sun(gallery, sun_before, "after autorevolve")

	auto_button.button_pressed = false
	_check(not gallery._auto_rotate, "auto rotate button disables autorevolve")

	gallery.select_asset("tree.larch-ink")
	await process_frame
	_check(gallery.current_id == "tree.larch-ink", "switches to tree.larch-ink")
	_check(gallery._model_id == "tree.larch-ink", "tree.larch-ink model selected")
	_check(gallery.model != null and is_instance_valid(gallery.model), "tree.larch-ink model loaded")
	_check(branch_button.visible, "BranchDetail visible for tree.larch-ink")
	var larch_base_yaw: float = gallery._base_yaw
	var larch_base_pitch: float = gallery._base_pitch
	auto_button.button_pressed = true
	_check(gallery._auto_rotate, "auto rotate enabled before branch detail")
	branch_button.pressed.emit()
	_check(is_equal_approx(float(gallery._camera_zoom), 5.3), "branch detail zooms larch to 5.3")
	_check(is_equal_approx(float(gallery._camera_pitch), 0.039), "branch detail sets pitch to .039")
	_check(is_equal_approx(float(gallery._camera_yaw), larch_base_yaw), "branch detail resets yaw to base")
	_check(not gallery._auto_rotate, "branch detail stops auto rotate")
	_check(not auto_button.button_pressed, "branch detail releases auto rotate button")
	auto_button.button_pressed = true
	_check(gallery._auto_rotate, "auto rotate re-enabled before reset view")
	reset_view_button.pressed.emit()
	_check(is_equal_approx(float(gallery._camera_zoom), 1.0), "reset view restores zoom to 1")
	_check(is_equal_approx(float(gallery._camera_pitch), larch_base_pitch), "reset view restores pitch")
	_check(is_equal_approx(float(gallery._camera_yaw), larch_base_yaw), "reset view restores yaw")
	_check(not gallery._auto_rotate, "reset view stops auto rotate")
	_check(not auto_button.button_pressed, "reset view releases auto rotate button")

	var yaw_after_reset: float = gallery._camera_yaw
	var pitch_after_reset: float = gallery._camera_pitch
	gallery._camera_yaw = 0.0
	gallery._camera_pitch = 0.4
	gallery.orbit_view(-10.0, 8.0)
	_check(is_equal_approx(float(gallery._camera_yaw), 0.12), "orbit drag x uses 0.012 rate")
	_check(is_equal_approx(float(gallery._camera_pitch), 0.456), "orbit drag down raises pitch at 0.007 rate")
	gallery.orbit_view(0.0, -8.0)
	_check(is_equal_approx(float(gallery._camera_pitch), 0.4), "orbit drag up lowers pitch at 0.007 rate")
	gallery.orbit_view(0.0, 1000.0)
	_check(is_equal_approx(float(gallery._camera_pitch), 1.49), "orbit drag clamps maximum pitch")
	gallery.orbit_view(0.0, -1000.0)
	_check(is_equal_approx(float(gallery._camera_pitch), float(gallery._min_pitch)), "orbit drag clamps minimum pitch")
	gallery._camera_yaw = yaw_after_reset
	gallery._camera_pitch = pitch_after_reset
	gallery._update_camera()

	_finish()


func _check_house_atlas(gallery, context: String) -> void:
	var saw_details := false
	var non_null := false
	for material in gallery._materials:
		if not (material is ShaderMaterial) or not is_instance_valid(material):
			continue
		var shader_material := material as ShaderMaterial
		var shader := shader_material.shader
		if shader == null:
			continue
		var path := str(shader.resource_path).to_lower()
		var resource_name := str(material.resource_name).to_lower()
		var has_uniform := false
		for uniform in shader.get_shader_uniform_list():
			if str(uniform.get("name", "")) == "house_atlas":
				has_uniform = true
		if not path.contains("detail") and not resource_name.contains("detail") and not has_uniform:
			continue
		saw_details = true
		var atlas: Variant = shader_material.get_shader_parameter("house_atlas")
		if atlas is Texture2D:
			non_null = true
	_check(saw_details, context + ": details material found")
	_check(non_null, context + ": details material has non-null house_atlas")


func _check_material_sun(gallery, expected: Vector3, context: String) -> void:
	var checked := 0
	var all_match := true
	for material in gallery._materials:
		if material is ShaderMaterial and is_instance_valid(material):
			var value: Variant = material.get_shader_parameter("sun")
			if value is Vector3:
				checked += 1
				var sun_value: Vector3 = value
				if not sun_value.is_equal_approx(expected):
					all_match = false
	_check(checked > 0, context + ": shader material exposes sun")
	_check(all_match, context + ": material sun matches")


func _check(condition: bool, message: String) -> void:
	if condition:
		return
	_failures.append(message)
	push_error("gallery_controls: " + message)


func _finish() -> void:
	if _failures.is_empty():
		print("gallery_controls: PASS")
		quit(0)
		return
	print("gallery_controls: FAIL (%d)" % _failures.size())
	for message in _failures:
		print("  - " + message)
	quit(1)
