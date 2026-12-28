extends SceneTree

const Assets = preload("res://gallery/library.gd")
const CatalogResource = preload("res://art/catalog.json")

const EXPECTED_MODEL_COUNT: int = 96
const EXPECTED_AUDIO_COUNT: int = 6
const BOUND_EPSILON: float = 0.000001

var _failures: Array[String] = []
var _checks: int = 0


func _init() -> void:
	_run_all()
	if _failures.is_empty():
		print("PASS: gallery validation passed (%d entries checked)." % _checks)
		quit(0)
	else:
		for failure in _failures:
			push_error("FAIL: " + failure)
		printerr("FAIL: gallery validation failed with %d error(s)." % _failures.size())
		quit(1)


func _fail(message: String) -> void:
	_failures.append(message)


func _run_all() -> void:
	var data_variant: Variant = CatalogResource.data
	if not (data_variant is Dictionary):
		_fail("catalog .data is not a Dictionary")
		return
	var data: Dictionary = data_variant

	var assets_variant: Variant = data.get("assets")
	if not (assets_variant is Dictionary):
		_fail("catalog .data.assets is not a Dictionary")
		return
	var assets: Dictionary = assets_variant

	var model_ids: Array[String] = []
	var audio_ids: Array[String] = []
	_collect_asset_ids(assets, model_ids, audio_ids)

	if model_ids.size() != EXPECTED_MODEL_COUNT:
		_fail("expected %d model entries, found %d" % [EXPECTED_MODEL_COUNT, model_ids.size()])
	if audio_ids.size() != EXPECTED_AUDIO_COUNT:
		_fail("expected %d audio entries, found %d" % [EXPECTED_AUDIO_COUNT, audio_ids.size()])

	model_ids.sort()
	audio_ids.sort()

	for model_id_variant in model_ids:
		var model_id: String = model_id_variant
		_test_model(model_id)
	for audio_id_variant in audio_ids:
		var audio_id: String = audio_id_variant
		_test_audio(audio_id)


func _collect_asset_ids(assets: Dictionary, model_ids: Array[String], audio_ids: Array[String]) -> void:
	for key_variant in assets.keys():
		if not (key_variant is String):
			_fail("catalog contains a non-string asset id")
			continue
		var id: String = key_variant
		var entry_variant: Variant = assets[id]
		if not (entry_variant is Dictionary):
			_fail("catalog entry '%s' is not a Dictionary" % id)
			continue
		var entry: Dictionary = entry_variant
		var kind_variant: Variant = entry.get("kind")
		if kind_variant is String and kind_variant == "audio":
			audio_ids.append(id)
		else:
			model_ids.append(id)


func _test_model(id: String) -> void:
	_checks += 1

	var bounds: AABB = Assets.bounds(id)
	_validate_bounds(id, bounds)

	var first: Node3D = Assets.instantiate(id)
	if first == null:
		_fail("model '%s': instantiate() returned null" % id)
		return

	var first_materials: Dictionary = {}
	_validate_model_root(id, first, first_materials)

	var second: Node3D = Assets.instantiate(id)
	if second == null:
		_fail("model '%s': second instantiate() returned null" % id)
	else:
		var second_materials: Dictionary = {}
		var second_material_count: int = _collect_material_ids(second, second_materials)
		if second_material_count == 0:
			_fail("model '%s': second instance has no active materials" % id)

		var shared_count: int = 0
		var shared_first_id: int = 0
		for material_id_variant in second_materials.keys():
			var material_id: int = material_id_variant
			if first_materials.has(material_id):
				shared_count += 1
				if shared_count == 1:
					shared_first_id = material_id
		if shared_count > 0:
			_fail("model '%s': independent instances share %d mutable material resource(s) (e.g. instance id %d)" % [id, shared_count, shared_first_id])

		if second != first:
			second.free()

	first.free()


func _test_audio(id: String) -> void:
	_checks += 1
	var stream: AudioStream = Assets.audio(id)
	if stream == null:
		_fail("audio '%s': audio() returned null" % id)
		return
	var duration: float = stream.get_length()
	if not is_finite(duration) or duration <= 0.0:
		_fail("audio '%s': duration must be finite and positive, got %s" % [id, str(duration)])


func _validate_bounds(id: String, bounds: AABB) -> void:
	var context: String = "model '%s' bounds" % id
	var position: Vector3 = bounds.position
	var size: Vector3 = bounds.size
	var end: Vector3 = position + size

	if not _is_finite_vec3(position) or not _is_finite_vec3(size) or not _is_finite_vec3(end):
		_fail("%s: non-finite AABB (position=%s, size=%s)" % [context, str(position), str(size)])
		return

	if size.x < -BOUND_EPSILON or size.y < -BOUND_EPSILON or size.z < -BOUND_EPSILON:
		_fail("%s: negative AABB size %s" % [context, str(size)])
		return

	if size.x <= BOUND_EPSILON and size.y <= BOUND_EPSILON and size.z <= BOUND_EPSILON:
		_fail("%s: degenerate AABB size %s; at least one axis must be positive" % [context, str(size)])


func _validate_model_root(id: String, root: Node3D, material_ids: Dictionary) -> void:
	var mesh_instances: Array[MeshInstance3D] = []
	_collect_mesh_instances(root, mesh_instances)

	if mesh_instances.size() == 0:
		_fail("model '%s': no MeshInstance3D nodes found" % id)
		return

	for mesh_index in range(mesh_instances.size()):
		var mesh_instance: MeshInstance3D = mesh_instances[mesh_index]
		var node_name: String = str(mesh_instance.name)
		var context: String = "model '%s' MeshInstance3D[%d] '%s'" % [id, mesh_index, node_name]
		var mesh: Mesh = mesh_instance.mesh
		if mesh == null:
			_fail("%s: mesh is null" % context)
			continue

		var surface_count: int = mesh.get_surface_count()
		if surface_count <= 0:
			_fail("%s: mesh has no surfaces" % context)
			continue

		for surface in range(surface_count):
			var surface_context: String = "%s surface %d" % [context, surface]
			_validate_surface(mesh, surface, surface_context)
			_validate_material(mesh_instance, mesh, surface, surface_context, material_ids)


func _collect_mesh_instances(node: Node, mesh_instances: Array[MeshInstance3D]) -> void:
	if node is MeshInstance3D:
		mesh_instances.append(node as MeshInstance3D)

	var children: Array[Node] = node.get_children()
	for child in children:
		_collect_mesh_instances(child, mesh_instances)


func _collect_material_ids(root: Node, material_ids: Dictionary) -> int:
	var mesh_instances: Array[MeshInstance3D] = []
	_collect_mesh_instances(root, mesh_instances)

	var material_count: int = 0
	for mesh_index in range(mesh_instances.size()):
		var mesh_instance: MeshInstance3D = mesh_instances[mesh_index]
		var mesh: Mesh = mesh_instance.mesh
		if mesh == null:
			continue

		var surface_count: int = mesh.get_surface_count()
		for surface in range(surface_count):
			var material: Material = _get_effective_material(mesh_instance, mesh, surface)
			if material != null:
				material_ids[material.get_instance_id()] = true
				material_count += 1

	return material_count


func _get_effective_material(mesh_instance: MeshInstance3D, mesh: Mesh, surface: int) -> Material:
	var material: Material = mesh_instance.get_active_material(surface)
	if material == null:
		material = mesh_instance.get_surface_override_material(surface)
	if material == null:
		material = mesh.surface_get_material(surface)
	return material


func _validate_material(mesh_instance: MeshInstance3D, mesh: Mesh, surface: int, context: String, material_ids: Dictionary) -> void:
	var material: Material = _get_effective_material(mesh_instance, mesh, surface)
	if material == null:
		_fail("%s: no material override or surface material" % context)
		return

	if not (material is ShaderMaterial):
		_fail("%s: material must be a ShaderMaterial (got %s)" % [context, material.get_class()])
		return

	var shader_material: ShaderMaterial = material
	var shader: Shader = shader_material.shader
	if shader == null:
		_fail("%s: ShaderMaterial has no Shader" % context)
		return

	var code: String = shader.code
	if code.strip_edges().is_empty():
		_fail("%s: Shader has empty code" % context)
		return

	material_ids[shader_material.get_instance_id()] = true


func _validate_surface(mesh: Mesh, surface: int, context: String) -> void:
	var arrays_variant: Variant = mesh.surface_get_arrays(surface)
	if not (arrays_variant is Array):
		_fail("%s: surface_get_arrays() did not return an Array" % context)
		return
	var arrays: Array = arrays_variant

	if arrays.size() <= Mesh.ARRAY_VERTEX:
		_fail("%s: surface arrays are missing the vertex array" % context)
		return

	var vertices_variant: Variant = arrays[Mesh.ARRAY_VERTEX]
	if not (vertices_variant is PackedVector3Array):
		_fail("%s: vertex array is missing or not a PackedVector3Array" % context)
		return
	var vertices: PackedVector3Array = vertices_variant
	var vertex_count: int = vertices.size()
	if vertex_count <= 0:
		_fail("%s: vertex count must be positive" % context)
		return

	if not _vector3_array_is_finite(vertices):
		_fail("%s: vertex array contains non-finite values" % context)

	_validate_attributes(arrays, vertex_count, context)
	_validate_indices(arrays, vertex_count, context)


func _validate_attributes(arrays: Array, vertex_count: int, context: String) -> void:
	for attribute_index in range(arrays.size()):
		if attribute_index == Mesh.ARRAY_VERTEX or attribute_index == Mesh.ARRAY_INDEX:
			continue
		var value: Variant = arrays[attribute_index]
		if value == null:
			continue
		_validate_attribute(attribute_index, value, vertex_count, context)


func _validate_attribute(attribute_index: int, value: Variant, vertex_count: int, context: String) -> void:
	var label: String = "%s attribute #%d" % [context, attribute_index]

	if attribute_index == Mesh.ARRAY_NORMAL:
		if not (value is PackedVector3Array):
			_fail("%s: expected PackedVector3Array" % label)
			return
		var normals: PackedVector3Array = value
		if normals.size() == 0:
			return
		if normals.size() != vertex_count:
			_fail("%s: count %d does not match vertex count %d" % [label, normals.size(), vertex_count])
			return
		if not _vector3_array_is_finite(normals):
			_fail("%s: contains non-finite values" % label)

	elif attribute_index == Mesh.ARRAY_TANGENT:
		_validate_float_attribute(value, vertex_count * 4, label)

	elif attribute_index == Mesh.ARRAY_COLOR:
		if not (value is PackedColorArray):
			_fail("%s: expected PackedColorArray" % label)
			return
		var colors: PackedColorArray = value
		if colors.size() == 0:
			return
		if colors.size() != vertex_count:
			_fail("%s: count %d does not match vertex count %d" % [label, colors.size(), vertex_count])
			return
		if not _color_array_is_finite(colors):
			_fail("%s: contains non-finite values" % label)

	elif attribute_index == Mesh.ARRAY_TEX_UV or attribute_index == Mesh.ARRAY_TEX_UV2:
		if not (value is PackedVector2Array):
			_fail("%s: expected PackedVector2Array" % label)
			return
		var uvs: PackedVector2Array = value
		if uvs.size() == 0:
			return
		if uvs.size() != vertex_count:
			_fail("%s: count %d does not match vertex count %d" % [label, uvs.size(), vertex_count])
			return
		if not _vector2_array_is_finite(uvs):
			_fail("%s: contains non-finite values" % label)

	elif attribute_index == Mesh.ARRAY_BONES:
		if value is PackedInt32Array:
			return
		if value is PackedFloat32Array:
			_validate_float_attribute(value, -1, label)
			return
		_fail("%s: expected PackedInt32Array" % label)

	elif attribute_index == Mesh.ARRAY_WEIGHTS:
		_validate_float_attribute(value, -1, label)

	elif attribute_index >= Mesh.ARRAY_CUSTOM0 and attribute_index <= Mesh.ARRAY_CUSTOM3:
		_validate_custom_attribute(value, label)

	else:
		_fail("%s: unexpected attribute index" % label)


func _validate_float_attribute(value: Variant, expected_count: int, label: String) -> void:
	if not (value is PackedFloat32Array):
		_fail("%s: expected PackedFloat32Array" % label)
		return
	var floats: PackedFloat32Array = value
	if floats.size() == 0:
		return
	if expected_count > 0 and floats.size() != expected_count:
		_fail("%s: count %d does not match expected %d" % [label, floats.size(), expected_count])
		return
	if not _float32_array_is_finite(floats):
		_fail("%s: contains non-finite values" % label)


func _validate_custom_attribute(value: Variant, label: String) -> void:
	if value is PackedByteArray:
		return
	if value is PackedFloat32Array:
		var floats: PackedFloat32Array = value
		if not _float32_array_is_finite(floats):
			_fail("%s: contains non-finite values" % label)
		return
	if value is PackedVector2Array:
		var vectors2: PackedVector2Array = value
		if not _vector2_array_is_finite(vectors2):
			_fail("%s: contains non-finite values" % label)
		return
	if value is PackedVector3Array:
		var vectors3: PackedVector3Array = value
		if not _vector3_array_is_finite(vectors3):
			_fail("%s: contains non-finite values" % label)
		return
	if value is PackedColorArray:
		var colors: PackedColorArray = value
		if not _color_array_is_finite(colors):
			_fail("%s: contains non-finite values" % label)
		return
	if value is PackedInt32Array:
		return
	_fail("%s: unsupported custom attribute type" % label)


func _validate_indices(arrays: Array, vertex_count: int, context: String) -> void:
	if arrays.size() <= Mesh.ARRAY_INDEX:
		return
	var value: Variant = arrays[Mesh.ARRAY_INDEX]
	if value == null:
		return
	if not (value is PackedInt32Array):
		_fail("%s: index attribute is not a PackedInt32Array" % context)
		return

	var indices: PackedInt32Array = value
	for i in range(indices.size()):
		var index: int = indices[i]
		if index < 0 or index >= vertex_count:
			_fail("%s: index %d at position %d is outside [0, %d)" % [context, index, i, vertex_count])
			return


func _is_finite_vec3(value: Vector3) -> bool:
	return is_finite(value.x) and is_finite(value.y) and is_finite(value.z)


func _is_finite_vec2(value: Vector2) -> bool:
	return is_finite(value.x) and is_finite(value.y)


func _is_finite_color(value: Color) -> bool:
	return is_finite(value.r) and is_finite(value.g) and is_finite(value.b) and is_finite(value.a)


func _float32_array_is_finite(values: PackedFloat32Array) -> bool:
	for i in range(values.size()):
		var value: float = values[i]
		if not is_finite(value):
			return false
	return true


func _vector2_array_is_finite(values: PackedVector2Array) -> bool:
	for i in range(values.size()):
		var value: Vector2 = values[i]
		if not _is_finite_vec2(value):
			return false
	return true


func _vector3_array_is_finite(values: PackedVector3Array) -> bool:
	for i in range(values.size()):
		var value: Vector3 = values[i]
		if not _is_finite_vec3(value):
			return false
	return true


func _color_array_is_finite(values: PackedColorArray) -> bool:
	for i in range(values.size()):
		var value: Color = values[i]
		if not _is_finite_color(value):
			return false
	return true
