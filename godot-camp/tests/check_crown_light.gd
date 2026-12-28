extends SceneTree

const CrownLight = preload("res://gallery/crown_light.gd")
const SUN_BASE := Vector3(-0.68604, 0.71945, 0.10838)
const TREES := ["tree.apple-ink", "tree.larch-ink"]

func _init() -> void:
	var failed := false
	for id in TREES:
		var path: String = "res://gallery/data/assets/" + str(id) + ".scn"
		if not ResourceLoader.exists(path):
			push_error("crown light check: missing " + path)
			failed = true
			continue
		var resource = load(path)
		if not (resource is PackedScene):
			push_error("crown light check: not a packed scene " + path)
			failed = true
			continue
		var tree = (resource as PackedScene).instantiate()
		if not (tree is Node3D):
			push_error("crown light check: root is not Node3D " + id)
			if tree != null:
				tree.free()
			failed = true
			continue
		CrownLight.apply(tree as Node3D, SUN_BASE)
		if not _check_tree(id, tree as Node3D):
			failed = true
		tree.free()
	print("crown light check: ", "FAIL" if failed else "OK")
	quit(1 if failed else 0)

func _check_tree(id: String, tree: Node3D) -> bool:
	var ok := true
	var instances: Array = []
	_collect_meshes(tree, instances)
	var materials := 0
	var leaf_quads := 0
	var bright := 0
	var shaded := 0
	var min_lit := 1.0
	var max_lit := 0.0
	var sum_lit := 0.0
	for value in instances:
		var instance := value as MeshInstance3D
		var mesh := instance.mesh
		if mesh == null:
			continue
		for surface_index in mesh.get_surface_count():
			var active = instance.get_active_material(surface_index)
			if not (active is ShaderMaterial):
				continue
			var material := active as ShaderMaterial
			var shader := material.shader
			if shader == null:
				continue
			if not (shader.resource_path.ends_with("sprays.gdshader") or shader.code.contains("study_leaf")):
				continue
			materials += 1
			if material.get_shader_parameter("crown_light_on") != true:
				push_error("crown light check: crown_light_on not set on " + id)
				ok = false
			var texture = material.get_shader_parameter("crown_light")
			if not (texture is ImageTexture):
				push_error("crown light check: missing crown texture on " + id)
				ok = false
				continue
			var image := (texture as ImageTexture).get_image()
			var arrays := mesh.surface_get_arrays(surface_index)
			var vertices = arrays[Mesh.ARRAY_VERTEX]
			var flags = arrays[Mesh.ARRAY_CUSTOM3]
			if vertices == null or flags == null:
				continue
			var quads: int = vertices.size() >> 2
			var expected_height := maxi(1, (quads + 255) >> 8)
			var width := 0
			var height := 0
			var format := -1
			var bytes := PackedByteArray()
			if image != null:
				width = image.get_width()
				height = image.get_height()
				format = image.get_format()
				bytes = image.get_data()
			else:
				var stored_bytes = material.get_meta("crown_light_bytes", PackedByteArray())
				if stored_bytes is PackedByteArray:
					bytes = stored_bytes
				width = int(material.get_meta("crown_light_width", 0))
				height = int(material.get_meta("crown_light_height", 0))
				format = int(material.get_meta("crown_light_format", -1))
			if width != 256 or height != expected_height or format != Image.FORMAT_R8 or bytes.size() < width * height:
				push_error("crown light check: invalid texture shape/format on " + str(id))
				ok = false
				continue
			for quad in quads:
				var bits := int(floor(float(flags[quad * 16 + 3]) + 0.5))
				if (bits & 1) == 0:
					continue
				leaf_quads += 1
				var lit := float(bytes[quad]) / 255.0
				min_lit = minf(min_lit, lit)
				max_lit = maxf(max_lit, lit)
				sum_lit += lit
				if lit > 0.95:
					bright += 1
				if lit < 0.85:
					shaded += 1
	if materials == 0 or leaf_quads == 0:
		push_error("crown light check: no foliage surfaces found on " + id)
		ok = false
	if bright == 0 or shaded == 0:
		push_error("crown light check: expected both lit and shaded foliage on " + id)
		ok = false
	var mean := sum_lit / float(maxi(1, leaf_quads))
	print("crown light %s: materials=%d leaves=%d lit=%d shaded=%d min=%.3f mean=%.3f max=%.3f" % [id, materials, leaf_quads, bright, shaded, min_lit, mean, max_lit])
	return ok

func _collect_meshes(node: Node, result: Array) -> void:
	if node is MeshInstance3D:
		result.append(node)
	for child in node.get_children():
		_collect_meshes(child, result)
