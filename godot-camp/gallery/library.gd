extends RefCounted

# Runtime access to baked gallery scenes and audio. Nothing is preloaded;
# every lookup is checked against catalog.json and loads only its own resource.
const CATALOG := "res://art/catalog.json"
const INDEX := "res://gallery/data/index.json"
const VALLEY_FIELD := "res://gallery/valley.json"
const VALLEY_SHADER := "res://gallery/valley.gdshader"

static var _catalog: Dictionary = {}
static var _catalog_loaded: bool = false
static var _index: Dictionary = {}
static var _index_loaded: bool = false
static var _valley: Dictionary = {}
static var _valley_loaded: bool = false

static func instantiate(id: String) -> Node3D:
	var asset := _asset(id)
	if asset.is_empty():
		return null
	if str(asset.get("kind", "")) == "audio":
		push_warning("gallery: audio asset has no 3D scene: " + id)
		return null
	var entry := _asset_entry(id)
	if entry.is_empty():
		return null
	var path := str(entry.get("scene", ""))
	if path.is_empty() or not ResourceLoader.exists(path):
		push_warning("gallery: scene not baked: " + id)
		return null
	var packed = ResourceLoader.load(path, "PackedScene")
	if not (packed is PackedScene):
		push_warning("gallery: invalid PackedScene: " + id)
		return null
	var node = (packed as PackedScene).instantiate()
	if not (node is Node3D):
		push_warning("gallery: scene root is not Node3D: " + id)
		if node != null:
			node.free()
		return null
	var result := node as Node3D
	if id.begins_with("house."):
		_bind_house_atlas(result)
	if id == "sky.valley":
		_bind_valley_clouds(result)
	return result

# Loads a PackedScene from an explicit file (web downloads a temporary copy).
# External shader/texture references still resolve from the PCK under res://.
static func instantiate_file(id: String, path: String) -> Node3D:
	var asset := _asset(id)
	if asset.is_empty():
		return null
	if str(asset.get("kind", "")) == "audio":
		push_warning("gallery: audio asset has no 3D scene: " + id)
		return null
	var entry := _asset_entry(id)
	if entry.is_empty():
		return null
	if path.is_empty():
		push_warning("gallery: empty scene path: " + id)
		return null
	var packed = ResourceLoader.load(path, "PackedScene", ResourceLoader.CACHE_MODE_IGNORE)
	if not (packed is PackedScene):
		push_warning("gallery: invalid PackedScene: " + id)
		return null
	var node = (packed as PackedScene).instantiate()
	if not (node is Node3D):
		push_warning("gallery: scene root is not Node3D: " + id)
		if node != null:
			node.free()
		return null
	var result := node as Node3D
	if id.begins_with("house."):
		_bind_house_atlas(result)
	if id == "sky.valley":
		_bind_valley_clouds(result)
	return result

static func audio(id: String) -> AudioStream:
	var asset := _asset(id)
	if asset.is_empty():
		return null
	if str(asset.get("kind", "")) != "audio":
		push_warning("gallery: not an audio asset: " + id)
		return null
	var entries := _entries("audio")
	if not entries.has(id) or not (entries[id] is Dictionary):
		push_warning("gallery: audio not baked: " + id)
		return null
	var path := str(entries[id].get("res", ""))
	if path.is_empty() or not ResourceLoader.exists(path):
		push_warning("gallery: audio resource missing: " + id)
		return null
	var stream = ResourceLoader.load(path, "AudioStream")
	if not (stream is AudioStream):
		push_warning("gallery: invalid AudioStream: " + id)
		return null
	return stream as AudioStream

static func bounds(id: String) -> AABB:
	var asset := _asset(id)
	if asset.is_empty():
		return AABB()
	if str(asset.get("kind", "")) == "audio":
		push_warning("gallery: audio asset has no bounds: " + id)
		return AABB()
	var entry := _asset_entry(id)
	if entry.is_empty():
		return AABB()
	var values = entry.get("bounds")
	if not (values is Array) or values.size() != 6:
		push_warning("gallery: invalid bounds: " + id)
		return AABB()
	for value in values:
		if not (value is int or value is float):
			push_warning("gallery: invalid bounds: " + id)
			return AABB()
	var lo := Vector3(float(values[0]), float(values[1]), float(values[2]))
	var hi := Vector3(float(values[3]), float(values[4]), float(values[5]))
	return AABB(lo, hi - lo)

static func _bind_valley_clouds(root: Node3D) -> void:
	var data := _load_valley()
	if data.is_empty():
		return
	var valley_shader: Shader = data["shader"]
	var field: Texture2D = data["field"]
	var origin: Vector3 = data["origin"]
	var inv_size: Vector3 = data["inv_size"]
	var dims: Vector3 = data["dims"]
	var scale: float = data["scale"]
	var translation: Vector3 = data["translation"]
	var meshes := root.find_children("*", "MeshInstance3D", true, false)
	if root is MeshInstance3D:
		meshes.push_front(root)
	for item in meshes:
		var mi := item as MeshInstance3D
		if mi == null or mi.mesh == null:
			continue
		for surface in range(mi.mesh.get_surface_count()):
			var mat := mi.get_active_material(surface)
			if not (mat is ShaderMaterial):
				continue
			var sm := mat as ShaderMaterial
			if sm.shader == null:
				continue
			if not sm.shader.resource_path.ends_with("details.gdshader"):
				continue
			var brush = sm.get_shader_parameter("brush")
			var swatches = sm.get_shader_parameter("swatches")
			var sun = sm.get_shader_parameter("sun")
			var moment = sm.get_shader_parameter("moment")
			sm.shader = valley_shader
			sm.set_shader_parameter("volume", field)
			sm.set_shader_parameter("origin", origin)
			sm.set_shader_parameter("invSize", inv_size)
			sm.set_shader_parameter("volumeSize", dims)
			sm.set_shader_parameter("valley_scale", scale)
			sm.set_shader_parameter("valley_translation", translation)
			if brush != null:
				sm.set_shader_parameter("brush", brush)
			if swatches != null:
				sm.set_shader_parameter("swatches", swatches)
			if sun != null:
				sm.set_shader_parameter("sun", sun)
			if moment != null:
				sm.set_shader_parameter("moment", moment)

static func _load_valley() -> Dictionary:
	if _valley_loaded:
		return _valley
	_valley_loaded = true
	var data = _read_json(VALLEY_FIELD)
	if not (data is Dictionary):
		push_warning("gallery: valley field data missing")
		return _valley
	var shader_res = ResourceLoader.load(VALLEY_SHADER, "Shader")
	if not (shader_res is Shader):
		push_warning("gallery: valley shader missing")
		return _valley
	var w := int(data.get("width", 0))
	var h := int(data.get("height", 0))
	var d := int(data.get("depth", 0))
	if w <= 0 or h <= 0 or d <= 0:
		push_warning("gallery: invalid valley field dimensions")
		return _valley
	var payload := Marshalls.base64_to_raw(str(data.get("density", "")))
	var expected := w * h * d * 2
	if payload.is_empty():
		push_warning("gallery: empty valley field payload")
		return _valley
	var encoding := str(data.get("encoding", "raw"))
	var raw := payload
	if encoding == "zlib" or encoding == "deflate":
		raw = payload.decompress(expected, FileAccess.COMPRESSION_DEFLATE)
	if raw.size() != expected:
		push_warning("gallery: invalid valley field payload")
		return _valley
	var width := w + 2
	var height := (h + 2) * d
	var row_bytes := w * 2
	var atlas := PackedByteArray()
	for k in range(d):
		var last_row := PackedByteArray()
		for j in range(h):
			var src := ((k * h + j) * w) * 2
			var padded := PackedByteArray()
			padded.append(raw[src])
			padded.append(raw[src + 1])
			padded.append_array(raw.slice(src, src + row_bytes))
			padded.append(raw[src + row_bytes - 2])
			padded.append(raw[src + row_bytes - 1])
			if j == 0:
				atlas.append_array(padded)
			atlas.append_array(padded)
			last_row = padded
		atlas.append_array(last_row)
	if atlas.size() != width * height * 2:
		push_warning("gallery: invalid valley field atlas")
		return _valley
	var image := Image.create_from_data(width, height, false, Image.FORMAT_RG8, atlas)
	if image == null:
		push_warning("gallery: cannot create valley field image")
		return _valley
	var field := ImageTexture.create_from_image(image)
	var origin_value = data.get("origin")
	var inv_value = data.get("invSize")
	var transform_value = data.get("transform")
	if not (origin_value is Array) or origin_value.size() != 3:
		push_warning("gallery: invalid valley field origin")
		return _valley
	if not (inv_value is Array) or inv_value.size() != 3:
		push_warning("gallery: invalid valley field invSize")
		return _valley
	if not (transform_value is Dictionary):
		push_warning("gallery: invalid valley field transform")
		return _valley
	var origin: Array = origin_value
	var inv_size: Array = inv_value
	var transform: Dictionary = transform_value
	var translation_value = transform.get("translation")
	var scale := float(transform.get("scale", 0.0))
	if scale == 0.0 or not (translation_value is Array) or translation_value.size() != 3:
		push_warning("gallery: invalid valley field transform")
		return _valley
	var translation: Array = translation_value
	_valley = {
		"shader": shader_res as Shader,
		"field": field,
		"origin": _vec3(origin),
		"inv_size": _vec3(inv_size),
		"dims": Vector3(float(w), float(h), float(d)),
		"scale": scale,
		"translation": _vec3(translation)
	}
	return _valley

static func _vec3(values: Array) -> Vector3:
	return Vector3(float(values[0]), float(values[1]), float(values[2]))

static func _bind_house_atlas(root: Node3D) -> void:
	var solids: Array[ShaderMaterial] = []
	var details: Array[ShaderMaterial] = []
	var atlas: Texture2D = null
	var meshes := root.find_children("*", "MeshInstance3D", true, false)
	if root is MeshInstance3D:
		meshes.push_front(root)
	for item in meshes:
		var mi := item as MeshInstance3D
		if mi == null or mi.mesh == null:
			continue
		for surface in range(mi.mesh.get_surface_count()):
			var mat := mi.get_active_material(surface)
			if not (mat is ShaderMaterial):
				continue
			var sm := mat as ShaderMaterial
			if sm.shader == null:
				continue
			var path := sm.shader.resource_path
			if path.ends_with("solid.gdshader"):
				if not solids.has(sm):
					solids.append(sm)
				if atlas == null:
					var brush = sm.get_shader_parameter("brush")
					if brush is Texture2D:
						atlas = brush as Texture2D
			elif path.ends_with("details.gdshader"):
				if not details.has(sm):
					details.append(sm)
	if atlas == null:
		return
	for sm in solids:
		sm.set_shader_parameter("brush", atlas)
	for sm in details:
		sm.set_shader_parameter("house_atlas", atlas)

static func _read_json(path: String):
	if not FileAccess.file_exists(path):
		return null
	var text := FileAccess.get_file_as_string(path)
	if text.is_empty():
		return null
	return JSON.parse_string(text)

static func _load_catalog() -> void:
	if _catalog_loaded:
		return
	_catalog_loaded = true
	var data = _read_json(CATALOG)
	if data is Dictionary and data.get("assets") is Dictionary:
		var assets: Dictionary = data["assets"]
		_catalog = assets

static func _asset(id: String) -> Dictionary:
	_load_catalog()
	if not _catalog.has(id) or not (_catalog[id] is Dictionary):
		push_warning("gallery: unknown asset: " + id)
		return {}
	var asset: Dictionary = _catalog[id]
	return asset

static func _load_index() -> void:
	if _index_loaded:
		return
	_index_loaded = true
	var data = _read_json(INDEX)
	if data is Dictionary and int(data.get("schema", 0)) == 1:
		var index: Dictionary = data
		_index = index

static func _asset_entry(id: String) -> Dictionary:
	var entries := _entries("assets")
	if not entries.has(id) or not (entries[id] is Dictionary):
		push_warning("gallery: asset not baked: " + id)
		return {}
	var entry: Dictionary = entries[id]
	return entry

static func _entries(section: String) -> Dictionary:
	_load_index()
	var entries = _index.get(section, {})
	if entries is Dictionary:
		var result: Dictionary = entries
		return result
	return {}
