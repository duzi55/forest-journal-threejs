extends SceneTree

const SCENE_PATH := "res://scenes/stump-valley/valley.tscn"
const Survey = preload("res://art/valley.json")
const FieldTexture = preload("res://art/valley_field.res")
const PaintAtlas = preload("res://art/stump_paint.res")
const ContactInk = preload("res://art/valley_contacts.res")
const FIELD_SHADER := "res://shaders/valley.gdshader"
const RIVEN_SHADER := "res://shaders/valley_riven.gdshader"
const BROOK_SHADER := "res://shaders/valley_brook.gdshader"
const LEAVES_SHADER := "res://shaders/valley_leaves.gdshader"
const FIELD_TEXTURE_PATH := "res://art/valley_field.res"
const PAINT_ATLAS_PATH := "res://art/stump_paint.res"
const CONTACT_INK_PATH := "res://art/valley_contacts.res"
const CROWNS_INK_PATH := "res://art/valley_crowns.res"
const SWATCHES_PATH := "res://art/valley_swatches.res"
const TIDE_BRUSH_PATH := "res://gallery/data/textures/brush_4ef3ed0569c350c855ff3325f4fdd079361961d743eae882ced51d4b694261e3.res"
const TUFTS_BRUSH_PATH := "res://gallery/data/textures/brush_9fc326626abfe7c37193fad664ea7cca523679ebcd9d26e0aab588125830d076.res"
const PAPER_BRUSH_PATH := "res://gallery/data/textures/brush_bbf49a1d2227d4c9cde58ec11d790c916e0363101d31b8567dfe9b9460bd87d8.res"
const LOCAL_TIDE_PATH := "res://art/valley_tide.res"
const LOCAL_TUFTS_PATH := "res://art/valley_tufts.res"
const LOCAL_PAPER_PATH := "res://art/valley_paper.res"
const WALK_STEPS := 200
const VERTEX_SAMPLES := 8192
const TEXTURE_SAMPLES := 65536
const VARIATION_EPS := 1e-4

var _checked_meshes := {}
var _checked_textures := {}
var _role2_tiles := 0
var _role3_tiles := 0
var _role5_tiles := 0
var _field_checked := false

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

func _base_rgba8(image: Image) -> PackedByteArray:
	var copy := image.duplicate() as Image
	if copy.is_compressed():
		if copy.decompress() != OK:
			return PackedByteArray()
	copy.clear_mipmaps()
	if copy.get_format() != Image.FORMAT_RGBA8:
		copy.convert(Image.FORMAT_RGBA8)
	return copy.get_data()

func _check_brush(label: String, gallery_path: String, local_path: String) -> bool:
	var gallery := load(gallery_path) as Texture2D
	if not _check(gallery != null, "%s gallery brush is missing: %s" % [label, gallery_path]):
		return false
	var local := load(local_path) as Texture2D
	if not _check(local != null, "%s original local brush is missing: %s" % [label, local_path]):
		return false
	var gallery_image := gallery.get_image()
	var local_image := local.get_image()
	if not _check(gallery_image != null and local_image != null, "%s brush has no image data" % label):
		return false
	var gallery_pixels := _base_rgba8(gallery_image)
	var local_pixels := _base_rgba8(local_image)
	if not _check(gallery_pixels.size() == local_pixels.size(),
			"%s brush %s base RGBA8 size %d differs from %s (%d)" % [label, gallery_path, gallery_pixels.size(), local_path, local_pixels.size()]):
		return false
	if not _check(gallery_pixels == local_pixels,
			"%s brush %s base RGBA8 pixel data differs from %s" % [label, gallery_path, local_path]):
		return false
	return true

func _inspect_texture(texture: Texture2D, label: String) -> bool:
	if _checked_textures.has(label):
		return true
	var image := texture.get_image()
	if not _check(image != null, "%s has no texture image" % label):
		return false
	if image.is_compressed():
		image = image.duplicate() as Image
		var err := image.decompress()
		if not _check(err == OK, "%s texture image could not be decompressed" % label):
			return false
	if image.get_format() != Image.FORMAT_RGBA8:
		image = image.duplicate() as Image
		image.convert(Image.FORMAT_RGBA8)
	var width := image.get_width()
	var height := image.get_height()
	if not _check(width >= 2 and height >= 2, "%s texture is empty (%dx%d)" % [label, width, height]):
		return false
	var pixels := image.get_data()
	if not _check(pixels.size() >= width * height * 4, "%s texture has truncated pixel data" % label):
		return false
	var count := width * height
	var stride := maxi(1, ceili(float(count) / float(TEXTURE_SAMPLES)))
	var low: Array[int] = [255, 255, 255, 255]
	var high: Array[int] = [0, 0, 0, 0]
	for i in range(0, count, stride):
		var k := i * 4
		for channel in 4:
			var value := int(pixels[k + channel])
			low[channel] = mini(low[channel], value)
			high[channel] = maxi(high[channel], value)
	var variation := 0
	for channel in 4:
		variation = maxi(variation, high[channel] - low[channel])
	if not _check(variation > 8, "%s texture data is flat or placeholder" % label):
		return false
	_checked_textures[label] = true
	return true

func _check_texture_parameter(material: ShaderMaterial, parameter: String, expected, path: String) -> bool:
	var value = material.get_shader_parameter(parameter)
	if not _check(value is Texture2D, "%s material is missing texture uniform %s (%s)" % [material.shader.resource_path, parameter, path]):
		return false
	if not _check(value == expected, "uniform %s is not bound to %s" % [parameter, path]):
		return false
	return _inspect_texture(value as Texture2D, path)

func _inspect_custom(mesh: ArrayMesh, label: String, role: int, surface: int, channel: int, vertex_count: int, require_variation := true) -> bool:
	var arrays := mesh.surface_get_arrays(surface)
	var index := Mesh.ARRAY_CUSTOM0 + channel
	var custom = arrays[index] if arrays.size() > index else null
	if not _check(typeof(custom) == TYPE_PACKED_FLOAT32_ARRAY,
			"role %d tile %s surface %d CUSTOM%d is not RGBA floats" % [role, label, surface, channel]):
		return false
	var values: PackedFloat32Array = custom
	if not _check(values.size() == vertex_count * 4,
			"role %d tile %s surface %d CUSTOM%d has %d floats, expected %d RGBA floats" % [role, label, surface, channel, values.size(), vertex_count * 4]):
		return false
	var stride := maxi(1, ceili(float(vertex_count) / float(VERTEX_SAMPLES)))
	var low: Array[float] = [INF, INF, INF, INF]
	var high: Array[float] = [-INF, -INF, -INF, -INF]
	for i in range(0, vertex_count, stride):
		var k := i * 4
		for component in 4:
			var value := values[k + component]
			if not _check(is_finite(value),
					"role %d tile %s surface %d CUSTOM%d has a non-finite value at vertex %d" % [role, label, surface, channel, i]):
				return false
			low[component] = minf(low[component], value)
			high[component] = maxf(high[component], value)
	var varies := false
	for component in 4:
		if high[component] - low[component] > VARIATION_EPS:
			varies = true
	if require_variation and not _check(varies,
			"role %d tile %s surface %d CUSTOM%d does not vary" % [role, label, surface, channel]):
		return false
	return true

func _is_populated_custom(custom) -> bool:
	if custom == null:
		return false
	if typeof(custom) == TYPE_PACKED_FLOAT32_ARRAY:
		var floats: PackedFloat32Array = custom
		return not floats.is_empty()
	if typeof(custom) == TYPE_PACKED_INT32_ARRAY:
		var ints: PackedInt32Array = custom
		return not ints.is_empty()
	if typeof(custom) == TYPE_PACKED_BYTE_ARRAY:
		var bytes: PackedByteArray = custom
		return not bytes.is_empty()
	return true

func _inspect_mesh_custom(mesh: ArrayMesh, label: String, role: int) -> bool:
	var surfaces := mesh.get_surface_count()
	if not _check(surfaces > 0, "role %d tile %s has no surfaces" % [role, label]):
		return false
	for surface in surfaces:
		var arrays := mesh.surface_get_arrays(surface)
		var vertices = arrays[Mesh.ARRAY_VERTEX]
		if not _check(vertices != null and vertices.size() > 0,
				"role %d tile %s surface %d has no vertices" % [role, label, surface]):
			return false
		if role == 5:
			var present := false
			for channel in 4:
				var index := Mesh.ARRAY_CUSTOM0 + channel
				var custom = arrays[index] if arrays.size() > index else null
				if not _is_populated_custom(custom):
					continue
				present = true
				if typeof(custom) == TYPE_PACKED_FLOAT32_ARRAY:
					if not _inspect_custom(mesh, label, role, surface, channel, vertices.size(), false):
						return false
				elif not _check(custom.size() == vertices.size() * 4,
						"role 5 tile %s surface %d CUSTOM%d has %d values, expected %d RGBA vertices" % [label, surface, channel, custom.size(), vertices.size() * 4]):
					return false
			if not _check(present, "role 5 tile %s surface %d has no custom vertex data" % [label, surface]):
				return false
		else:
			var channels := 3 if role == 2 else 2
			for channel in channels:
				if not _inspect_custom(mesh, label, role, surface, channel, vertices.size()):
					return false
	return true

func _active_material(tile: MeshInstance3D, surface: int) -> Material:
	var material := tile.get_surface_override_material(surface)
	if material != null:
		return material
	if tile.material_override != null:
		return tile.material_override
	var mesh := tile.mesh
	if mesh != null:
		return mesh.surface_get_material(surface)
	return null

func _inspect_tile(world, tile: MeshInstance3D, label: String, role: int) -> bool:
	var mesh := tile.mesh as ArrayMesh
	if not _check(mesh != null, "role %d tile %s is not an ArrayMesh" % [role, label]):
		return false
	var expected_shader := RIVEN_SHADER if role == 2 else (BROOK_SHADER if role == 3 else LEAVES_SHADER)
	var surfaces := mesh.get_surface_count()
	if not _check(surfaces > 0, "role %d tile %s has no surfaces" % [role, label]):
		return false
	for surface in surfaces:
		var material := _active_material(tile, surface)
		if not _check(material is ShaderMaterial,
				"role %d tile %s surface %d has no ShaderMaterial" % [role, label, surface]):
			return false
		var shader_material := material as ShaderMaterial
		var shader := shader_material.shader
		if not _check(shader != null and (shader.resource_path == expected_shader or shader == load(expected_shader)),
				"role %d tile %s surface %d uses %s, expected %s" % [role, label, surface, shader.resource_path if shader != null else "<null>", expected_shader]):
			return false
		if not _check(world.paints.has(shader_material),
				"role %d tile %s surface %d material is not registered in paints" % [role, label, surface]):
			return false
		if role == 2:
			if not _check_texture_parameter(shader_material, "field", FieldTexture, FIELD_TEXTURE_PATH):
				return false
			if not _check_texture_parameter(shader_material, "paintAtlas", PaintAtlas, PAINT_ATLAS_PATH):
				return false
		elif role == 3:
			if not _check_texture_parameter(shader_material, "field", FieldTexture, FIELD_TEXTURE_PATH):
				return false
			if not _check_texture_parameter(shader_material, "brush", load(TIDE_BRUSH_PATH), TIDE_BRUSH_PATH):
				return false
			if not _check_texture_parameter(shader_material, "ink", ContactInk, CONTACT_INK_PATH):
				return false
		else:
			if not _check_texture_parameter(shader_material, "field", FieldTexture, FIELD_TEXTURE_PATH):
				return false
			if not _check_texture_parameter(shader_material, "crowns_ink", load(CROWNS_INK_PATH), CROWNS_INK_PATH):
				return false
			if not _check_texture_parameter(shader_material, "swatches", load(SWATCHES_PATH), SWATCHES_PATH):
				return false
	if not _checked_meshes.has(label):
		if not _inspect_mesh_custom(mesh, label, role):
			return false
		_checked_meshes[label] = true
		if role == 2:
			_role2_tiles += 1
		elif role == 3:
			_role3_tiles += 1
		else:
			_role5_tiles += 1
	return true

func _inspect_field_tile(world, tile: MeshInstance3D, label: String) -> bool:
	var mesh := tile.mesh as ArrayMesh
	if not _check(mesh != null, "field tile %s is not an ArrayMesh" % label):
		return false
	var height: float = world.get_viewport().get_visible_rect().size.y
	var surfaces := mesh.get_surface_count()
	if not _check(surfaces > 0, "field tile %s has no surfaces" % label):
		return false
	for surface in surfaces:
		var material := _active_material(tile, surface)
		if not _check(material is ShaderMaterial, "field tile %s surface %d has no ShaderMaterial" % [label, surface]):
			return false
		var shader_material := material as ShaderMaterial
		var shader := shader_material.shader
		if not _check(shader != null and (shader.resource_path == FIELD_SHADER or shader == load(FIELD_SHADER)),
				"field tile %s surface %d uses %s, expected %s" % [label, surface, shader.resource_path if shader != null else "<null>", FIELD_SHADER]):
			return false
		if not _check(world.paints.has(shader_material), "field tile %s surface %d material is not registered in paints" % [label, surface]):
			return false
		if not _check(shader_material.get_shader_parameter("slope_ink") == null, "field material still binds slope_ink"):
			return false
		var output_height = shader_material.get_shader_parameter("output_height")
		if not _check(output_height != null and is_equal_approx(float(output_height), height),
				"field material output_height %s does not match visible viewport height %.2f" % [str(output_height), height]):
			return false
		if not _check_texture_parameter(shader_material, "field", FieldTexture, FIELD_TEXTURE_PATH):
			return false
		if not _check_texture_parameter(shader_material, "tufts", load(TUFTS_BRUSH_PATH), TUFTS_BRUSH_PATH):
			return false
		if not _check_texture_parameter(shader_material, "paper", load(PAPER_BRUSH_PATH), PAPER_BRUSH_PATH):
			return false
	return true

func check() -> void:
	if not _check_brush("valley_tide", TIDE_BRUSH_PATH, LOCAL_TIDE_PATH):
		return
	if not _check_brush("valley_tufts", TUFTS_BRUSH_PATH, LOCAL_TUFTS_PATH):
		return
	if not _check_brush("valley_paper", PAPER_BRUSH_PATH, LOCAL_PAPER_PATH):
		return
	var packed := load(SCENE_PATH) as PackedScene
	if not _check(packed != null, "Missing valley scene"):
		return
	var world = packed.instantiate()
	if not _check(world != null, "Could not instantiate valley scene"):
		return
	root.add_child(world)
	current_scene = world
	world.set_process(false)
	if not _check(not world.blender_stump, "valley_parity expects the default non-Blender role2 path"):
		return
	var landscape := world.get_node_or_null("Landscape") as Node
	if not _check(landscape != null, "Missing Landscape node"):
		return
	var roles := {}
	for entry in Survey.data.tiles:
		roles[str(entry["name"])] = int(entry["role"])
	for step in WALK_STEPS + 1:
		world.set_progress(float(step) / float(WALK_STEPS))
		for child in landscape.get_children():
			if not (child is MeshInstance3D):
				continue
			var tile := child as MeshInstance3D
			var label := String(tile.name)
			if not _check(roles.has(label), "Landscape tile %s is not in the valley survey" % label):
				return
			var role := int(roles[label])
			if role == 2 or role == 3 or role == 5:
				if not _inspect_tile(world, tile, label, role):
					return
			elif not _field_checked:
				if not _inspect_field_tile(world, tile, label):
					return
				_field_checked = true
	if not _check(_role2_tiles > 0, "No default role 2 tile was loaded along the valley route"):
		return
	if not _check(_role3_tiles > 0, "No role 3 tile was loaded along the valley route"):
		return
	if not _check(_role5_tiles > 0, "No role 5 tile was loaded along the valley route"):
		return
	if not _check(_field_checked, "No field-material tile was loaded along the valley route"):
		return
	print("PASS: valley parity role2 tiles=%d role3 tiles=%d role5 tiles=%d" % [_role2_tiles, _role3_tiles, _role5_tiles])
	quit()
