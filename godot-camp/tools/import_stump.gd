extends SceneTree

const GUIDES_PATH: String = "res://.godot/stump-guides.json"
const VALLEY_PATH: String = "res://art/valley.json"
const GIANT_GLB_PATH: String = "res://.godot/giant.glb"
const OUTPUT_PATH: String = "res://art/valley_blender.res"
const MAX_ABS_COORD: float = 100000.0
const MAX_EXTENT: float = 100000.0
const MIN_EXTENT: float = 0.00001


class BuiltSurface:
	var arrays: Array = []
	var aabb: AABB = AABB()
	var vertex_count: int = 0
	var index_count: int = 0

	func _init(p_arrays: Array, p_aabb: AABB, p_vertex_count: int, p_index_count: int) -> void:
		arrays = p_arrays
		aabb = p_aabb
		vertex_count = p_vertex_count
		index_count = p_index_count


func _init() -> void:
	var success: bool = _run()
	if success:
		quit(0)
	else:
		quit(1)


func _run() -> bool:
	var guides: Dictionary = _read_json_object(GUIDES_PATH)
	if guides.is_empty():
		return false

	var origin: Vector3 = _parse_origin(guides.get("origin"))
	if not _is_finite_vec3(origin):
		return false

	var vertex_count: int = _to_nonnegative_int(guides.get("vertexCount"), "vertexCount")
	if vertex_count < 0:
		return false
	var index_count: int = _to_nonnegative_int(guides.get("indexCount"), "indexCount")
	if index_count < 0:
		return false

	var valley: Dictionary = _read_json_object(VALLEY_PATH)
	if valley.is_empty():
		return false
	var tile_name: String = _find_role2_tile_name(valley)
	if tile_name.is_empty():
		return false

	var source_path: String = "res://art/%s.res" % tile_name
	if not ResourceLoader.exists(source_path):
		_fail("Missing source mesh: " + source_path)
		return false
	var source_resource: Resource = load(source_path)
	if source_resource == null:
		_fail("Failed to load source mesh: " + source_path)
		return false
	var source_mesh: ArrayMesh = source_resource as ArrayMesh
	if source_mesh == null:
		_fail("Source resource is not an ArrayMesh: " + source_path)
		return false
	if source_mesh.get_surface_count() < 1:
		_fail("Source ArrayMesh has no surfaces: " + source_path)
		return false

	var logs: BuiltSurface = _build_logs_surface(source_mesh, vertex_count, index_count)
	if logs == null:
		return false
	var giant: BuiltSurface = _build_giant_surface(origin)
	if giant == null:
		return false

	var total_aabb: AABB = logs.aabb.merge(giant.aabb)
	if not _validate_plausible_aabb("Combined mesh", total_aabb):
		return false

	var out_mesh: ArrayMesh = ArrayMesh.new()
	out_mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, logs.arrays)
	if out_mesh.get_surface_count() != 1:
		_fail("Failed to add logs/snags surface to output mesh")
		return false
	out_mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, giant.arrays)
	if out_mesh.get_surface_count() != 2:
		_fail("Failed to add giant surface to output mesh")
		return false

	var paint_path: String = "res://.godot/stump-paint.png"
	var paint_image: Image = Image.load_from_file(paint_path)
	if paint_image == null:
		_fail("Failed to load paint atlas: " + paint_path)
		return false
	if paint_image.get_width() != 1024 or paint_image.get_height() != 1024:
		_fail("Paint atlas must be 1024x1024, got %dx%d" % [paint_image.get_width(), paint_image.get_height()])
		return false
	paint_image.convert(Image.FORMAT_RGB8)
	paint_image.flip_y()
	paint_image.generate_mipmaps()
	var paint_texture: ImageTexture = ImageTexture.create_from_image(paint_image)
	var paint_save_err: int = ResourceSaver.save(paint_texture, "res://art/stump_paint.res", ResourceSaver.FLAG_COMPRESS)
	if paint_save_err != OK:
		_fail("Failed to save res://art/stump_paint.res: %s" % error_string(paint_save_err))
		return false

	var save_err: int = ResourceSaver.save(out_mesh, OUTPUT_PATH, ResourceSaver.FLAG_COMPRESS)
	if save_err != OK:
		_fail("Failed to save %s: %s" % [OUTPUT_PATH, error_string(save_err)])
		return false

	print("Surface 0 (logs/snags): vertices=%d indices=%d AABB=%s" % [logs.vertex_count, logs.index_count, _format_aabb(logs.aabb)])
	print("Surface 1 (giant): vertices=%d indices=%d AABB=%s" % [giant.vertex_count, giant.index_count, _format_aabb(giant.aabb)])
	print("Combined: vertices=%d indices=%d AABB=%s" % [logs.vertex_count + giant.vertex_count, logs.index_count + giant.index_count, _format_aabb(total_aabb)])
	print("Saved compressed mesh: " + OUTPUT_PATH)
	return true


func _read_json_object(path: String) -> Dictionary:
	if not FileAccess.file_exists(path):
		_fail("Missing file: " + path)
		return {}
	var file: FileAccess = FileAccess.open(path, FileAccess.READ)
	if file == null:
		_fail("Unable to open file: " + path)
		return {}
	var text: String = file.get_as_text()
	file.close()

	var parser: JSON = JSON.new()
	var parse_err: int = parser.parse(text)
	if parse_err != OK:
		_fail("JSON parse error in %s at line %d: %s" % [path, parser.get_error_line(), parser.get_error_message()])
		return {}
	var data: Variant = parser.data
	if typeof(data) != TYPE_DICTIONARY:
		_fail("Expected JSON object at root of " + path)
		return {}
	var result: Dictionary = data
	if result.is_empty():
		_fail("JSON object is empty: " + path)
		return {}
	return result


func _parse_origin(value: Variant) -> Vector3:
	if typeof(value) != TYPE_ARRAY:
		_fail("stump-guides.json 'origin' must be an array of 3 numbers")
		return Vector3(INF, INF, INF)
	var arr: Array = value
	if arr.size() != 3:
		_fail("stump-guides.json 'origin' must contain exactly 3 entries")
		return Vector3(INF, INF, INF)

	var x: float = _to_finite_float(arr[0], "origin[0]")
	if not is_finite(x):
		return Vector3(INF, INF, INF)
	var y: float = _to_finite_float(arr[1], "origin[1]")
	if not is_finite(y):
		return Vector3(INF, INF, INF)
	var z: float = _to_finite_float(arr[2], "origin[2]")
	if not is_finite(z):
		return Vector3(INF, INF, INF)
	return Vector3(x, y, z)


func _to_finite_float(value: Variant, label: String) -> float:
	var value_type: int = typeof(value)
	if value_type != TYPE_INT and value_type != TYPE_FLOAT:
		_fail("%s must be a number" % label)
		return NAN
	var f: float = float(value)
	if not is_finite(f):
		_fail("%s must be finite" % label)
		return NAN
	return f


func _to_nonnegative_int(value: Variant, label: String) -> int:
	var value_type: int = typeof(value)
	if value_type == TYPE_INT:
		var int_value: int = int(value)
		if int_value < 0:
			_fail("%s must be non-negative" % label)
			return -1
		return int_value
	if value_type == TYPE_FLOAT:
		var f: float = float(value)
		if not is_finite(f) or f < 0.0 or f > 2147483647.0:
			_fail("%s must be a finite non-negative integer" % label)
			return -1
		var int_value: int = int(f)
		if float(int_value) != f:
			_fail("%s must be an integer" % label)
			return -1
		return int_value
	_fail("%s must be an integer" % label)
	return -1


func _is_role_two(value: Variant) -> bool:
	var value_type: int = typeof(value)
	if value_type == TYPE_INT:
		var int_value: int = int(value)
		return int_value == 2
	if value_type == TYPE_FLOAT:
		var float_value: float = float(value)
		return is_finite(float_value) and float_value == 2.0
	return false


func _find_role2_tile_name(valley_data: Dictionary) -> String:
	var tiles_value: Variant = valley_data.get("tiles")
	var matches: PackedStringArray = PackedStringArray()

	if typeof(tiles_value) == TYPE_ARRAY:
		var tiles: Array = tiles_value
		for index in range(tiles.size()):
			var entry_value: Variant = tiles[index]
			if typeof(entry_value) != TYPE_DICTIONARY:
				continue
			var entry: Dictionary = entry_value
			if not _is_role_two(entry.get("role")):
				continue
			var name_value: Variant = entry.get("name")
			if typeof(name_value) != TYPE_STRING:
				_fail("valley.json tiles[%d] role 2 entry is missing a string 'name'" % index)
				return ""
			var tile_name: String = str(name_value)
			if tile_name.is_empty():
				_fail("valley.json tiles[%d] role 2 entry has an empty name" % index)
				return ""
			matches.append(tile_name)
	elif typeof(tiles_value) == TYPE_DICTIONARY:
		var tiles_dict: Dictionary = tiles_value
		var keys: Array = tiles_dict.keys()
		for key_value in keys:
			var entry_value: Variant = tiles_dict[key_value]
			var name_value: Variant = null
			var is_match: bool = false
			if typeof(entry_value) == TYPE_DICTIONARY:
				var entry: Dictionary = entry_value
				if _is_role_two(entry.get("role")):
					is_match = true
					name_value = entry.get("name", key_value)
			elif _is_role_two(entry_value):
				is_match = true
				name_value = key_value
			if not is_match:
				continue
			if typeof(name_value) != TYPE_STRING:
				_fail("valley.json role 2 tile entry is missing a string name")
				return ""
			var tile_name: String = str(name_value)
			if tile_name.is_empty():
				_fail("valley.json role 2 tile entry has an empty name")
				return ""
			matches.append(tile_name)
	else:
		_fail("valley.json 'tiles' must be an array or object")
		return ""

	if matches.size() != 1:
		_fail("Expected exactly one role 2 tile in valley.json, found %d" % matches.size())
		return ""
	var result: String = matches[0]
	return result


func _build_logs_surface(source_mesh: ArrayMesh, vertex_count: int, index_count: int) -> BuiltSurface:
	if source_mesh.surface_get_primitive_type(0) != Mesh.PRIMITIVE_TRIANGLES:
		_fail("Source mesh surface 0 is not a triangle surface")
		return null
	var src_arrays: Array = source_mesh.surface_get_arrays(0)
	if src_arrays.size() <= Mesh.ARRAY_INDEX:
		_fail("Source mesh surface 0 has incomplete arrays")
		return null

	var vertex_value: Variant = src_arrays[Mesh.ARRAY_VERTEX]
	var normal_value: Variant = src_arrays[Mesh.ARRAY_NORMAL]
	var uv_value: Variant = src_arrays[Mesh.ARRAY_TEX_UV]
	var uv2_value: Variant = src_arrays[Mesh.ARRAY_TEX_UV2]
	var index_value: Variant = src_arrays[Mesh.ARRAY_INDEX]

	if typeof(vertex_value) != TYPE_PACKED_VECTOR3_ARRAY:
		_fail("Source surface 0 has no valid vertex array")
		return null
	if typeof(normal_value) != TYPE_PACKED_VECTOR3_ARRAY:
		_fail("Source surface 0 has no valid normal array")
		return null
	if typeof(uv_value) != TYPE_PACKED_VECTOR2_ARRAY:
		_fail("Source surface 0 has no valid UV array")
		return null
	if typeof(uv2_value) != TYPE_PACKED_VECTOR2_ARRAY:
		_fail("Source surface 0 has no valid UV2 array")
		return null
	if typeof(index_value) != TYPE_PACKED_INT32_ARRAY:
		_fail("Source surface 0 has no valid index array")
		return null

	var src_vertices: PackedVector3Array = vertex_value
	var src_normals: PackedVector3Array = normal_value
	var src_uv: PackedVector2Array = uv_value
	var src_uv2: PackedVector2Array = uv2_value
	var src_indices: PackedInt32Array = index_value

	var total_vertices: int = src_vertices.size()
	if total_vertices == 0:
		_fail("Source surface 0 vertex array is empty")
		return null
	if src_normals.size() != total_vertices:
		_fail("Source normal count (%d) does not match vertex count (%d)" % [src_normals.size(), total_vertices])
		return null
	if src_uv.size() != total_vertices:
		_fail("Source UV count (%d) does not match vertex count (%d)" % [src_uv.size(), total_vertices])
		return null
	if src_uv2.size() != total_vertices:
		_fail("Source UV2 count (%d) does not match vertex count (%d)" % [src_uv2.size(), total_vertices])
		return null

	if vertex_count > total_vertices:
		_fail("vertexCount %d exceeds source vertex count %d" % [vertex_count, total_vertices])
		return null
	var retained_vertex_count: int = total_vertices - vertex_count
	if retained_vertex_count <= 0:
		_fail("No retained logs/snags vertices after removing vertexCount=%d from %d" % [vertex_count, total_vertices])
		return null

	var total_indices: int = src_indices.size()
	if total_indices == 0:
		_fail("Source surface 0 index array is empty")
		return null
	if index_count > total_indices:
		_fail("indexCount %d exceeds source index count %d" % [index_count, total_indices])
		return null
	var retained_index_count: int = total_indices - index_count
	if retained_index_count <= 0:
		_fail("No retained logs/snags indices after removing indexCount=%d from %d" % [index_count, total_indices])
		return null
	if total_indices % 3 != 0:
		_fail("Source index count (%d) is not divisible by 3" % total_indices)
		return null
	if index_count % 3 != 0:
		_fail("Hero indexCount (%d) is not divisible by 3" % index_count)
		return null
	if retained_index_count % 3 != 0:
		_fail("Retained index count (%d) is not divisible by 3" % retained_index_count)
		return null

	for i in range(index_count):
		var idx: int = src_indices[i]
		if idx < 0 or idx >= vertex_count:
			_fail("Removed hero index %d at position %d is outside hero vertex range [0, %d)" % [idx, i, vertex_count])
			return null

	var logs_indices: PackedInt32Array = PackedInt32Array()
	logs_indices.resize(retained_index_count)
	for j in range(retained_index_count):
		var src_pos: int = index_count + j
		var idx: int = src_indices[src_pos]
		if idx < vertex_count or idx >= total_vertices:
			_fail("Retained index %d at position %d is outside retained vertex range [%d, %d)" % [idx, src_pos, vertex_count, total_vertices])
			return null
		var mapped: int = idx - vertex_count
		if mapped < 0 or mapped >= retained_vertex_count:
			_fail("Mapped retained index %d is outside [0, %d)" % [mapped, retained_vertex_count])
			return null
		logs_indices[j] = mapped

	var logs_vertices: PackedVector3Array = src_vertices.slice(vertex_count)
	var logs_normals: PackedVector3Array = src_normals.slice(vertex_count)
	var logs_uv: PackedVector2Array = src_uv.slice(vertex_count)
	var logs_uv2: PackedVector2Array = src_uv2.slice(vertex_count)
	if logs_vertices.size() != retained_vertex_count:
		_fail("Sliced vertex array size mismatch")
		return null
	if logs_normals.size() != retained_vertex_count:
		_fail("Sliced normal array size mismatch")
		return null
	if logs_uv.size() != retained_vertex_count:
		_fail("Sliced UV array size mismatch")
		return null
	if logs_uv2.size() != retained_vertex_count:
		_fail("Sliced UV2 array size mismatch")
		return null

	for i in range(retained_vertex_count):
		var v: Vector3 = logs_vertices[i]
		if not _is_finite_vec3(v):
			_fail("Non-finite retained vertex at index %d" % i)
			return null
		var n: Vector3 = logs_normals[i]
		if not _is_finite_vec3(n):
			_fail("Non-finite retained normal at index %d" % i)
			return null
		var uv: Vector2 = logs_uv[i]
		if not _is_finite_vec2(uv):
			_fail("Non-finite retained UV at index %d" % i)
			return null
		var uv2: Vector2 = logs_uv2[i]
		if not _is_finite_vec2(uv2):
			_fail("Non-finite retained UV2 at index %d" % i)
			return null

	var aabb: AABB = _compute_aabb(logs_vertices)
	if not _validate_plausible_aabb("Logs/snags surface", aabb):
		return null

	var arrays: Array = []
	arrays.resize(Mesh.ARRAY_MAX)
	arrays[Mesh.ARRAY_VERTEX] = logs_vertices
	arrays[Mesh.ARRAY_NORMAL] = logs_normals
	arrays[Mesh.ARRAY_TEX_UV] = logs_uv
	arrays[Mesh.ARRAY_TEX_UV2] = logs_uv2
	arrays[Mesh.ARRAY_INDEX] = logs_indices
	return BuiltSurface.new(arrays, aabb, retained_vertex_count, retained_index_count)


func _build_giant_surface(origin: Vector3) -> BuiltSurface:
	var scene: Node = null
	if not FileAccess.file_exists(GIANT_GLB_PATH):
		return _giant_fail(scene, "Missing giant glb: " + GIANT_GLB_PATH)

	var gltf_doc: GLTFDocument = GLTFDocument.new()
	var gltf_state: GLTFState = GLTFState.new()
	var append_err: int = gltf_doc.append_from_file(GIANT_GLB_PATH, gltf_state)
	if append_err != OK:
		return _giant_fail(scene, "GLTF append failed for %s: %s" % [GIANT_GLB_PATH, error_string(append_err)])

	scene = gltf_doc.generate_scene(gltf_state)
	if scene == null:
		return _giant_fail(scene, "GLTF generate_scene returned null for " + GIANT_GLB_PATH)

	var mesh_instance: MeshInstance3D = _find_first_mesh_instance(scene)
	if mesh_instance == null:
		return _giant_fail(scene, "giant.glb has no MeshInstance3D")
	var mesh_resource: Mesh = mesh_instance.mesh
	if mesh_resource == null:
		return _giant_fail(scene, "First MeshInstance3D in giant.glb has no mesh")
	if mesh_resource.get_surface_count() < 1:
		return _giant_fail(scene, "First mesh in giant.glb has no surfaces")
	if mesh_resource.surface_get_primitive_type(0) != Mesh.PRIMITIVE_TRIANGLES:
		return _giant_fail(scene, "giant.glb surface 0 is not a triangle surface")

	var src_arrays: Array = mesh_resource.surface_get_arrays(0)
	if src_arrays.size() <= Mesh.ARRAY_INDEX:
		return _giant_fail(scene, "giant.glb surface 0 has incomplete arrays")

	var vertex_value: Variant = src_arrays[Mesh.ARRAY_VERTEX]
	var normal_value: Variant = src_arrays[Mesh.ARRAY_NORMAL]
	var uv_value: Variant = src_arrays[Mesh.ARRAY_TEX_UV]
	var color_value: Variant = src_arrays[Mesh.ARRAY_COLOR]
	var index_value: Variant = src_arrays[Mesh.ARRAY_INDEX]

	if typeof(vertex_value) != TYPE_PACKED_VECTOR3_ARRAY:
		return _giant_fail(scene, "giant.glb has no valid position array")
	if typeof(normal_value) != TYPE_PACKED_VECTOR3_ARRAY:
		return _giant_fail(scene, "giant.glb has no valid normal array")
	if typeof(uv_value) != TYPE_PACKED_VECTOR2_ARRAY:
		return _giant_fail(scene, "giant.glb has no valid UV array")
	if typeof(color_value) != TYPE_PACKED_COLOR_ARRAY:
		return _giant_fail(scene, "giant.glb has no valid color array")
	if typeof(index_value) != TYPE_PACKED_INT32_ARRAY:
		return _giant_fail(scene, "giant.glb has no valid index array")

	var src_vertices: PackedVector3Array = vertex_value
	var src_normals: PackedVector3Array = normal_value
	var src_uv: PackedVector2Array = uv_value
	var src_color: PackedColorArray = color_value
	var src_indices: PackedInt32Array = index_value

	var node_transform: Transform3D = _node_transform_to_root(mesh_instance)
	if not _is_finite_transform(node_transform):
		return _giant_fail(scene, "giant.glb node transform is not finite")
	var det: float = node_transform.basis.determinant()
	if not is_finite(det) or absf(det) <= 1e-12:
		return _giant_fail(scene, "giant.glb node transform basis is singular")
	var normal_basis: Basis = node_transform.basis.inverse().transposed()
	if not _is_finite_basis(normal_basis):
		return _giant_fail(scene, "giant.glb normal transform is not finite")

	scene.free()
	scene = null

	var vertex_count: int = src_vertices.size()
	if vertex_count == 0:
		return _giant_fail(scene, "giant.glb position array is empty")
	if src_normals.size() != vertex_count:
		return _giant_fail(scene, "giant.glb normal count (%d) does not match vertex count (%d)" % [src_normals.size(), vertex_count])
	if src_uv.size() != vertex_count:
		return _giant_fail(scene, "giant.glb UV count (%d) does not match vertex count (%d)" % [src_uv.size(), vertex_count])
	if src_color.size() != vertex_count:
		return _giant_fail(scene, "giant.glb color count (%d) does not match vertex count (%d)" % [src_color.size(), vertex_count])

	var index_count: int = src_indices.size()
	if index_count == 0:
		return _giant_fail(scene, "giant.glb index array is empty")
	if index_count % 3 != 0:
		return _giant_fail(scene, "giant.glb index count (%d) is not divisible by 3" % index_count)

	var out_indices: PackedInt32Array = PackedInt32Array()
	out_indices.resize(index_count)
	for i in range(index_count):
		var idx: int = src_indices[i]
		if idx < 0 or idx >= vertex_count:
			return _giant_fail(scene, "giant.glb index %d at position %d is outside [0, %d)" % [idx, i, vertex_count])
		out_indices[i] = idx

	var out_vertices: PackedVector3Array = PackedVector3Array()
	out_vertices.resize(vertex_count)
	var out_normals: PackedVector3Array = PackedVector3Array()
	out_normals.resize(vertex_count)
	for i in range(vertex_count):
		var local_pos: Vector3 = src_vertices[i]
		if not _is_finite_vec3(local_pos):
			return _giant_fail(scene, "giant.glb position %d is not finite" % i)
		var world_pos: Vector3 = origin + (node_transform * local_pos)
		if not _is_finite_vec3(world_pos):
			return _giant_fail(scene, "giant.glb transformed position %d is not finite" % i)
		out_vertices[i] = world_pos

		var local_normal: Vector3 = src_normals[i]
		if not _is_finite_vec3(local_normal):
			return _giant_fail(scene, "giant.glb normal %d is not finite" % i)
		var world_normal: Vector3 = normal_basis * local_normal
		if not _is_finite_vec3(world_normal):
			return _giant_fail(scene, "giant.glb transformed normal %d is not finite" % i)
		var normal_len: float = world_normal.length()
		if not is_finite(normal_len) or normal_len <= 1e-8:
			return _giant_fail(scene, "giant.glb normal %d has near-zero length" % i)
		out_normals[i] = world_normal / normal_len

		var uv: Vector2 = src_uv[i]
		if not _is_finite_vec2(uv):
			return _giant_fail(scene, "giant.glb UV %d is not finite" % i)
		var color: Color = src_color[i]
		if not _is_finite_color(color):
			return _giant_fail(scene, "giant.glb color %d is not finite" % i)

	var aabb: AABB = _compute_aabb(out_vertices)
	if not _validate_plausible_aabb("Giant surface", aabb):
		return null

	var arrays: Array = []
	arrays.resize(Mesh.ARRAY_MAX)
	arrays[Mesh.ARRAY_VERTEX] = out_vertices
	arrays[Mesh.ARRAY_NORMAL] = out_normals
	arrays[Mesh.ARRAY_TEX_UV] = src_uv
	arrays[Mesh.ARRAY_COLOR] = src_color
	var out_uv2: PackedVector2Array = PackedVector2Array()
	out_uv2.resize(vertex_count)
	for i in range(vertex_count):
		out_uv2[i] = Vector2(2.0, src_color[i].g)
	arrays[Mesh.ARRAY_TEX_UV2] = out_uv2
	arrays[Mesh.ARRAY_INDEX] = out_indices
	return BuiltSurface.new(arrays, aabb, vertex_count, index_count)


func _giant_fail(scene: Node, message: String) -> BuiltSurface:
	if scene != null and is_instance_valid(scene):
		scene.free()
	_fail(message)
	return null


func _find_first_mesh_instance(root: Node) -> MeshInstance3D:
	if root is MeshInstance3D:
		return root as MeshInstance3D
	var child_count: int = root.get_child_count()
	for i in range(child_count):
		var child: Node = root.get_child(i)
		var found: MeshInstance3D = _find_first_mesh_instance(child)
		if found != null:
			return found
	return null


func _node_transform_to_root(node: Node) -> Transform3D:
	var combined: Transform3D = Transform3D.IDENTITY
	var current: Node = node
	while current != null:
		if current is Node3D:
			var node_3d: Node3D = current as Node3D
			combined = node_3d.transform * combined
		current = current.get_parent()
	return combined


func _compute_aabb(vertices: PackedVector3Array) -> AABB:
	var first: Vector3 = vertices[0]
	var min_v: Vector3 = first
	var max_v: Vector3 = first
	for i in range(1, vertices.size()):
		var v: Vector3 = vertices[i]
		min_v.x = minf(min_v.x, v.x)
		min_v.y = minf(min_v.y, v.y)
		min_v.z = minf(min_v.z, v.z)
		max_v.x = maxf(max_v.x, v.x)
		max_v.y = maxf(max_v.y, v.y)
		max_v.z = maxf(max_v.z, v.z)
	return AABB(min_v, max_v - min_v)


func _validate_plausible_aabb(label: String, aabb: AABB) -> bool:
	var pos: Vector3 = aabb.position
	var size: Vector3 = aabb.size
	if not _is_finite_vec3(pos) or not _is_finite_vec3(size):
		_fail("%s AABB is not finite" % label)
		return false
	if size.x < 0.0 or size.y < 0.0 or size.z < 0.0:
		_fail("%s AABB has a negative size" % label)
		return false
	var end: Vector3 = pos + size
	if not _is_finite_vec3(end):
		_fail("%s AABB endpoint is not finite" % label)
		return false

	var max_abs: float = maxf(maxf(absf(pos.x), absf(pos.y)), absf(pos.z))
	var end_abs: float = maxf(maxf(absf(end.x), absf(end.y)), absf(end.z))
	max_abs = maxf(max_abs, end_abs)
	if max_abs > MAX_ABS_COORD:
		_fail("%s AABB extends beyond plausible world bounds (max |coord| %.3f > %.3f)" % [label, max_abs, MAX_ABS_COORD])
		return false

	var max_extent: float = maxf(size.x, maxf(size.y, size.z))
	if max_extent > MAX_EXTENT:
		_fail("%s AABB extent is implausibly large (%.3f > %.3f)" % [label, max_extent, MAX_EXTENT])
		return false
	if max_extent < MIN_EXTENT:
		_fail("%s AABB extent is implausibly small (%.6f < %.6f)" % [label, max_extent, MIN_EXTENT])
		return false
	return true


func _is_finite_vec2(v: Vector2) -> bool:
	return is_finite(v.x) and is_finite(v.y)


func _is_finite_vec3(v: Vector3) -> bool:
	return is_finite(v.x) and is_finite(v.y) and is_finite(v.z)


func _is_finite_color(c: Color) -> bool:
	return is_finite(c.r) and is_finite(c.g) and is_finite(c.b) and is_finite(c.a)


func _is_finite_basis(b: Basis) -> bool:
	return _is_finite_vec3(b.x) and _is_finite_vec3(b.y) and _is_finite_vec3(b.z)


func _is_finite_transform(t: Transform3D) -> bool:
	return _is_finite_basis(t.basis) and _is_finite_vec3(t.origin)


func _format_aabb(aabb: AABB) -> String:
	var p: Vector3 = aabb.position
	var s: Vector3 = aabb.size
	return "position=(%.4f, %.4f, %.4f) size=(%.4f, %.4f, %.4f)" % [p.x, p.y, p.z, s.x, s.y, s.z]


func _fail(message: String) -> void:
	push_error(message)
	quit(1)
