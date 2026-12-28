extends RefCounted

# Runtime access to baked gallery scenes and audio. Nothing is preloaded;
# every lookup is checked against catalog.json and loads only its own resource.
const CATALOG := "res://art/catalog.json"
const INDEX := "res://gallery/data/index.json"

static var _catalog: Dictionary = {}
static var _catalog_loaded: bool = false
static var _index: Dictionary = {}
static var _index_loaded: bool = false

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
	return node as Node3D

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
	return node as Node3D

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
