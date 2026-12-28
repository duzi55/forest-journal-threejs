extends SceneTree

# Convert the temporary gallery batches into compressed native scenes.
const STAGE := "res://.godot/gallery/"
const MANIFEST := "res://.godot/gallery/manifest.json"
const CATALOG := "res://art/catalog.json"
const ASSETS := "res://gallery/data/assets/"
const TEXTURES := "res://gallery/data/textures/"
const AUDIO := "res://gallery/data/audio/"
const INDEX := "res://gallery/data/index.json"
const SUN := Vector3(-0.85, 0.68, 0.25)
const BOULDER_SOURCE := "res://tools/gallery/source/boulder.glb"

var _failed := false
var _shaders: Dictionary = {}
var _brushes: Dictionary = {}
var _catalog_assets: Dictionary = {}

func _init():
	var ok := _run()
	quit(0 if ok else 1)

func _fail(message: String) -> bool:
	if not _failed:
		_failed = true
		push_error("gallery bake: " + message)
	return false

func _read_json(path: String):
	if not FileAccess.file_exists(path):
		return null
	var text := FileAccess.get_file_as_string(path)
	if text.is_empty():
		return null
	return JSON.parse_string(text)

func _mkdir(path: String) -> bool:
	var err := DirAccess.make_dir_recursive_absolute(path)
	if err != OK and err != ERR_ALREADY_EXISTS:
		return _fail("cannot create " + path + ": " + error_string(err))
	return true

func _bytes(file: FileAccess, total: int, entry, label: String):
	if not (entry is Dictionary):
		_fail("missing " + label)
		return null
	var offset := int(entry.get("offset", -1))
	var length := int(entry.get("length", -1))
	if offset < 0 or length < 0 or offset + length > total:
		_fail("invalid byte range for " + label)
		return null
	file.seek(offset)
	return file.get_buffer(length)

func _run() -> bool:
	for dir in [ASSETS, TEXTURES, AUDIO]:
		if not _mkdir(dir):
			return false
	var manifest = _read_json(MANIFEST)
	if not (manifest is Dictionary) or int(manifest.get("schema", 0)) != 1:
		return _fail("missing or unsupported manifest; run export.mjs first")
	var catalog = _read_json(CATALOG)
	if not (catalog is Dictionary) or not (catalog.get("assets") is Dictionary):
		return _fail("missing or invalid catalog.json")
	var catalog_assets: Dictionary = catalog["assets"]
	_catalog_assets = catalog_assets
	if not (manifest.get("assets") is Dictionary) or not (manifest.get("textures") is Dictionary):
		return _fail("manifest is missing assets or textures")
	var staged: Dictionary = manifest["assets"]
	var textures: Dictionary = manifest["textures"]
	var full := bool(manifest.get("full", false))
	var dirty: Array = []
	if full:
		dirty = staged.keys()
		dirty.sort()
	else:
		for value in manifest.get("dirty", []):
			var id := str(value)
			if not dirty.has(id):
				dirty.append(id)
	var index: Dictionary
	if full:
		index = {"schema": 1, "assets": {}, "audio": {}}
	else:
		var existing = _read_json(INDEX)
		if existing is Dictionary and int(existing.get("schema", 0)) == 1:
			index = existing
			if not (index.get("assets") is Dictionary):
				index["assets"] = {}
			if not (index.get("audio") is Dictionary):
				index["audio"] = {}
		else:
			index = {"schema": 1, "assets": {}, "audio": {}}
	var sun := SUN.normalized()
	for value in dirty:
		var id := str(value)
		if not staged.has(id):
			return _fail("manifest has no staged asset " + id)
		var entry = _bake_asset(id, staged[id], textures, sun)
		if _failed or not (entry is Dictionary):
			return false
		index["assets"][id] = entry
		print("gallery baked ", id)
	if full and not _bake_audio(index):
		return false
	if not _write_index(index):
		return false
	manifest["dirty"] = []
	manifest["full"] = false
	var mf := FileAccess.open(MANIFEST, FileAccess.WRITE)
	if mf != null:
		mf.store_string(JSON.stringify(manifest, "\t") + "\n")
		mf.close()
	else:
		push_warning("gallery bake: could not clear dirty list in staging manifest")
	print("gallery bake complete: ", dirty.size(), " asset(s)")
	return true

func _aabb(value) -> AABB:
	if not (value is Array) or value.size() != 6:
		_fail("invalid bounds")
		return AABB()
	for number in value:
		if not (number is int or number is float) or not is_finite(float(number)):
			_fail("non-finite bounds")
			return AABB()
	var lo := Vector3(float(value[0]), float(value[1]), float(value[2]))
	var hi := Vector3(float(value[3]), float(value[4]), float(value[5]))
	if hi.x < lo.x or hi.y < lo.y or hi.z < lo.z:
		_fail("reversed bounds")
		return AABB()
	return AABB(lo, hi - lo)

func _shader(kind: String) -> Shader:
	if _shaders.has(kind):
		var cached: Shader = _shaders[kind]
		return cached
	var path := "res://gallery/" + kind + ".gdshader"
	if not FileAccess.file_exists(path):
		_fail("missing shader " + path)
		return null
	var resource = load(path)
	if not (resource is Shader):
		_fail("not a shader: " + path)
		return null
	var shader: Shader = resource
	_shaders[kind] = shader
	return shader

func _brush_texture(hash: String, textures: Dictionary) -> Texture2D:
	if _brushes.has(hash):
		var cached: Texture2D = _brushes[hash]
		return cached
	if hash.is_empty() or hash.contains("/") or hash.contains("\\") or hash.contains(".."):
		_fail("invalid brush hash")
		return null
	var out_path := TEXTURES + "brush_" + hash + ".res"
	if FileAccess.file_exists(out_path):
		var existing = load(out_path)
		if existing is Texture2D:
			var loaded: Texture2D = existing
			_brushes[hash] = loaded
			return loaded
	if not textures.has(hash) or not (textures[hash] is Dictionary):
		_fail("missing brush metadata " + hash)
		return null
	var info: Dictionary = textures[hash]
	var width := int(info.get("width", 0))
	var height := int(info.get("height", 0))
	if width <= 0 or height <= 0:
		_fail("invalid brush dimensions " + hash)
		return null
	var src_path := STAGE + str(info.get("file", ""))
	if not FileAccess.file_exists(src_path):
		_fail("missing staged brush " + src_path)
		return null
	var file := FileAccess.open(src_path, FileAccess.READ)
	if file == null:
		_fail("cannot open " + src_path)
		return null
	var data := file.get_buffer(file.get_length())
	file.close()
	if data.size() != width * height * 4:
		_fail("invalid brush byte size " + hash)
		return null
	var image := Image.create_from_data(width, height, false, Image.FORMAT_RGBA8, data)
	if image == null:
		_fail("cannot decode brush " + hash)
		return null
	image.generate_mipmaps()
	var texture := ImageTexture.create_from_image(image)
	var err := ResourceSaver.save(texture, out_path, ResourceSaver.FLAG_COMPRESS)
	if err != OK:
		_fail("cannot save " + out_path + ": " + error_string(err))
		return null
	texture.take_over_path(out_path)
	_brushes[hash] = texture
	return texture as Texture2D

func _batch_instance(id: String, number: int, batch: Dictionary, file: FileAccess, total: int, textures: Dictionary, sun: Vector3, swatches: Texture2D, bounds: AABB) -> MeshInstance3D:
	var kind := str(batch.get("kind", ""))
	if kind.is_empty() or kind.contains("/") or kind.contains("\\") or kind.contains(".."):
		_fail("invalid shader kind for " + id)
		return null
	var vertices := int(batch.get("vertex_count", 0))
	var index_count := int(batch.get("index_count", 0))
	if vertices <= 0 or index_count <= 0 or index_count % 3 != 0:
		_fail("invalid vertex or index count for " + id)
		return null
	var arrays := []
	arrays.resize(Mesh.ARRAY_MAX)
	var flags := 0
	var position = _bytes(file, total, batch.get("position"), "position " + id)
	if _failed or position == null or position.size() != vertices * 12:
		_fail("invalid position data for " + id)
		return null
	arrays[Mesh.ARRAY_VERTEX] = position.to_vector3_array()
	if batch.get("normal") != null:
		var normal = _bytes(file, total, batch["normal"], "normal " + id)
		if _failed or normal == null or normal.size() != vertices * 12:
			_fail("invalid normal data for " + id)
			return null
		arrays[Mesh.ARRAY_NORMAL] = normal.to_vector3_array()
	if batch.get("uv") != null:
		var uv = _bytes(file, total, batch["uv"], "uv " + id)
		if _failed or uv == null or uv.size() != vertices * 8:
			_fail("invalid uv data for " + id)
			return null
		arrays[Mesh.ARRAY_TEX_UV] = uv.to_vector2_array()
	var keys := ["a", "b", "c", "d"]
	for channel in 4:
		var key: String = keys[channel]
		if batch.get(key) == null:
			continue
		var custom = _bytes(file, total, batch[key], key + " " + id)
		if _failed or custom == null or custom.size() != vertices * 16:
			_fail("invalid " + key + " data for " + id)
			return null
		arrays[Mesh.ARRAY_CUSTOM0 + channel] = custom.to_float32_array()
		flags |= Mesh.ARRAY_CUSTOM_RGBA_FLOAT << (Mesh.ARRAY_FORMAT_CUSTOM0_SHIFT + 3 * channel)
	var indices = _bytes(file, total, batch.get("indices"), "indices " + id)
	if _failed or indices == null or indices.size() != index_count * 4:
		_fail("invalid index data for " + id)
		return null
	arrays[Mesh.ARRAY_INDEX] = indices.to_int32_array()

	if kind == "sprays" and arrays[Mesh.ARRAY_NORMAL] != null and arrays[Mesh.ARRAY_CUSTOM0] != null:
		var spray_normals: PackedVector3Array = arrays[Mesh.ARRAY_NORMAL]
		var spray_custom: PackedFloat32Array = arrays[Mesh.ARRAY_CUSTOM0]
		for i in spray_normals.size():
			var radial := spray_normals[i]
			var radial_length := radial.length()
			spray_custom[i * 4 + 3] = radial_length
			if radial_length > 0.0:
				spray_normals[i] = radial / radial_length
			else:
				spray_normals[i] = Vector3.UP
		arrays[Mesh.ARRAY_NORMAL] = spray_normals
		arrays[Mesh.ARRAY_CUSTOM0] = spray_custom

	var mesh := ArrayMesh.new()
	mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays, [], {}, flags)
	if mesh.get_surface_count() != 1:
		_fail("could not build ArrayMesh for " + id)
		return null
	mesh.resource_name = kind + "_" + str(number)

	var shader := _shader(kind)
	if _failed or shader == null:
		return null
	var material := ShaderMaterial.new()
	material.shader = shader
	material.resource_local_to_scene = true
	material.set_shader_parameter("sun", sun)
	material.set_shader_parameter("moment", 0.0)
	material.set_shader_parameter("swatches", swatches)
	var brush_hash = batch.get("brush")
	if brush_hash != null and str(brush_hash) != "":
		var brush := _brush_texture(str(brush_hash), textures)
		if _failed or brush == null:
			return null
		material.set_shader_parameter("brush", brush)

	var instance := MeshInstance3D.new()
	instance.name = "Batch_%d" % number
	instance.mesh = mesh
	instance.material_override = material
	# Shader billboards and sway extend beyond the stored anchor positions.
	var pad := maxf(1.0, bounds.size.length() * 0.2 + 0.5)
	instance.custom_aabb = bounds.grow(pad)
	return instance

func _bake_asset(id: String, info, textures: Dictionary, sun: Vector3) -> Dictionary:
	if not (info is Dictionary):
		_fail("invalid manifest entry for " + id)
		return {}
	if id == "nature.boulder":
		var boulder_bounds := _aabb(info.get("bounds"))
		if _failed:
			return {}
		if not FileAccess.file_exists(BOULDER_SOURCE):
			_fail("missing boulder source " + BOULDER_SOURCE)
			return {}
		var source_bytes := FileAccess.get_file_as_bytes(BOULDER_SOURCE)
		if source_bytes.is_empty():
			_fail("cannot read boulder source " + BOULDER_SOURCE)
			return {}
		var shader := _shader("boulder")
		if _failed or shader == null:
			return {}
		var document := GLTFDocument.new()
		var state := GLTFState.new()
		var import_err := document.append_from_buffer(source_bytes, "", state)
		if import_err != OK:
			_fail("cannot import boulder source: " + error_string(import_err))
			return {}
		var imported := document.generate_scene(state)
		if imported == null:
			_fail("cannot generate boulder scene")
			return {}
		if imported.get_child_count() != 3:
			_fail("boulder source must have 3 mesh children")
			imported.free()
			return {}
		var root := Node3D.new()
		root.name = id.replace(".", "_").replace("/", "_").replace(":", "_")
		root.set_meta("gallery_id", id)
		var root_transform := Transform3D.IDENTITY
		if imported is Node3D:
			root_transform = (imported as Node3D).transform
		for number in 3:
			var source_node := imported.get_child(number)
			if not (source_node is MeshInstance3D):
				_fail("boulder source child is not a mesh")
				root.free()
				imported.free()
				return {}
			var source_instance := source_node as MeshInstance3D
			if source_instance.mesh == null:
				_fail("missing boulder source mesh")
				root.free()
				imported.free()
				return {}
			var mesh := source_instance.mesh.duplicate() as Mesh
			if mesh == null:
				_fail("cannot copy boulder source mesh")
				root.free()
				imported.free()
				return {}
			for surface in mesh.get_surface_count():
				mesh.surface_set_material(surface, null)
			var material := ShaderMaterial.new()
			material.resource_local_to_scene = true
			material.shader = shader
			material.set_shader_parameter("sun", sun)
			var instance := MeshInstance3D.new()
			instance.name = "Batch_%d" % number
			instance.mesh = mesh
			instance.material_override = material
			instance.transform = root_transform * source_instance.transform
			root.add_child(instance)
			instance.owner = root
		imported.free()
		var packed := PackedScene.new()
		var pack_err := packed.pack(root)
		if pack_err != OK:
			_fail("cannot pack " + id + ": " + error_string(pack_err))
			root.free()
			return {}
		var scene_path := ASSETS + id + ".scn"
		var save_err := ResourceSaver.save(packed, scene_path, ResourceSaver.FLAG_COMPRESS)
		root.free()
		if save_err != OK:
			_fail("cannot save " + scene_path + ": " + error_string(save_err))
			return {}
		return {
			"scene": scene_path,
			"bounds": [boulder_bounds.position.x, boulder_bounds.position.y, boulder_bounds.position.z,
				boulder_bounds.position.x + boulder_bounds.size.x, boulder_bounds.position.y + boulder_bounds.size.y, boulder_bounds.position.z + boulder_bounds.size.z]
		}
	var bin_path := STAGE + str(info.get("bin", ""))
	var file := FileAccess.open(bin_path, FileAccess.READ)
	if file == null:
		_fail("cannot open " + bin_path)
		return {}
	var total := file.get_length()
	var swatch_info = info.get("swatches")
	var swatch_bytes = _bytes(file, total, swatch_info, "swatches " + id)
	if _failed or swatch_bytes == null:
		return {}
	var sw_width := int(swatch_info.get("width", 0))
	var sw_height := int(swatch_info.get("height", 0))
	if sw_width != 256 or sw_height <= 0 or swatch_bytes.size() != sw_width * sw_height * 4:
		_fail("invalid swatch texture for " + id)
		return {}
	var swatch_image := Image.create_from_data(sw_width, sw_height, false, Image.FORMAT_RGBA8, swatch_bytes)
	if swatch_image == null:
		_fail("cannot decode swatches for " + id)
		return {}
	var swatches := ImageTexture.create_from_image(swatch_image)
	var swatch_path := TEXTURES + "swatches_" + id + ".res"
	var swatch_err := ResourceSaver.save(swatches, swatch_path, ResourceSaver.FLAG_COMPRESS)
	if swatch_err != OK:
		_fail("cannot save " + swatch_path + ": " + error_string(swatch_err))
		return {}
	swatches.take_over_path(swatch_path)

	var bounds := _aabb(info.get("bounds"))
	if _failed:
		return {}
	var batch_list = info.get("batches")
	if not (batch_list is Array) or batch_list.is_empty():
		_fail("no batches for " + id)
		return {}
	var root := Node3D.new()
	root.name = id.replace(".", "_").replace("/", "_").replace(":", "_")
	root.set_meta("gallery_id", id)
	var view_info = info.get("view_bounds")
	if view_info is Array:
		var view_bounds := _aabb(view_info)
		if _failed:
			root.free()
			return {}
		root.set_meta("view_bounds", view_bounds)
	for number in batch_list.size():
		var batch = batch_list[number]
		if not (batch is Dictionary):
			_fail("invalid batch entry for " + id)
			root.free()
			return {}
		var instance := _batch_instance(id, number, batch, file, total, textures, sun, swatches, bounds)
		if _failed or instance == null:
			root.free()
			return {}
		root.add_child(instance)
		instance.owner = root
	var packed := PackedScene.new()
	var pack_err := packed.pack(root)
	if pack_err != OK:
		_fail("cannot pack " + id + ": " + error_string(pack_err))
		root.free()
		return {}
	var scene_path := ASSETS + id + ".scn"
	var save_err := ResourceSaver.save(packed, scene_path, ResourceSaver.FLAG_COMPRESS)
	root.free()
	file.close()
	if save_err != OK:
		_fail("cannot save " + scene_path + ": " + error_string(save_err))
		return {}
	return {
		"scene": scene_path,
		"bounds": [bounds.position.x, bounds.position.y, bounds.position.z,
			bounds.position.x + bounds.size.x, bounds.position.y + bounds.size.y, bounds.position.z + bounds.size.z]
	}

func _bake_audio(index: Dictionary) -> bool:
	var base := ProjectSettings.globalize_path("res://")
	for key in _catalog_assets:
		var asset = _catalog_assets[key]
		if not (asset is Dictionary) or str(asset.get("kind", "")) != "audio":
			continue
		var id := str(key)
		var source := str(asset.get("source", ""))
		if source.is_empty():
			return _fail("audio source missing for " + id)
		var src_path := (base + "../" + source).simplify_path()
		if not FileAccess.file_exists(src_path):
			return _fail("missing audio file " + src_path)
		var stream = AudioStreamMP3.load_from_file(src_path)
		if stream == null:
			return _fail("cannot decode audio " + src_path)
		var path := AUDIO + id + ".res"
		var err := ResourceSaver.save(stream, path, ResourceSaver.FLAG_COMPRESS)
		if err != OK:
			return _fail("cannot save " + path + ": " + error_string(err))
		index["audio"][id] = {"res": path, "source": source}
	return true

func _write_index(index: Dictionary) -> bool:
	var file := FileAccess.open(INDEX, FileAccess.WRITE)
	if file == null:
		return _fail("cannot write " + INDEX)
	file.store_string(JSON.stringify(index, "\t") + "\n")
	file.close()
	return true
