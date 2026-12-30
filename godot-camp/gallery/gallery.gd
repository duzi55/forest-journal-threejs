extends Node3D

## 林间集 · 独立标本与声音图鉴。
## 数据与模型来自 art/catalog.json 与 gallery/library.gd，本脚本只负责浏览、展示和试听。

const AssetLibrary = preload("res://gallery/library.gd")
const CatalogData = preload("res://art/catalog.json")
const PaperShader = preload("res://gallery/paper.gdshader")
const CrownLight = preload("res://gallery/crown_light.gd")

const PINE := Color("13251e")
const PINE_FIELD := Color("0d1d17")
const PINE_LINE := Color("2c473a")
const PINE_TEXT := Color("f4ecd9")
const PINE_MUTED := Color("a8b8ab")
const PINE_DIM := Color("7f9588")
const PARCHMENT := Color("f1e8d6")
const PARCHMENT_HI := Color("f9f3e7")
const PARCHMENT_LO := Color("e8ddc7")
const PARCHMENT_LINE := Color("d7cab1")
const INK := Color("1b2b24")
const INK_SOFT := Color("33463c")
const GOLD := Color("c39a60")
const SUN_BASE := Vector3(-0.68604, 0.71945, 0.10838)

const CATEGORY_ORDER := ["all", "tree", "plant", "animal", "nature", "camp", "sky", "shrine", "house", "music"]
const CATEGORY_NAMES := {
	"all": "全部",
	"tree": "树木",
	"plant": "草木",
	"animal": "动物",
	"nature": "自然",
	"camp": "营地",
	"sky": "天空",
	"shrine": "神社",
	"house": "屋舍",
	"music": "音乐",
}

# Mirrors the camera table in library/stage.js.
const VIEWS_BY_ID := {
	"nature.riven-stump": Vector2(-0.18, 0.132),
	"nature.windfall": Vector2(0.67, 0.32),
	"nature.snag": Vector2(-0.25, 0.165),
	"house.hilltown": Vector2(-0.115, 0.286),
	"house.farm": Vector2(-0.485, 0.241),
	"house.barn": Vector2(-0.536, 0.242),
	"house.belfry": Vector2(-0.497, 0.143),
	"house.chapel": Vector2(-0.527, 0.203),
	"house.gate": Vector2(-0.383, 0.176),
	"plant.wind-swath": Vector2(-0.23, 0.302),
	"plant.golden-ears": Vector2(-0.19, 0.235),
	"plant.golden-awns": Vector2(-0.33, 0.31),
}
const VIEWS_BY_KIND := {
	"trail": Vector2(0.18, 0.88),
	"terrain": Vector2(-0.55, 0.62),
	"grassland": Vector2(-0.22, 0.57),
	"wolf": Vector2(0.74, 0.17),
	"plant": Vector2(0.19, 0.38),
	"gltf": Vector2(0.7, 0.43),
	"wheelbarrow": Vector2(1.02, 0.46),
	"bucket_water": Vector2(0.55, 0.59),
	"resource_lumber": Vector2(0.92, 0.51),
	"coast": Vector2(-0.41, 0.73),
	"water": Vector2(-0.68, 0.92),
	"rock": Vector2(0.4, 0.34),
	"cloud": Vector2(0.0, 0.04),
	"cloudBank": Vector2(0.0, -0.055),
	"tent": Vector2(0.02, 0.26),
	"fire": Vector2(0.0, 0.24),
}
const SHRINE_VIEWS := {
	"shrine.fox": Vector2(0.53, 0.14),
	"shrine.stairs": Vector2(0.37, 0.54),
	"shrine.paving": Vector2(0.21, 0.95),
	"shrine.lantern": Vector2(0.44, 0.26),
	"shrine.gate": Vector2(-0.24, 0.23),
}
const NO_FLOOR_KINDS := ["cloud", "cloudBank", "trail", "terrain", "coast", "grassland", "water"]
const VIEW_ALIASES := {
	"camp.barrow": "wheelbarrow",
	"camp.pail": "bucket_water",
	"camp.logs": "resource_lumber",
}
const BRANCH_FRAMING := {
	"windswept-pine": Vector4(0.26, 0.0, 0.05, 3.9),
	"longleaf": Vector4(-0.16, 0.33, 0.12, 5.7),
	"redwood": Vector4(-0.12, 0.15, 0.09, 7.4),
	"mist-fir": Vector4(-0.18, 0.076, 0.09, 6.7),
	"sun-pine": Vector4(-0.18, 0.127, 0.11, 5.5),
	"juniper": Vector4(-0.17, 0.095, 0.23, 5.6),
	"spruce": Vector4(-0.23, 0.023, 0.07, 5.1),
	"fir": Vector4(-0.24, 0.031, 0.095, 5.1),
	"blue-spruce": Vector4(-0.21, 0.037, 0.088, 5.1),
	"pine": Vector4(-0.22, 0.048, 0.098, 4.8),
	"larch": Vector4(-0.16, 0.058, 0.068, 5.3),
}
const BRANCH_DEFAULT := Vector4(-0.216, 0.19, 0.156, 4.6)
const FLOOR_NEEDLES := [
	"pine", "sun-pine", "black-pine", "windswept-pine", "spruce",
	"blue-spruce", "fir", "mist-fir", "redwood", "juniper", "larch",
]
const FLOOR_PALETTE := {
	"maple": [Color("8d2422"), Color("ff922c")],
	"ginkgo": [Color("b65d12"), Color("ffe85a")],
	"birch": [Color("92542a"), Color("ffd347")],
	"silver-birch": [Color("9b3f1a"), Color("ffae37")],
	"oak": [Color("692e22"), Color("e58c42")],
	"cherry": [Color("8e3631"), Color("f7a668")],
	"apple": [Color("784226"), Color("ebb844")],
	"honey-crown": [Color("8e511e"), Color("ffcc45")],
	"longleaf": [Color("873325"), Color("f89941")],
	"larch": [Color("985118"), Color("ffcd47")],
}
const FLOOR_PIGMENT_NEEDLE := [Color("773d23"), Color("e2a451")]
const FLOOR_PIGMENT_DEFAULT := [Color("875831"), Color("e5b85c")]
const FLOOR_WEATHER_NEEDLE := Vector4(0.36, 0.82, 0.89, 0.88)
const FLOOR_WEATHER_TREE := Vector4(0.59, 0.86, 0.96, 0.95)
const FLOOR_WEATHER_PLANT := Vector4(0.19, 0.92, 0.78, 0.76)

const LAYOUT_WIDE := 0
const LAYOUT_COMPACT := 1
const LAYOUT_NARROW := 2
const HEADER_H := 180.0
const CONTROLS_H := 54.0

const WIDE_ASPECT := 1.22
const NARROW_ASPECT := 0.82

const EMBED_PAPER := Color("faf9f1")
const EMBED_PAPER_VEC := Vector3(0.980392, 0.976471, 0.945098)
const CLOUD_SKY := Color("3174a0")
const CROWN_LIGHT_DEBOUNCE := 0.13
const MAX_FRUIT := 38.0
const MIN_DENSITY := 0.45
const MAX_DENSITY := 1.45
const INSPECTOR_ACTIONS := [
	"select", "rotate", "reset", "branch", "light", "resetSun",
	"pause", "music", "params", "growth", "level",
]
const STUDY_SEASONS := {
	"auto": 0.0,
	"spring": 1.0,
	"summer": 2.0,
	"autumn": 3.0,
	"winter": 4.0,
}
const TREE_LEVELS := ["near", "middle", "far", "auto"]
const TREE_LEVEL_DETAIL := {
	"near": 1.0,
	"middle": 0.72,
	"far": 0.42,
	"auto": 1.0,
}
const TREE_EVERGREENS := [
	"pine", "sun-pine", "black-pine", "windswept-pine", "spruce",
	"blue-spruce", "fir", "mist-fir", "redwood", "juniper", "cedar",
	"cypress", "hemlock", "yew",
]

# Exposed for QA.
var current_id: String = ""
var model: Node3D = null
var player: AudioStreamPlayer = null

var camera: Camera3D
var sun: DirectionalLight3D
var stage_root: Node3D
var world_environment: WorldEnvironment

var _assets: Dictionary = {}
var _asset_ids: Array[String] = []
var _search_blobs: Dictionary = {}
var _query: String = ""
var _last_search_text: String = ""
var _active_category: String = "all"

var _model_id: String = ""
var _web_pending_id: String = ""
var _web_error_id: String = ""
var _web_request_serial: int = 0
var _web_http: HTTPRequest = null
var _embed_mode: bool = false
var _godot_command_callback: Variant = null

var _inspector_asset_id: String = ""
var _inspector_wind: float = 1.0
var _inspector_fruit: float = MAX_FRUIT
var _inspector_density: float = 1.0
var _study_age: float = 1.0
var _study_season: String = "auto"
var _study_decline: float = 0.0
var _study_level: String = "near"
var _tree_height_ratio: float = 1.0
var _tree_radius_ratio: float = 1.0
var _house_width_ratio: float = 1.0
var _house_tall_ratio: float = 1.0
var _house_depth_ratio: float = 1.0

var _model_base_scale: Vector3 = Vector3.ONE
var _model_base_position: Vector3 = Vector3.ZERO
var _model_local_min_y: float = 0.0
var _model_local_size: Vector3 = Vector3.ONE
var _model_ground_y: float = 0.0

var _crown_light_pending: bool = false
var _crown_light_timer: float = 0.0

var _initial_asset: String = ""
var _clean_mode: bool = false
var _capture_path: String = ""

var _base_yaw: float = 0.0
var _base_pitch: float = 0.0
var _camera_yaw: float = 0.0
var _camera_pitch: float = 0.0
var _camera_zoom: float = 1.0
var _min_pitch: float = -0.24
var _bounds: AABB = AABB(Vector3(-1.0, -1.0, -1.0), Vector3(2.0, 2.0, 2.0))
var _focus: Vector3 = Vector3.ZERO
var _fit_scale: float = 3.0
var _distance: float = 22.0
var _show_floor: bool = false
var _casts_shadow: bool = false

var _animating: bool = true
var _moment: float = 0.0
var _sun_angle: float = 0.0
var _sun_axis: Vector3 = SUN_BASE.normalized()
var _light_mode: bool = false
var _auto_rotate: bool = false
var _has_branch: bool = false
var _branch_offset: Vector3 = Vector3.ZERO
var _branch_near: float = 0.0
var _sun_dial
var _materials: Array[ShaderMaterial] = []

var _is_audio_asset: bool = false
var _audio_ready: bool = false

var _floor_plane: PlaneMesh
var _floor_material: ShaderMaterial
var _floor_mesh: MeshInstance3D

var _stage_rect: Rect2 = Rect2(0.0, 0.0, 1280.0, 900.0)
var _layout_mode: int = -1
var _orbiting: bool = false

var _ui_layer: CanvasLayer
var _ui_root: Control
var _sidebar: PanelContainer
var _sidebar_box: VBoxContainer
var _mobile_header: PanelContainer
var _mobile_box: VBoxContainer
var _mobile_filter_scroll: ScrollContainer
var _search: LineEdit
var _desktop_filter_host: VBoxContainer
var _desktop_asset_host: VBoxContainer
var _filter_flow: HFlowContainer
var _asset_scroll: ScrollContainer
var _asset_flow: HFlowContainer
var _empty_label: Label
var _list_count_label: Label
var _info_panel: PanelContainer
var _info_margin: MarginContainer
var _info_box: VBoxContainer
var _info_kicker: Label
var _info_title: Label
var _info_seed: Label
var _info_version: Label
var _meta_row: HBoxContainer
var _intro_heading: HBoxContainer
var _intro_scroll: ScrollContainer
var _info_intro: Label
var _reference_panel: PanelContainer
var _reference_texture: TextureRect
var _reference_caption: Label
var _controls_panel: PanelContainer
var _hint_label: Label
var _pause_button: Button
var _play_button: Button
var _light_toggle_button: Button
var _branch_detail_button: Button
var _reset_sun_button: Button
var _auto_rotate_button: Button
var _filter_buttons: Dictionary = {}
var _asset_buttons: Dictionary = {}
var _font_sans: Font
var _font_serif: Font
var _web_status_label: Label


func _ready() -> void:
	get_viewport().msaa_3d = Viewport.MSAA_4X
	_load_catalog()
	_parse_args()
	_resolve_scene_nodes()
	_setup_environment()
	_setup_sun()
	_setup_floor()
	_make_fonts()
	_build_ui()
	get_viewport().size_changed.connect(_layout_ui)
	if _clean_mode:
		_ui_root.visible = false
		_ui_layer.visible = false
	_layout_ui()
	if _embed_mode:
		_register_command_bridge()
	var start_id := _initial_asset
	if not _assets.has(start_id):
		start_id = _default_asset_id()
	if not start_id.is_empty():
		select_asset(start_id)
	if not _capture_path.is_empty():
		_capture_and_quit()


# ---------------------------------------------------------------- data & setup


func _load_catalog() -> void:
	var data: Dictionary = CatalogData.data
	var raw_assets: Variant = data.get("assets", {})
	if raw_assets is Dictionary:
		_assets = raw_assets
	_asset_ids.clear()
	_search_blobs.clear()
	for key in _assets.keys():
		var id := str(key)
		_asset_ids.append(id)
		_search_blobs[id] = _make_search_blob(id, _assets[id])


func _make_search_blob(id: String, asset: Dictionary) -> String:
	var parts: PackedStringArray = PackedStringArray()
	parts.append(id)
	for key in ["name", "kind", "intro", "source"]:
		if asset.has(key) and asset[key] != null:
			parts.append(str(asset[key]))
	parts.append(str(CATEGORY_NAMES.get(str(asset.get("category", "")), "")))
	var defaults: Variant = asset.get("defaults", {})
	if defaults is Dictionary:
		for key in (defaults as Dictionary).keys():
			parts.append(str(key))
			parts.append(_format_number((defaults as Dictionary)[key]))
	return " ".join(parts).to_lower()


func _parse_args() -> void:
	var args := OS.get_cmdline_user_args()
	var i := 0
	while i < args.size():
		var arg := str(args[i])
		if arg.begins_with("--asset="):
			_initial_asset = arg.trim_prefix("--asset=")
		elif arg == "--asset" and i + 1 < args.size():
			i += 1
			_initial_asset = str(args[i])
		elif arg == "--clean":
			_clean_mode = true
		elif arg.begins_with("--capture="):
			_capture_path = arg.trim_prefix("--capture=")
		elif arg == "--capture" and i + 1 < args.size():
			i += 1
			_capture_path = str(args[i])
		i += 1
	if OS.has_feature("web"):
		var raw = _js_eval("new URLSearchParams(window.location.search).get('asset') || ''")
		var requested := str(raw) if raw != null else ""
		_initial_asset = requested if _assets.has(requested) else "house.farm"
		var raw_embed = _js_eval("new URLSearchParams(window.location.search).get('embed') || ''")
		_embed_mode = str(raw_embed) == "1" if raw_embed != null else false


# JavaScriptBridge is a web-only singleton; fetch it by name so native builds
# never reference a missing class.
func _js_eval(expression: String) -> Variant:
	var bridge := Engine.get_singleton("JavaScriptBridge")
	if bridge == null:
		return null
	return bridge.call("eval", expression, true)


func _default_asset_id() -> String:
	if _assets.has("tree.pine"):
		return "tree.pine"
	if _assets.has("tree.redwood"):
		return "tree.redwood"
	if not _asset_ids.is_empty():
		return _asset_ids[0]
	return ""


func _register_command_bridge() -> void:
	if not _embed_mode or not OS.has_feature("web"):
		return
	var bridge := Engine.get_singleton("JavaScriptBridge")
	if bridge == null:
		return
	_godot_command_callback = bridge.call("create_callback", Callable(self, "_on_js_command"))
	if _godot_command_callback == null:
		return
	var window = bridge.call("get_interface", "window")
	if window != null:
		window.set("godotCommand", _godot_command_callback)


func _on_js_command(args: Array) -> void:
	if args.is_empty():
		return
	dispatch_command(str(args[0]))


func dispatch_command(payload: String) -> bool:
	var json := JSON.new()
	if json.parse(payload) != OK:
		return false
	var parsed: Variant = json.data
	if not (parsed is Dictionary):
		return false
	var message: Dictionary = parsed
	var action_value: Variant = message.get("action", null)
	if not (action_value is String):
		return false
	var action := str(action_value)
	if not INSPECTOR_ACTIONS.has(action):
		return false
	return _apply_inspector_action(action, message.get("value", null))


func _apply_inspector_action(action: String, value: Variant) -> bool:
	match action:
		"select":
			if not (value is String):
				return false
			var id := str(value)
			if not _assets.has(id):
				return false
			select_asset(id)
			return true
		"rotate":
			if not (value is bool):
				return false
			_set_auto_rotate(bool(value))
			return true
		"reset":
			reset_view()
			return true
		"branch":
			focus_branch()
			return true
		"light":
			if not (value is bool):
				return false
			_set_light_mode(bool(value))
			return true
		"resetSun":
			reset_sun()
			return true
		"pause":
			toggle_animation()
			return true
		"music":
			toggle_music()
			return true
		"params":
			if not (value is Dictionary):
				return false
			return _apply_inspector_params(value as Dictionary)
		"growth":
			if not (value is Dictionary):
				return false
			return _apply_inspector_growth(value as Dictionary)
		"level":
			if not (value is String):
				return false
			return _set_inspector_level(str(value))
	return false


func _resolve_scene_nodes() -> void:
	camera = get_node_or_null("Camera3D") as Camera3D
	if camera == null:
		camera = Camera3D.new()
		camera.name = "Camera3D"
		add_child(camera)
	camera.projection = Camera3D.PROJECTION_ORTHOGONAL
	camera.current = true
	camera.near = 0.01
	camera.far = 150.0

	stage_root = get_node_or_null("Stage") as Node3D
	if stage_root == null:
		stage_root = Node3D.new()
		stage_root.name = "Stage"
		add_child(stage_root)

	world_environment = get_node_or_null("WorldEnvironment") as WorldEnvironment
	if world_environment == null:
		world_environment = WorldEnvironment.new()
		world_environment.name = "WorldEnvironment"
		add_child(world_environment)

	sun = get_node_or_null("Sun") as DirectionalLight3D
	if sun == null:
		sun = DirectionalLight3D.new()
		sun.name = "Sun"
		add_child(sun)

	player = get_node_or_null("Player") as AudioStreamPlayer
	if player == null:
		player = AudioStreamPlayer.new()
		player.name = "Player"
		add_child(player)
	player.volume_db = -4.0
	if not player.finished.is_connected(_on_audio_finished):
		player.finished.connect(_on_audio_finished)

	if is_inside_tree():
		get_window().title = "林间集 · 素材图鉴"


func _setup_environment() -> void:
	var env := Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.background_color = EMBED_PAPER if _embed_mode else Color.WHITE
	env.background_energy_multiplier = 1.0
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color(1.0, 0.97, 0.93)
	env.ambient_light_energy = 0.78
	env.tonemap_mode = Environment.TONE_MAPPER_LINEAR
	world_environment.environment = env


func _update_environment_for_asset(_id: String, asset: Dictionary) -> void:
	if not _embed_mode:
		return
	if world_environment == null or world_environment.environment == null:
		return
	var env := world_environment.environment
	env.background_mode = Environment.BG_COLOR
	if str(asset.get("kind", "")) == "cloudBank":
		env.background_color = CLOUD_SKY
	else:
		env.background_color = EMBED_PAPER


func _setup_sun() -> void:
	sun.shadow_enabled = true
	sun.directional_shadow_mode = DirectionalLight3D.SHADOW_ORTHOGONAL
	sun.directional_shadow_fade_start = 0.9
	sun.shadow_bias = 0.026
	sun.shadow_normal_bias = 0.72
	sun.shadow_opacity = 0.82
	sun.shadow_blur = 1.3
	sun.light_color = Color(1.0, 0.975, 0.92)
	sun.light_energy = 1.1
	_sun_angle = 0.0
	_sun_axis = SUN_BASE.normalized()
	_update_sun_light()


func _setup_floor() -> void:
	_floor_plane = PlaneMesh.new()
	_floor_plane.size = Vector2(120.0, 120.0)

	_floor_material = ShaderMaterial.new()
	_floor_material.shader = PaperShader
	if _embed_mode:
		_floor_material.set_shader_parameter("paper_color", EMBED_PAPER_VEC)

	_floor_mesh = MeshInstance3D.new()
	_floor_mesh.name = "ShadowFloor"
	_floor_mesh.mesh = _floor_plane
	_floor_mesh.material_override = _floor_material
	_floor_mesh.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	_floor_mesh.visible = false
	stage_root.add_child(_floor_mesh)


# ------------------------------------------------------------ public controls


func select_asset(id: String) -> void:
	if not _assets.has(id):
		return
	if OS.has_feature("web"):
		var asset: Dictionary = _assets[id]
		_select_asset_web(id, asset)
		return
	_select_asset_sync(id)


func _select_asset_sync(id: String) -> void:
	if not _assets.has(id):
		return
	if id == current_id and model != null and is_instance_valid(model):
		return
	if _inspector_asset_id != id:
		_reset_inspector_state_for(id)

	_release_current()
	current_id = id
	var asset: Dictionary = _assets[id]
	_moment = 0.0
	_is_audio_asset = _asset_is_audio(asset)

	var loaded: Node3D = null
	if not _is_audio_asset:
		loaded = AssetLibrary.instantiate(id) as Node3D
	var used_fallback := false
	if loaded == null:
		used_fallback = true
		if _is_audio_asset:
			loaded = _make_audio_specimen()
		else:
			loaded = _make_placeholder_specimen()
	if loaded.get_parent() != null:
		loaded.get_parent().remove_child(loaded)
	stage_root.add_child(loaded)
	model = loaded
	_model_id = id

	_materials.clear()
	_gather_materials(model)
	_prepare_visuals(id, asset, used_fallback)
	_capture_model_base_transform()

	_camera_yaw = _base_yaw
	_camera_pitch = _base_pitch
	_camera_zoom = 1.0

	_update_sun_light()
	_apply_material_state()
	_apply_inspector_state()
	_crown_light_pending = false
	_crown_light_timer = 0.0
	_apply_crown_light_now()
	_load_audio_for(id, asset)
	_update_camera()
	_update_info(id, asset)
	_mark_selected_button(id)
	_ensure_asset_visible(id)


# --------------------------------------------------------------- web runtime


func _select_asset_web(id: String, asset: Dictionary) -> void:
	if _asset_is_audio(asset):
		if id == current_id and _model_id == id and model != null and is_instance_valid(model):
			return
		if _model_id == id and model != null and is_instance_valid(model):
			_restore_displayed_selection(id)
			return
		_cancel_web_request()
		_clear_web_status()
		_select_asset_sync(id)
		return
	if id == current_id:
		if id == _web_pending_id:
			return
		if id == _web_error_id:
			_start_web_scene_load(id)
			return
		if _model_id == id and model != null and is_instance_valid(model):
			return
	elif _model_id == id and model != null and is_instance_valid(model):
		_restore_displayed_selection(id)
		return
	if id == _web_pending_id:
		return
	_start_web_scene_load(id)


func _restore_displayed_selection(id: String) -> void:
	_cancel_web_request()
	_clear_web_status()
	current_id = id
	var asset: Dictionary = _assets[id]
	var reset_state := _inspector_asset_id != id
	if reset_state:
		_reset_inspector_state_for(id)
	_is_audio_asset = _asset_is_audio(asset)
	_update_environment_for_asset(id, asset)
	if reset_state:
		_apply_inspector_state()
		_apply_crown_light_now()
	_load_audio_for(id, asset)
	_update_info(id, asset)
	_mark_selected_button(id)
	_ensure_asset_visible(id)


func _start_web_scene_load(id: String) -> void:
	var asset: Dictionary = _assets[id]
	if _inspector_asset_id != id:
		_reset_inspector_state_for(id)
	_crown_light_pending = false
	_crown_light_timer = 0.0
	_cancel_web_request()
	_clear_web_status()
	_web_pending_id = id
	current_id = id
	_is_audio_asset = _asset_is_audio(asset)
	_update_environment_for_asset(id, asset)
	_load_audio_for(id, asset)
	_update_info(id, asset)
	_mark_selected_button(id)
	_ensure_asset_visible(id)
	_show_web_loading(id)

	var url := _web_scene_url(id)
	if url.is_empty():
		_web_pending_id = ""
		_show_web_error(id)
		push_warning("gallery: web scene URL unavailable: " + id)
		return
	var http := HTTPRequest.new()
	http.name = "WebAssetRequest"
	# Allow large scene downloads to finish on slow, low-FPS devices.
	http.download_chunk_size = 4 * 1024 * 1024
	http.timeout = 150.0
	http.body_size_limit = 64 * 1024 * 1024
	add_child(http)
	_web_http = http
	var serial := _web_request_serial
	http.request_completed.connect(_on_web_scene_request_completed.bind(serial, id))
	var err := http.request(url)
	if err != OK:
		if _web_http == http:
			_web_http = null
		http.queue_free()
		_web_pending_id = ""
		_show_web_error(id)
		push_warning("gallery: web scene request failed: %s (%s)" % [id, error_string(err)])


func _cancel_web_request() -> void:
	_web_request_serial += 1
	_web_pending_id = ""
	if _web_http != null:
		if is_instance_valid(_web_http):
			_web_http.cancel_request()
			_web_http.queue_free()
		_web_http = null


func _on_web_scene_request_completed(result: int, response_code: int, _headers: PackedStringArray, body: PackedByteArray, serial: int, id: String) -> void:
	if serial != _web_request_serial or id != _web_pending_id or id != current_id:
		return
	_web_pending_id = ""
	var http := _web_http
	_web_http = null
	if http != null and is_instance_valid(http):
		http.queue_free()
	if result != HTTPRequest.RESULT_SUCCESS or response_code < 200 or response_code >= 300:
		_show_web_error(id)
		push_warning("gallery: web scene download failed: %s (result %d, HTTP %d)" % [id, result, response_code])
		return

	var temp_path := "user://" + id + ".scn"
	var file := FileAccess.open(temp_path, FileAccess.WRITE)
	if file == null:
		_remove_web_temp(temp_path)
		_show_web_error(id)
		push_warning("gallery: could not write web scene temp file: " + id)
		return
	file.store_buffer(body)
	file.close()
	var node := AssetLibrary.instantiate_file(id, temp_path) as Node3D
	_remove_web_temp(temp_path)
	if node == null:
		_show_web_error(id)
		push_warning("gallery: web scene load failed: " + id)
		return
	_clear_web_status()
	_commit_web_loaded(id, node)
	print("gallery: web loaded " + id)


func _commit_web_loaded(id: String, loaded: Node3D) -> void:
	var asset: Dictionary = _assets[id]
	if _inspector_asset_id != id:
		_reset_inspector_state_for(id)
	_release_current()
	current_id = id
	_moment = 0.0
	_is_audio_asset = _asset_is_audio(asset)
	if loaded.get_parent() != null:
		loaded.get_parent().remove_child(loaded)
	stage_root.add_child(loaded)
	model = loaded
	_model_id = id

	_materials.clear()
	_gather_materials(model)
	_prepare_visuals(id, asset, false)
	_capture_model_base_transform()

	_camera_yaw = _base_yaw
	_camera_pitch = _base_pitch
	_camera_zoom = 1.0

	_update_sun_light()
	_apply_material_state()
	_apply_inspector_state()
	_crown_light_pending = false
	_crown_light_timer = 0.0
	_apply_crown_light_now()
	_load_audio_for(id, asset)
	_update_camera()
	_update_info(id, asset)
	_mark_selected_button(id)
	_ensure_asset_visible(id)


func _web_models_base() -> String:
	var raw = _js_eval("window.location.origin + window.location.pathname")
	var base := str(raw) if raw != null else ""
	if base.is_empty():
		return ""
	if base.ends_with("/index.html"):
		base = base.trim_suffix("index.html")
	elif base.ends_with("/stage.html"):
		base = base.trim_suffix("stage.html")
	if not base.ends_with("/"):
		base += "/"
	return base + "models/"


func _web_scene_url(id: String) -> String:
	var base := _web_models_base()
	if base.is_empty():
		return ""
	return base + id + ".scn"


func _remove_web_temp(path: String) -> void:
	if not FileAccess.file_exists(path):
		return
	var err := DirAccess.remove_absolute(ProjectSettings.globalize_path(path))
	if err != OK:
		push_warning("gallery: could not remove temp scene: " + path)


func _asset_display_name(id: String) -> String:
	if _assets.has(id):
		var asset: Dictionary = _assets[id]
		return str(asset.get("name", id))
	return id


func _show_web_loading(id: String) -> void:
	if _web_status_label == null:
		return
	_web_error_id = ""
	_web_status_label.text = "正在加载 %s…" % _asset_display_name(id)
	_web_status_label.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_web_status_label.mouse_default_cursor_shape = Control.CURSOR_ARROW
	_web_status_label.visible = true
	_layout_web_status()


func _show_web_error(id: String) -> void:
	if _web_status_label == null:
		return
	_web_error_id = id
	_web_status_label.text = "加载失败：%s\n点击重试" % _asset_display_name(id)
	_web_status_label.mouse_filter = Control.MOUSE_FILTER_STOP
	_web_status_label.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
	_web_status_label.visible = true
	_layout_web_status()


func _clear_web_status() -> void:
	_web_error_id = ""
	if _web_status_label != null:
		_web_status_label.visible = false


func _on_web_status_input(event: InputEvent) -> void:
	if _web_error_id.is_empty():
		return
	var clicked := false
	if event is InputEventMouseButton:
		var mouse := event as InputEventMouseButton
		clicked = mouse.button_index == MOUSE_BUTTON_LEFT and mouse.pressed
	elif event is InputEventScreenTouch:
		var touch := event as InputEventScreenTouch
		clicked = touch.pressed
	if not clicked:
		return
	var retry_id := _web_error_id
	if not _assets.has(retry_id):
		return
	get_viewport().set_input_as_handled()
	select_asset(retry_id)


func _layout_web_status() -> void:
	if _web_status_label == null or not _web_status_label.visible:
		return
	_web_status_label.reset_size()
	var label_size := _web_status_label.get_minimum_size()
	var rect := _stage_rect
	_web_status_label.position = rect.position + (rect.size - label_size) * 0.5


func reset_view() -> void:
	_auto_rotate = false
	_camera_yaw = _base_yaw
	_camera_pitch = _base_pitch
	_camera_zoom = 1.0
	_update_light_controls()
	_update_camera()


func focus_branch() -> void:
	if not _has_branch:
		return
	_auto_rotate = false
	_camera_yaw = _base_yaw
	_camera_pitch = 0.039
	_camera_zoom = _branch_near
	_update_light_controls()
	_update_camera()


func toggle_light_mode() -> void:
	_set_light_mode(not _light_mode)


func _on_light_toggled(enabled: bool) -> void:
	_set_light_mode(enabled)


func _set_light_mode(enabled: bool) -> void:
	_light_mode = enabled
	if enabled:
		_orbiting = false
	_layout_sun_dial()
	_update_light_controls()
	_update_hint_text()
	if enabled:
		_sync_sun_dial()


func reset_sun() -> void:
	_sun_angle = 0.0
	_sun_axis = SUN_BASE.normalized()
	_update_sun_light()
	_apply_material_state()
	_sync_sun_dial()
	_schedule_crown_light_update()


func _on_sun_direction_changed(axis: Vector3) -> void:
	if axis.length_squared() <= 0.000001:
		return
	_sun_axis = axis.normalized()
	_update_sun_light()
	_apply_material_state()
	_sync_sun_dial()
	_schedule_crown_light_update()


func _sync_sun_dial() -> void:
	if _sun_dial == null or not is_instance_valid(_sun_dial):
		return
	_sun_dial.sync(_sun_axis, _camera_yaw)


func _set_auto_rotate(enabled: bool) -> void:
	_auto_rotate = enabled
	_update_light_controls()


func _on_auto_rotate_toggled(enabled: bool) -> void:
	_set_auto_rotate(enabled)


func toggle_auto_rotate() -> void:
	_set_auto_rotate(not _auto_rotate)


func _open_original_params() -> void:
	if current_id.is_empty():
		return
	var _err := OS.shell_open("https://duzi55.github.io/forest-journal-threejs/#asset/" + current_id)


func zoom_view(factor: float) -> void:
	var max_zoom := 9.0 if _has_branch else 3.8
	_camera_zoom = clampf(_camera_zoom * factor, 0.55, max_zoom)
	_update_camera()


func orbit_view(delta_x: float, delta_y: float) -> void:
	_camera_yaw = wrapf(_camera_yaw - delta_x * 0.012, -PI, PI)
	_camera_pitch = clampf(_camera_pitch + delta_y * 0.007, _min_pitch, 1.49)
	_update_camera()


func rotate_sun(degrees: float = 30.0) -> void:
	_sun_angle = wrapf(_sun_angle + deg_to_rad(degrees), -PI, PI)
	_sun_axis = SUN_BASE.normalized().rotated(Vector3.UP, _sun_angle).normalized()
	_update_sun_light()
	_apply_material_state()
	_sync_sun_dial()
	_schedule_crown_light_update()


func toggle_animation() -> void:
	_animating = not _animating
	_update_pause_button()


func toggle_music() -> void:
	if not _is_audio_asset or not _audio_ready or player == null or player.stream == null:
		_update_music_button()
		return
	if player.playing:
		player.stop()
	else:
		player.play()
	_update_music_button()


# --------------------------------------------------------------- asset runtime


func _release_current() -> void:
	_orbiting = false
	_crown_light_pending = false
	_crown_light_timer = 0.0
	if player != null:
		player.stop()
		player.stream = null
	_audio_ready = false
	_materials.clear()
	_model_id = ""
	if model != null:
		if is_instance_valid(model):
			var parent := model.get_parent()
			if parent != null:
				parent.remove_child(model)
			model.queue_free()
		model = null


func _load_audio_for(id: String, asset: Dictionary) -> void:
	_audio_ready = false
	if player == null:
		_update_music_button()
		return
	player.stop()
	player.stream = null
	if _asset_is_audio(asset):
		var stream := AssetLibrary.audio(id) as AudioStream
		if stream != null:
			player.stream = stream
			_audio_ready = true
	_update_music_button()


func _on_audio_finished() -> void:
	_update_music_button()


func _update_music_button() -> void:
	if _play_button == null:
		return
	var enabled := _is_audio_asset and _audio_ready and player != null and player.stream != null
	_play_button.disabled = not enabled
	if not enabled:
		_play_button.text = "播放音乐"
		_play_button.tooltip_text = "此素材没有配乐" if not _is_audio_asset else "配乐暂不可用"
	elif player.playing:
		_play_button.text = "停止音乐"
		_play_button.tooltip_text = "停止当前配乐"
	else:
		_play_button.text = "播放音乐"
		_play_button.tooltip_text = "手动播放配乐"


func _update_pause_button() -> void:
	if _pause_button == null:
		return
	_pause_button.text = "暂停动画" if _animating else "继续动画"
	_pause_button.tooltip_text = "暂停标本的呼吸与摆动" if _animating else "继续播放标本动画"


func _update_hint_text() -> void:
	if _hint_label == null:
		return
	if _light_mode:
		_hint_label.text = "拖动光源调整方向 · 双击复位光照"
	else:
		_hint_label.text = "Godot 实时 · 拖动环绕 · 滚轮缩放"


func _update_light_controls() -> void:
	if _light_toggle_button != null:
		_light_toggle_button.text = "完成" if _light_mode else "打光"
		_light_toggle_button.tooltip_text = "完成打光" if _light_mode else "手动打光"
		if _light_toggle_button.button_pressed != _light_mode:
			_light_toggle_button.set_pressed_no_signal(_light_mode)
	if _reset_sun_button != null:
		_reset_sun_button.disabled = not _light_mode
		_reset_sun_button.tooltip_text = "恢复默认光照方向" if _light_mode else "进入打光模式后可用"
	if _auto_rotate_button != null:
		if _auto_rotate_button.button_pressed != _auto_rotate:
			_auto_rotate_button.set_pressed_no_signal(_auto_rotate)
		_auto_rotate_button.tooltip_text = "停止自动旋转" if _auto_rotate else "自动旋转展示视角（不移动世界光照）"


func _update_branch_button() -> void:
	if _branch_detail_button == null:
		return
	_branch_detail_button.visible = _has_branch
	_branch_detail_button.tooltip_text = "拉近观察枝叶特写" if _has_branch else ""


func _asset_is_audio(asset: Dictionary) -> bool:
	return str(asset.get("category", "")) == "music" or str(asset.get("kind", "")) == "audio"


func _gather_materials(root: Node) -> void:
	if root == null:
		return
	if root is GeometryInstance3D:
		var gi := root as GeometryInstance3D
		_remember_material(gi.material_override)
		_remember_material(gi.material_overlay)
		if gi is MeshInstance3D:
			var mi := gi as MeshInstance3D
			for i in mi.get_surface_override_material_count():
				_remember_material(mi.get_surface_override_material(i))
			var mesh := mi.mesh
			if mesh != null:
				for i in mesh.get_surface_count():
					_remember_material(mesh.surface_get_material(i))
		elif gi is MultiMeshInstance3D:
			var mmi := gi as MultiMeshInstance3D
			if mmi.multimesh != null and mmi.multimesh.mesh != null:
				var mmesh := mmi.multimesh.mesh
				for i in mmesh.get_surface_count():
					_remember_material(mmesh.surface_get_material(i))
	for child in root.get_children():
		_gather_materials(child)


func _remember_material(material: Material) -> void:
	if material is ShaderMaterial:
		var shader_material := material as ShaderMaterial
		if not _materials.has(shader_material):
			_materials.append(shader_material)


func _apply_material_state() -> void:
	for material in _materials:
		if is_instance_valid(material):
			material.set_shader_parameter("sun", _sun_axis)
			material.set_shader_parameter("moment", _moment)


func _apply_moment_state() -> void:
	for material in _materials:
		if is_instance_valid(material):
			material.set_shader_parameter("moment", _moment)


# ------------------------------------------------------------ inspector state


func _finite_number(value: Variant) -> Variant:
	if value is bool:
		return null
	if value is int or value is float:
		var number := float(value)
		if is_finite(number):
			return number
	return null


func _default_number(asset: Dictionary, keys: Array) -> float:
	var scopes: Array = []
	var defaults: Variant = asset.get("defaults", null)
	if defaults is Dictionary:
		scopes.append(defaults)
	scopes.append(asset)
	for scope_variant in scopes:
		var scope: Dictionary = scope_variant
		for key in keys:
			if scope.has(key):
				var number: Variant = _finite_number(scope[key])
				if number != null and float(number) > 0.0:
					return float(number)
	return 0.0


func _current_asset() -> Dictionary:
	if _assets.has(current_id):
		var asset: Variant = _assets[current_id]
		if asset is Dictionary:
			return asset as Dictionary
	return {}


func _asset_is_tree(id: String) -> bool:
	if id.is_empty():
		return false
	if _assets.has(id):
		var asset: Variant = _assets[id]
		if asset is Dictionary and str((asset as Dictionary).get("category", "")) == "tree":
			return true
	return id.begins_with("tree.")


func _is_apple_id(id: String) -> bool:
	return id == "tree.apple" or id == "tree.apple-ink"


func _is_evergreen_asset(id: String, asset: Dictionary) -> bool:
	if TREE_EVERGREENS.has(_floor_key(id)):
		return true
	var kind := str(asset.get("kind", "")).to_lower()
	if kind == "evergreen" or kind == "conifer":
		return true
	var defaults: Variant = asset.get("defaults", null)
	if defaults is Dictionary:
		var data: Dictionary = defaults
		for key in ["evergreen", "conifer"]:
			if data.has(key):
				var flag: Variant = data[key]
				if flag is bool and bool(flag):
					return true
				if flag is String:
					var text := str(flag).to_lower()
					if text == "true" or text == "evergreen":
						return true
	return false


func _growth_scale_factor() -> float:
	return lerpf(0.4, 1.0, clampf(_study_age, 0.0, 1.0))


func _level_detail_factor() -> float:
	return float(TREE_LEVEL_DETAIL.get(_study_level, 1.0))


func _effective_leaf_factor() -> float:
	# sprays.gdshader already thins study_leaf by season; only apply decline here.
	return clampf(1.0 - _study_decline, 0.0, 1.0)


func _effective_fruit_count() -> float:
	var age_factor := clampf(_study_age, 0.0, 1.0)
	var season_factor := 1.0
	match _study_season:
		"spring":
			season_factor = 0.8
		"summer":
			season_factor = 1.0
		"autumn":
			season_factor = 0.65
		"winter":
			season_factor = 0.0
		_:
			season_factor = 1.0
	var decline_factor := clampf(1.0 - _study_decline, 0.0, 1.0)
	return clampf(_inspector_fruit * age_factor * season_factor * decline_factor, 0.0, MAX_FRUIT)


func _reset_inspector_state_for(id: String) -> void:
	_inspector_asset_id = id
	_inspector_wind = 1.0
	_inspector_fruit = MAX_FRUIT
	_inspector_density = 1.0
	_study_age = 1.0
	_study_season = "auto"
	_study_decline = 0.0
	_study_level = "near"
	_tree_height_ratio = 1.0
	_tree_radius_ratio = 1.0
	_house_width_ratio = 1.0
	_house_tall_ratio = 1.0
	_house_depth_ratio = 1.0
	_crown_light_pending = false
	_crown_light_timer = 0.0


func _capture_model_base_transform() -> void:
	if model == null or not is_instance_valid(model):
		return
	_model_base_scale = model.scale
	_model_base_position = model.position
	var local_bounds := _bounds_of_node(model)
	_model_local_min_y = local_bounds.position.y
	_model_local_size = local_bounds.size
	_model_ground_y = _model_base_position.y + _model_local_min_y * _model_base_scale.y


func _apply_inspector_params(params: Dictionary) -> bool:
	var asset := _current_asset()
	var category := str(asset.get("category", ""))
	var is_tree := category == "tree" or current_id.begins_with("tree.")
	var is_house := category == "house" or current_id.begins_with("house.")

	var next_height_ratio := _tree_height_ratio
	var next_radius_ratio := _tree_radius_ratio
	var next_width_ratio := _house_width_ratio
	var next_tall_ratio := _house_tall_ratio
	var next_depth_ratio := _house_depth_ratio
	var next_wind := _inspector_wind
	var next_fruit := _inspector_fruit
	var next_density := _inspector_density

	if is_tree and (params.has("height") or params.has("stature")):
		var height_value: Variant = params.get("height", params.get("stature"))
		var height_number: Variant = _finite_number(height_value)
		if height_number == null:
			return false
		var height_base := _default_number(asset, ["height", "stature"])
		if height_base <= 0.0:
			height_base = 1.0
		next_height_ratio = clampf(float(height_number) / height_base, 0.15, 4.0)
	if is_tree and (params.has("radius") or params.has("spread")):
		var radius_value: Variant = params.get("radius", params.get("spread"))
		var radius_number: Variant = _finite_number(radius_value)
		if radius_number == null:
			return false
		var radius_base := _default_number(asset, ["radius", "spread"])
		if radius_base <= 0.0:
			radius_base = 1.0
		next_radius_ratio = clampf(float(radius_number) / radius_base, 0.15, 4.0)

	if is_house:
		if params.has("width"):
			var width_number: Variant = _finite_number(params["width"])
			if width_number == null:
				return false
			var width_base := _default_number(asset, ["width"])
			if width_base <= 0.0:
				width_base = 1.0
			next_width_ratio = clampf(float(width_number) / width_base, 0.15, 4.0)
		if params.has("tall") or params.has("height"):
			var tall_value: Variant = params.get("tall", params.get("height"))
			var tall_number: Variant = _finite_number(tall_value)
			if tall_number == null:
				return false
			var tall_base := _default_number(asset, ["tall", "height"])
			if tall_base <= 0.0:
				tall_base = 1.0
			next_tall_ratio = clampf(float(tall_number) / tall_base, 0.15, 4.0)
		if params.has("depth"):
			var depth_number: Variant = _finite_number(params["depth"])
			if depth_number == null:
				return false
			var depth_base := _default_number(asset, ["depth"])
			if depth_base <= 0.0:
				depth_base = 1.0
			next_depth_ratio = clampf(float(depth_number) / depth_base, 0.15, 4.0)

	if params.has("wind"):
		var wind_number: Variant = _finite_number(params["wind"])
		if wind_number == null:
			return false
		next_wind = clampf(float(wind_number), 0.0, 4.0)
	if params.has("fruit"):
		var fruit_number: Variant = _finite_number(params["fruit"])
		if fruit_number == null:
			return false
		next_fruit = clampf(float(fruit_number), 0.0, MAX_FRUIT)
	if params.has("density"):
		var density_number: Variant = _finite_number(params["density"])
		if density_number == null:
			return false
		next_density = clampf(float(density_number), MIN_DENSITY, MAX_DENSITY)

	_tree_height_ratio = next_height_ratio
	_tree_radius_ratio = next_radius_ratio
	_house_width_ratio = next_width_ratio
	_house_tall_ratio = next_tall_ratio
	_house_depth_ratio = next_depth_ratio
	_inspector_wind = next_wind
	_inspector_fruit = next_fruit
	_inspector_density = next_density
	_apply_inspector_state()
	return true


func _apply_inspector_growth(growth: Dictionary) -> bool:
	var next_age := _study_age
	var next_season := _study_season
	var next_decline := _study_decline
	if growth.has("age"):
		var age_number: Variant = _finite_number(growth["age"])
		if age_number == null:
			return false
		next_age = clampf(float(age_number), 0.0, 1.0)
	if growth.has("season"):
		var season_value: Variant = growth["season"]
		if not (season_value is String):
			return false
		var season_key := str(season_value).to_lower()
		if not STUDY_SEASONS.has(season_key):
			return false
		next_season = season_key
	if growth.has("decline"):
		var decline_number: Variant = _finite_number(growth["decline"])
		if decline_number == null:
			return false
		next_decline = clampf(float(decline_number), 0.0, 1.0)
	_study_age = next_age
	_study_season = next_season
	_study_decline = next_decline
	_apply_inspector_state()
	return true


func _set_inspector_level(level: String) -> bool:
	var key := level.to_lower()
	if not TREE_LEVELS.has(key):
		return false
	_study_level = key
	_apply_inspector_state()
	return true


func _shader_uniform_names(shader: Shader) -> Dictionary:
	var names: Dictionary = {}
	if shader == null:
		return names
	for entry in shader.get_shader_uniform_list():
		if entry is Dictionary:
			var uniform_name := str((entry as Dictionary).get("name", ""))
			if not uniform_name.is_empty():
				names[uniform_name] = true
	return names


func _set_tree_lod_bias(root: Node, bias: float) -> void:
	if root == null:
		return
	if root is GeometryInstance3D:
		(root as GeometryInstance3D).lod_bias = bias
	for child in root.get_children():
		_set_tree_lod_bias(child, bias)


func _apply_inspector_materials(is_tree: bool) -> void:
	var season_code := float(STUDY_SEASONS.get(_study_season, 0.0))
	if _study_season == "winter" and _is_evergreen_asset(current_id, _current_asset()):
		season_code = 0.0
	var leaf := _effective_leaf_factor()
	var detail := _level_detail_factor() if is_tree else 1.0
	var density := clampf(_inspector_density * detail, 0.0, 2.0)
	var fruit := _effective_fruit_count()
	var apple := _is_apple_id(_model_id)
	for material in _materials:
		if not is_instance_valid(material) or material.shader == null:
			continue
		var shader := material.shader
		var shader_path := shader.resource_path
		if is_tree:
			var uniforms := _shader_uniform_names(shader)
			var spray := (
				uniforms.has("study_density")
				or uniforms.has("study_leaf")
				or uniforms.has("study_season")
				or shader_path.to_lower().contains("spray")
			)
			if spray:
				material.set_shader_parameter("study_density", density)
				material.set_shader_parameter("study_leaf", leaf)
				material.set_shader_parameter("study_season", season_code)
		if apple and shader_path == "res://gallery/solid.gdshader":
			material.set_shader_parameter("study_apple", true)
			var apple_start := 3420 if _model_id == "tree.apple-ink" else 19260
			material.set_shader_parameter("study_apple_start", apple_start)
			material.set_shader_parameter("study_fruit", fruit)


func _apply_inspector_state() -> void:
	var asset := _current_asset()
	var category := str(asset.get("category", ""))
	var is_tree := category == "tree" or current_id.begins_with("tree.")
	var is_house := category == "house" or current_id.begins_with("house.")
	if model != null and is_instance_valid(model) and _model_id == current_id and _model_id == _inspector_asset_id:
		var scale_multiplier := Vector3.ONE
		if is_tree:
			var age_scale := _growth_scale_factor()
			scale_multiplier = Vector3(
				_tree_radius_ratio * age_scale,
				_tree_height_ratio * age_scale,
				_tree_radius_ratio * age_scale
			)
		elif is_house:
			scale_multiplier = Vector3(_house_width_ratio, _house_tall_ratio, _house_depth_ratio)
		model.scale = _model_base_scale * scale_multiplier
		model.position = _model_base_position
		model.position.y = _model_ground_y - _model_local_min_y * model.scale.y
		if is_tree:
			var bias := 1.0
			var detail := _level_detail_factor()
			if detail < 0.999:
				bias = clampf(1.0 / maxf(detail, 0.1), 1.0, 4.0)
			_set_tree_lod_bias(model, bias)
		_apply_inspector_materials(is_tree)


func _apply_crown_light_now() -> void:
	if model == null or not is_instance_valid(model):
		return
	if _model_id.is_empty() or _model_id != current_id:
		return
	if not _asset_is_tree(_model_id):
		return
	CrownLight.apply(model, _sun_axis)


func _schedule_crown_light_update() -> void:
	if not _asset_is_tree(current_id):
		return
	if model == null or not is_instance_valid(model) or _model_id != current_id:
		return
	_crown_light_pending = true
	_crown_light_timer = CROWN_LIGHT_DEBOUNCE


func _update_sun_light() -> void:
	if sun == null:
		return
	var up := Vector3.FORWARD if absf(_sun_axis.y) > 0.999 else Vector3.UP
	sun.position = _focus + _sun_axis * maxf(10.0, _distance * 0.65)
	sun.look_at(_focus, up)
	sun.directional_shadow_max_distance = maxf(60.0, _distance + _bounds.size.length() + 12.0)


func _prepare_visuals(id: String, asset: Dictionary, used_fallback: bool) -> void:
	var kind := str(asset.get("kind", ""))
	var category := str(asset.get("category", ""))
	_update_environment_for_asset(id, asset)
	var bounds: AABB
	if used_fallback:
		bounds = _bounds_of_node(model)
	else:
		var view_bounds = model.get_meta("view_bounds", null) if model != null and model.has_meta("view_bounds") else null
		if view_bounds is AABB and _valid_bounds(view_bounds):
			bounds = view_bounds
		else:
			bounds = AssetLibrary.bounds(id)
			if not _valid_bounds(bounds):
				bounds = _bounds_of_node(model)
	if not _valid_bounds(bounds):
		bounds = AABB(Vector3(-1.0, -1.0, -1.0), Vector3(2.0, 2.0, 2.0))
	_bounds = bounds
	if id in ["nature.dale", "nature.coast", "nature.painted-ground", "nature.painted-trail", "plant.valley-grass", "plant.wind-swath"]:
		var center := bounds.get_center()
		var half := bounds.size * 0.5
		var specimen_rect := Vector4(center.x, center.z, half.x, half.z)
		for material in _materials:
			if not is_instance_valid(material) or material.shader == null:
				continue
			var shader_path := material.shader.resource_path
			if shader_path == "res://gallery/solid.gdshader" or shader_path == "res://gallery/instances.gdshader":
				material.set_shader_parameter("specimen_rect", specimen_rect)

	var dim := bounds.size
	_has_branch = kind == "foliage" or id == "tree.windswept-pine"
	if _has_branch:
		var framing: Vector4 = BRANCH_FRAMING.get(_floor_key(id), BRANCH_DEFAULT)
		_branch_offset = Vector3(framing.x, framing.y, framing.z) * dim
		_branch_near = framing.w
	else:
		_branch_offset = Vector3.ZERO
		_branch_near = 0.0
	_update_branch_button()
	var angles := _view_angles(id, kind)
	_base_yaw = angles.x
	_base_pitch = angles.y
	_min_pitch = 0.15 if kind == "trail" or kind == "terrain" else -0.24

	var h := dim.y * cos(_base_pitch) + dim.z * absf(sin(_base_pitch))
	var is_tree := category == "tree"
	var is_plant := category == "plant"
	var scale_value := 0.0
	if is_tree:
		scale_value = maxf(dim.y * 1.13, dim.x * 0.94)
	else:
		scale_value = maxf(h, maxf(dim.x * 0.89, dim.z * 0.66)) * 1.19
	if kind == "wolf":
		scale_value = 2.24
	elif kind == "gltf":
		scale_value = maxf(scale_value, sqrt(dim.x * dim.x + dim.z * dim.z) * 1.04)
	elif kind == "fire":
		scale_value = 1.53
	elif kind == "water":
		scale_value = 11.4
	elif kind == "plant":
		scale_value *= 1.06
	if id == "house.hilltown":
		scale_value = 1.03 * maxf(dim.x * 0.888, maxf(dim.z * 0.73, h))
	_fit_scale = maxf(scale_value, 0.02)

	_focus = bounds.get_center()
	_show_floor = not (kind in NO_FLOOR_KINDS)
	_casts_shadow = _show_floor and _has_renderable_mesh(model)
	if is_tree and _casts_shadow:
		_focus.y *= 0.97
	if kind == "fire":
		_focus = Vector3(0.0, 0.47, 0.0)

	if kind == "cloudBank":
		_distance = maxf(22.0, _fit_scale * 2.0)
	elif category == "house" or kind == "riven":
		_distance = maxf(22.0, dim.length() * 0.67)
	else:
		_distance = 22.0

	if _floor_mesh != null and _floor_material != null:
		_floor_mesh.visible = _show_floor and _camera_pitch > 0.0
		if _show_floor:
			var extent := maxf(dim.x, maxf(dim.y, dim.z))
			var plane_size := clampf(extent * 8.0, 80.0, 2400.0)
			_floor_plane.size = Vector2(plane_size, plane_size)
			var epsilon := maxf(0.002, dim.length() * 0.0004)
			_floor_mesh.position = Vector3(_focus.x, bounds.position.y - epsilon, _focus.z)

			var patch_center := Vector3.ZERO
			if is_tree and kind == "windswept":
				patch_center.x = -dim.x * 0.269
			var patch_size := Vector2.ZERO
			if is_tree or is_plant:
				var patch_w := 0.0
				if is_tree:
					patch_w = minf(0.8 * dim.y, 1.33 * maxf(dim.x, dim.z))
				else:
					patch_w = maxf(dim.x, dim.z) * 1.29
				var marks_texture: Texture2D = null
				var marks_path := "res://gallery/floors/" + id + ".png"
				if ResourceLoader.exists(marks_path):
					var resource: Resource = load(marks_path)
					if resource is Texture2D:
						marks_texture = resource as Texture2D
				elif FileAccess.file_exists(marks_path):
					var image := Image.load_from_file(marks_path)
					if image != null:
						marks_texture = ImageTexture.create_from_image(image)
				if marks_texture != null:
					var patch_h := dim.z * 1.22 if kind == "hedgerow" else patch_w * 0.94
					patch_size = Vector2(patch_w, patch_h)
					_floor_material.set_shader_parameter("marks", marks_texture)

			var key := _floor_key(id)
			var needle := FLOOR_NEEDLES.has(key)
			var weather := FLOOR_WEATHER_PLANT
			if needle and key != "larch":
				weather = FLOOR_WEATHER_NEEDLE
			elif is_tree:
				weather = FLOOR_WEATHER_TREE
			var pigment: Array = FLOOR_PIGMENT_NEEDLE if needle else FLOOR_PIGMENT_DEFAULT
			if FLOOR_PALETTE.has(key):
				pigment = FLOOR_PALETTE[key]
			var umber: Color = pigment[0]
			var gold: Color = pigment[1]
			_floor_material.set_shader_parameter("patch_center", patch_center)
			_floor_material.set_shader_parameter("contact_radius", minf(dim.x, dim.z) * 0.38)
			_floor_material.set_shader_parameter("patch_size", patch_size)
			_floor_material.set_shader_parameter("weather", weather)
			_floor_material.set_shader_parameter("umber", Vector3(umber.r, umber.g, umber.b))
			_floor_material.set_shader_parameter("gold", Vector3(gold.r, gold.g, gold.b))


func _view_angles(id: String, kind: String) -> Vector2:
	if VIEWS_BY_ID.has(id):
		return VIEWS_BY_ID[id]
	if VIEW_ALIASES.has(id):
		var alias := str(VIEW_ALIASES[id])
		if VIEWS_BY_KIND.has(alias):
			return VIEWS_BY_KIND[alias]
	if VIEWS_BY_KIND.has(kind):
		return VIEWS_BY_KIND[kind]
	if SHRINE_VIEWS.has(id):
		return SHRINE_VIEWS[id]
	return Vector2(0.0, 0.156)


func _floor_key(id: String) -> String:
	var key := id.get_slice(".", 1)
	if key.ends_with("-ink"):
		key = key.trim_suffix("-ink")
	return key


func _valid_bounds(bounds: AABB) -> bool:
	return (
		is_finite(bounds.position.x) and is_finite(bounds.position.y) and is_finite(bounds.position.z)
		and is_finite(bounds.size.x) and is_finite(bounds.size.y) and is_finite(bounds.size.z)
		and bounds.size.length() > 0.001
	)


func _has_renderable_mesh(root: Node) -> bool:
	if root is MeshInstance3D:
		return (root as MeshInstance3D).mesh != null
	if root is MultiMeshInstance3D:
		var mmi := root as MultiMeshInstance3D
		return mmi.multimesh != null and mmi.multimesh.mesh != null
	for child in root.get_children():
		if _has_renderable_mesh(child):
			return true
	return false


func _bounds_of_node(root: Node3D) -> AABB:
	if root == null or not root.is_inside_tree():
		return AABB(Vector3(-1.0, -1.0, -1.0), Vector3(2.0, 2.0, 2.0))
	var inverse := root.global_transform.affine_inverse()
	var merged := AABB()
	var found := false
	var stack: Array[Node] = [root]
	while not stack.is_empty():
		var node: Node = stack.pop_back()
		if node is MeshInstance3D:
			var mi := node as MeshInstance3D
			if mi.mesh != null:
				var box: AABB = (inverse * mi.global_transform) * mi.get_aabb()
				if found:
					merged = merged.merge(box)
				else:
					merged = box
					found = true
		elif node is MultiMeshInstance3D:
			var mmi := node as MultiMeshInstance3D
			if mmi.multimesh != null:
				var mm_box: AABB = (inverse * mmi.global_transform) * mmi.get_aabb()
				if found:
					merged = merged.merge(mm_box)
				else:
					merged = mm_box
					found = true
		for child in node.get_children():
			stack.append(child)
	if not found:
		return AABB(Vector3(-1.0, -1.0, -1.0), Vector3(2.0, 2.0, 2.0))
	return merged


func _simple_material(color: Color, roughness: float = 0.8, metallic: float = 0.0) -> StandardMaterial3D:
	var material := StandardMaterial3D.new()
	material.albedo_color = color
	material.roughness = roughness
	material.metallic = metallic
	material.metallic_specular = 0.35
	return material


func _add_primitive(parent: Node3D, mesh: Mesh, material: Material, pos: Vector3, rot: Vector3 = Vector3.ZERO) -> MeshInstance3D:
	var instance := MeshInstance3D.new()
	instance.mesh = mesh
	instance.material_override = material
	instance.position = pos
	instance.rotation = rot
	parent.add_child(instance)
	return instance


func _make_audio_specimen() -> Node3D:
	var root := Node3D.new()
	root.name = "MusicSpecimen"
	var pine := _simple_material(Color("1b342a"), 0.78)
	var gold := _simple_material(Color("c49a5e"), 0.48, 0.18)
	var cream := _simple_material(Color("eee3cb"), 0.86)
	var wood := _simple_material(Color("8a6c4c"), 0.82)

	var base_mesh := CylinderMesh.new()
	base_mesh.top_radius = 1.02
	base_mesh.bottom_radius = 1.16
	base_mesh.height = 0.16
	base_mesh.radial_segments = 64
	_add_primitive(root, base_mesh, pine, Vector3(0.0, 0.08, 0.0))

	var trim_mesh := CylinderMesh.new()
	trim_mesh.top_radius = 0.9
	trim_mesh.bottom_radius = 0.94
	trim_mesh.height = 0.035
	trim_mesh.radial_segments = 64
	_add_primitive(root, trim_mesh, gold, Vector3(0.0, 0.178, 0.0))

	var post_mesh := BoxMesh.new()
	post_mesh.size = Vector3(0.12, 0.52, 0.16)
	_add_primitive(root, post_mesh, wood, Vector3(0.0, 0.46, 0.0))

	var ring_mesh := TorusMesh.new()
	ring_mesh.inner_radius = 0.64
	ring_mesh.outer_radius = 0.82
	ring_mesh.rings = 64
	ring_mesh.ring_segments = 18
	_add_primitive(root, ring_mesh, gold, Vector3(0.0, 1.44, 0.0), Vector3(PI * 0.5, 0.0, 0.0))

	var disc_mesh := CylinderMesh.new()
	disc_mesh.top_radius = 0.62
	disc_mesh.bottom_radius = 0.62
	disc_mesh.height = 0.1
	disc_mesh.radial_segments = 64
	_add_primitive(root, disc_mesh, cream, Vector3(0.0, 1.44, 0.0), Vector3(PI * 0.5, 0.0, 0.0))

	var hub_mesh := CylinderMesh.new()
	hub_mesh.top_radius = 0.15
	hub_mesh.bottom_radius = 0.15
	hub_mesh.height = 0.15
	hub_mesh.radial_segments = 32
	_add_primitive(root, hub_mesh, gold, Vector3(0.0, 1.44, 0.0), Vector3(PI * 0.5, 0.0, 0.0))

	var pin_mesh := CylinderMesh.new()
	pin_mesh.top_radius = 0.055
	pin_mesh.bottom_radius = 0.055
	pin_mesh.height = 0.19
	pin_mesh.radial_segments = 24
	_add_primitive(root, pin_mesh, pine, Vector3(0.0, 1.44, 0.0), Vector3(PI * 0.5, 0.0, 0.0))
	return root


func _make_placeholder_specimen() -> Node3D:
	var root := Node3D.new()
	root.name = "SpecimenPlaceholder"
	var pine := _simple_material(Color("1b342a"), 0.8)
	var gold := _simple_material(Color("c49a5e"), 0.55, 0.12)
	var cream := _simple_material(Color("eee3cb"), 0.9)

	var base := CylinderMesh.new()
	base.top_radius = 0.78
	base.bottom_radius = 0.9
	base.height = 0.18
	base.radial_segments = 48
	_add_primitive(root, base, pine, Vector3(0.0, 0.09, 0.0))

	var lower := CylinderMesh.new()
	lower.top_radius = 0.0
	lower.bottom_radius = 0.68
	lower.height = 1.35
	lower.radial_segments = 32
	_add_primitive(root, lower, pine, Vector3(0.0, 0.855, 0.0))

	var upper := CylinderMesh.new()
	upper.top_radius = 0.0
	upper.bottom_radius = 0.48
	upper.height = 1.05
	upper.radial_segments = 32
	_add_primitive(root, upper, cream, Vector3(0.0, 1.645, 0.0))

	var tip := SphereMesh.new()
	tip.radius = 0.2
	tip.height = 0.4
	tip.radial_segments = 32
	tip.rings = 16
	_add_primitive(root, tip, gold, Vector3(0.0, 2.24, 0.0))
	return root


func _update_camera() -> void:
	if camera == null:
		return
	if _floor_mesh != null:
		_floor_mesh.visible = _show_floor and _camera_pitch > 0.0
	var viewport_size := _viewport_size()
	var rect := _stage_rect
	var rect_w := maxf(rect.size.x, 1.0)
	var rect_h := maxf(rect.size.y, 1.0)
	var aspect := rect_w / rect_h
	var margin := 1.0
	if _casts_shadow and not _clean_mode:
		margin = 1.0 + minf(0.26, 65.0 / rect_h)
	var fit := maxf(margin, 1.12 / aspect)
	var visible_height := maxf(_fit_scale, 0.01) / maxf(_camera_zoom, 0.01) * fit

	camera.projection = Camera3D.PROJECTION_ORTHOGONAL
	camera.size = visible_height * (viewport_size.y / rect_h)
	camera.near = 0.01
	camera.far = maxf(150.0, _distance * 2.1)

	var dir := Vector3(
		sin(_camera_yaw) * cos(_camera_pitch),
		sin(_camera_pitch),
		cos(_camera_yaw) * cos(_camera_pitch)
	).normalized()
	var look := _focus
	if _has_branch:
		look += _branch_offset * smoothstep(1.0, _branch_near, _camera_zoom)
	camera.position = look + dir * _distance
	camera.look_at(look, Vector3.UP)

	var dx := rect.get_center().x - viewport_size.x * 0.5
	var dy := rect.get_center().y - viewport_size.y * 0.5
	var world_per_pixel := camera.size / maxf(viewport_size.y, 1.0)
	camera.h_offset = -dx * world_per_pixel
	camera.v_offset = dy * world_per_pixel
	_sync_sun_dial()


func _viewport_size() -> Vector2:
	var size := get_viewport().get_visible_rect().size
	if size.x < 1.0 or size.y < 1.0:
		return Vector2(1280.0, 900.0)
	return size


# --------------------------------------------------------------------- input


func _input(event: InputEvent) -> void:
	if not _orbiting or _light_mode:
		return
	if event is InputEventMouseMotion:
		var motion := event as InputEventMouseMotion
		orbit_view(motion.relative.x, motion.relative.y)
		get_viewport().set_input_as_handled()
	elif event is InputEventMouseButton:
		var button := event as InputEventMouseButton
		if button.button_index == MOUSE_BUTTON_LEFT and not button.pressed:
			_orbiting = false
			get_viewport().set_input_as_handled()


func _unhandled_input(event: InputEvent) -> void:
	if not (event is InputEventMouseButton):
		return
	var button := event as InputEventMouseButton
	if not _stage_rect.has_point(button.position):
		return
	if button.button_index == MOUSE_BUTTON_LEFT and button.pressed:
		if _light_mode:
			return
		_orbiting = true
		get_viewport().set_input_as_handled()
	elif button.pressed and button.button_index == MOUSE_BUTTON_WHEEL_UP:
		zoom_view(1.12)
		get_viewport().set_input_as_handled()
	elif button.pressed and button.button_index == MOUSE_BUTTON_WHEEL_DOWN:
		zoom_view(1.0 / 1.12)
		get_viewport().set_input_as_handled()


func _process(delta: float) -> void:
	if _search != null:
		var current_text := _search.text
		if current_text != _last_search_text:
			_on_search_changed(current_text)
	if _auto_rotate and not _orbiting and not _light_mode:
		_camera_yaw = wrapf(_camera_yaw + delta * 0.47, -PI, PI)
		_update_camera()
	if _animating and model != null and is_instance_valid(model):
		_moment += delta * _inspector_wind
		_apply_moment_state()
	if _crown_light_pending:
		_crown_light_timer -= delta
		if _crown_light_timer <= 0.0:
			_crown_light_pending = false
			_crown_light_timer = 0.0
			_apply_crown_light_now()


func _capture_and_quit() -> void:
	for i in 3:
		await RenderingServer.frame_post_draw
	var texture := get_viewport().get_texture()
	if texture != null:
		var image := texture.get_image()
		if image != null:
			var err := image.save_png(_capture_path)
			if err != OK:
				push_error("无法保存捕获图像：%s（%s）" % [_capture_path, error_string(err)])
	get_tree().quit()


# ---------------------------------------------------------------- UI building


func _make_fonts() -> void:
	if OS.has_feature("web"):
		var web_font := ResourceLoader.load("res://gallery/SC.otf") as Font
		if web_font == null:
			push_error("gallery: missing web font: res://gallery/SC.otf")
		_font_sans = web_font
		_font_serif = web_font
		return

	var sans := SystemFont.new()
	sans.font_names = PackedStringArray([
		"Noto Sans CJK SC", "Noto Sans SC", "Source Han Sans SC",
		"Microsoft YaHei", "PingFang SC", "WenQuanYi Micro Hei", "sans-serif",
	])
	sans.font_weight = 400
	sans.allow_system_fallback = true
	sans.antialiasing = TextServer.FONT_ANTIALIASING_GRAY
	_font_sans = sans

	var serif := SystemFont.new()
	serif.font_names = PackedStringArray([
		"Noto Serif CJK SC", "Noto Serif SC", "Source Han Serif SC",
		"Songti SC", "STSong", "SimSun", "serif",
	])
	serif.font_weight = 600
	serif.allow_system_fallback = true
	serif.antialiasing = TextServer.FONT_ANTIALIASING_GRAY
	_font_serif = serif


func _build_ui() -> void:
	_ui_layer = CanvasLayer.new()
	_ui_layer.name = "Interface"
	_ui_layer.layer = 10
	add_child(_ui_layer)

	_ui_root = Control.new()
	_ui_root.name = "GalleryUI"
	_ui_root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var theme := Theme.new()
	theme.default_font = _font_sans
	theme.default_font_size = 15
	_ui_root.theme = theme
	_ui_layer.add_child(_ui_root)
	_ui_root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)

	_build_sidebar()
	_build_mobile_header()
	_build_info_panel()
	_build_sun_dial()
	_build_controls()
	if OS.has_feature("web"):
		_build_web_status()
	_refresh_list()
	_update_pause_button()
	_update_music_button()
	_update_light_controls()


func _build_sun_dial() -> void:
	_sun_dial = preload("res://gallery/sun_dial.gd").new()
	_sun_dial.name = "SunDial"
	_sun_dial.visible = false
	_ui_root.add_child(_sun_dial)
	_sun_dial.direction_changed.connect(_on_sun_direction_changed)
	_sun_dial.reset_requested.connect(reset_sun)


func _build_web_status() -> void:
	_web_status_label = _label("", 16, PARCHMENT_HI, _font_sans)
	_web_status_label.name = "WebStatus"
	_web_status_label.z_index = 100
	_web_status_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_web_status_label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	_web_status_label.add_theme_stylebox_override("normal", _flat(Color(0.07, 0.12, 0.1, 0.94), 12, GOLD, 1, 20, 12))
	_web_status_label.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_web_status_label.visible = false
	_web_status_label.gui_input.connect(_on_web_status_input)
	_ui_layer.add_child(_web_status_label)


func _build_sidebar() -> void:
	_sidebar = PanelContainer.new()
	_sidebar.name = "LibraryPanel"
	var side_style := _flat(PINE, 0)
	side_style.border_width_right = 1
	side_style.border_color = Color("223a30")
	_sidebar.add_theme_stylebox_override("panel", side_style)
	_ui_root.add_child(_sidebar)

	var outer := MarginContainer.new()
	outer.add_theme_constant_override("margin_left", 22)
	outer.add_theme_constant_override("margin_top", 22)
	outer.add_theme_constant_override("margin_right", 20)
	outer.add_theme_constant_override("margin_bottom", 18)
	_sidebar.add_child(outer)

	_sidebar_box = VBoxContainer.new()
	_sidebar_box.add_theme_constant_override("separation", 12)
	outer.add_child(_sidebar_box)

	var brand_row := HBoxContainer.new()
	brand_row.add_theme_constant_override("separation", 8)
	_sidebar_box.add_child(brand_row)

	var brand := _label("林间集", 31, PINE_TEXT, _font_serif)
	brand.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	brand_row.add_child(brand)

	var count := _label("%d 件" % _asset_ids.size(), 12, GOLD, _font_sans)
	count.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	brand_row.add_child(count)

	var subtitle := _label("自然素材图鉴", 12, PINE_MUTED, _font_sans)
	_sidebar_box.add_child(subtitle)

	_search = _make_search()
	_sidebar_box.add_child(_search)

	var filter_caption := _label("分类", 11, PINE_DIM, _font_sans)
	_sidebar_box.add_child(filter_caption)

	_desktop_filter_host = VBoxContainer.new()
	_desktop_filter_host.name = "FilterHost"
	_desktop_filter_host.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_sidebar_box.add_child(_desktop_filter_host)

	_filter_flow = HFlowContainer.new()
	_filter_flow.name = "Categories"
	_filter_flow.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_filter_flow.add_theme_constant_override("h_separation", 6)
	_filter_flow.add_theme_constant_override("v_separation", 6)
	_desktop_filter_host.add_child(_filter_flow)
	_build_filters()

	_sidebar_box.add_child(_divider(PINE_LINE))

	var list_header := HBoxContainer.new()
	list_header.add_theme_constant_override("separation", 8)
	_sidebar_box.add_child(list_header)

	var list_title := _label("素材", 12, PINE_MUTED, _font_sans)
	list_header.add_child(list_title)

	_list_count_label = _label("", 12, GOLD, _font_sans)
	_list_count_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	_list_count_label.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	list_header.add_child(_list_count_label)

	_desktop_asset_host = VBoxContainer.new()
	_desktop_asset_host.name = "AssetHost"
	_desktop_asset_host.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_desktop_asset_host.size_flags_vertical = Control.SIZE_EXPAND_FILL
	_sidebar_box.add_child(_desktop_asset_host)

	_asset_scroll = ScrollContainer.new()
	_asset_scroll.name = "AssetList"
	_asset_scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	_asset_scroll.vertical_scroll_mode = ScrollContainer.SCROLL_MODE_AUTO
	_asset_scroll.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_asset_scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
	_desktop_asset_host.add_child(_asset_scroll)

	_asset_flow = HFlowContainer.new()
	_asset_flow.name = "Assets"
	_asset_flow.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_asset_flow.add_theme_constant_override("h_separation", 0)
	_asset_flow.add_theme_constant_override("v_separation", 4)
	_asset_scroll.add_child(_asset_flow)
	_build_asset_list()
	_style_scrollbars(_asset_scroll, Color(0.95, 0.9, 0.8, 0.32), 5.0, Color(1.0, 1.0, 1.0, 0.025))


func _build_mobile_header() -> void:
	_mobile_header = PanelContainer.new()
	_mobile_header.name = "CompactHeader"
	var header_style := _flat(PINE, 0)
	header_style.border_width_bottom = 1
	header_style.border_color = Color("223a30")
	_mobile_header.add_theme_stylebox_override("panel", header_style)
	_mobile_header.visible = false
	_ui_root.add_child(_mobile_header)

	var outer := MarginContainer.new()
	outer.add_theme_constant_override("margin_left", 14)
	outer.add_theme_constant_override("margin_top", 8)
	outer.add_theme_constant_override("margin_right", 14)
	outer.add_theme_constant_override("margin_bottom", 8)
	_mobile_header.add_child(outer)

	_mobile_box = VBoxContainer.new()
	_mobile_box.add_theme_constant_override("separation", 6)
	outer.add_child(_mobile_box)

	var brand_row := HBoxContainer.new()
	brand_row.add_theme_constant_override("separation", 8)
	brand_row.custom_minimum_size.y = 30.0
	_mobile_box.add_child(brand_row)

	var brand := _label("林间集", 23, PINE_TEXT, _font_serif)
	brand.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	brand.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	brand_row.add_child(brand)

	var count := _label("%d 件" % _asset_ids.size(), 11, GOLD, _font_sans)
	count.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	brand_row.add_child(count)

	_mobile_filter_scroll = ScrollContainer.new()
	_mobile_filter_scroll.name = "CategoryStrip"
	_mobile_filter_scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_AUTO
	_mobile_filter_scroll.vertical_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	_mobile_filter_scroll.custom_minimum_size = Vector2(0.0, 35.0)
	_mobile_filter_scroll.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_mobile_box.add_child(_mobile_filter_scroll)
	_style_scrollbars(_mobile_filter_scroll, Color(0.95, 0.9, 0.8, 0.32), 5.0, Color(1.0, 1.0, 1.0, 0.025))


func _build_info_panel() -> void:
	_info_panel = PanelContainer.new()
	_info_panel.name = "DetailsPanel"
	_info_panel.add_theme_stylebox_override("panel", _make_info_style(false))
	_ui_root.add_child(_info_panel)

	_info_margin = MarginContainer.new()
	_info_margin.add_theme_constant_override("margin_left", 28)
	_info_margin.add_theme_constant_override("margin_top", 34)
	_info_margin.add_theme_constant_override("margin_right", 28)
	_info_margin.add_theme_constant_override("margin_bottom", 26)
	_info_panel.add_child(_info_margin)

	_info_box = VBoxContainer.new()
	_info_box.add_theme_constant_override("separation", 12)
	_info_margin.add_child(_info_box)

	_info_kicker = _label("", 12, Color("7d6a4f"), _font_sans)
	_info_kicker.name = "AssetKicker"
	_info_box.add_child(_info_kicker)

	_info_title = _label("", 33, INK, _font_serif)
	_info_title.name = "AssetTitle"
	_info_box.add_child(_info_title)

	_meta_row = HBoxContainer.new()
	_meta_row.add_theme_constant_override("separation", 8)
	_info_box.add_child(_meta_row)

	_info_seed = _label("种子 未指定", 12, INK_SOFT, _font_sans)
	_info_seed.name = "SeedInfo"
	_info_seed.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	_meta_row.add_child(_make_pill(_info_seed))

	_info_version = _label("版本 v1", 12, INK_SOFT, _font_sans)
	_info_version.name = "VersionInfo"
	_info_version.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	_meta_row.add_child(_make_pill(_info_version))

	_info_box.add_child(_divider(PARCHMENT_LINE))

	_intro_heading = HBoxContainer.new()
	_intro_heading.add_theme_constant_override("separation", 8)
	_info_box.add_child(_intro_heading)

	var rule := ColorRect.new()
	rule.color = GOLD
	rule.custom_minimum_size = Vector2(18.0, 2.0)
	rule.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	rule.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_intro_heading.add_child(rule)

	var heading := _label("标本志", 12, Color("8a7658"), _font_sans)
	_intro_heading.add_child(heading)

	_intro_scroll = ScrollContainer.new()
	_intro_scroll.name = "IntroScroll"
	_intro_scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	_intro_scroll.vertical_scroll_mode = ScrollContainer.SCROLL_MODE_AUTO
	_intro_scroll.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_intro_scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
	_info_box.add_child(_intro_scroll)

	_info_intro = Label.new()
	_info_intro.name = "AssetIntro"
	_info_intro.text = ""
	_info_intro.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_info_intro.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_info_intro.custom_minimum_size = Vector2(80.0, 0.0)
	_info_intro.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_info_intro.add_theme_font_override("font", _font_sans)
	_info_intro.add_theme_font_size_override("font_size", 16)
	_info_intro.add_theme_color_override("font_color", INK_SOFT)
	_info_intro.add_theme_constant_override("line_spacing", 7)
	_intro_scroll.add_child(_info_intro)
	_style_scrollbars(_intro_scroll, Color(0.15, 0.24, 0.2, 0.28), 5.0, Color(0.0, 0.0, 0.0, 0.0))

	_reference_panel = PanelContainer.new()
	_reference_panel.name = "ReferencePanel"
	_reference_panel.custom_minimum_size = Vector2(0.0, 236.0)
	_reference_panel.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_reference_panel.size_flags_vertical = Control.SIZE_SHRINK_END
	_reference_panel.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_reference_panel.add_theme_stylebox_override("panel", _flat(Color.WHITE, 10, PARCHMENT_LINE, 1))
	_reference_panel.visible = false
	_info_box.add_child(_reference_panel)

	var reference_margin := MarginContainer.new()
	reference_margin.add_theme_constant_override("margin_left", 10)
	reference_margin.add_theme_constant_override("margin_top", 10)
	reference_margin.add_theme_constant_override("margin_right", 10)
	reference_margin.add_theme_constant_override("margin_bottom", 10)
	_reference_panel.add_child(reference_margin)

	var reference_box := VBoxContainer.new()
	reference_box.add_theme_constant_override("separation", 6)
	reference_margin.add_child(reference_box)

	_reference_texture = TextureRect.new()
	_reference_texture.name = "ReferenceTexture"
	_reference_texture.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_reference_texture.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	_reference_texture.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_reference_texture.size_flags_vertical = Control.SIZE_EXPAND_FILL
	_reference_texture.mouse_filter = Control.MOUSE_FILTER_IGNORE
	reference_box.add_child(_reference_texture)

	_reference_caption = _label("原版 · 素材库缩略图", 12, INK, _font_sans)
	_reference_caption.name = "ReferenceCaption"
	_reference_caption.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	reference_box.add_child(_reference_caption)


func _build_controls() -> void:
	_controls_panel = PanelContainer.new()
	_controls_panel.name = "StageControls"
	_controls_panel.add_theme_stylebox_override("panel", _make_controls_style())
	_ui_root.add_child(_controls_panel)

	var outer := MarginContainer.new()
	outer.add_theme_constant_override("margin_left", 6)
	outer.add_theme_constant_override("margin_top", 5)
	outer.add_theme_constant_override("margin_right", 6)
	outer.add_theme_constant_override("margin_bottom", 5)
	_controls_panel.add_child(outer)

	var scroll := ScrollContainer.new()
	scroll.name = "ControlStrip"
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_AUTO
	scroll.vertical_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	scroll.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
	outer.add_child(scroll)

	var row := HBoxContainer.new()
	row.alignment = BoxContainer.ALIGNMENT_CENTER
	row.add_theme_constant_override("separation", 4)
	row.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	scroll.add_child(row)

	var original_button := _make_control_button("原版参数", Callable(self, "_open_original_params"), "OriginalParams")
	original_button.tooltip_text = "在 Three.js 原版中查看生成参数、阶段与远近层级"
	row.add_child(original_button)
	_light_toggle_button = _make_control_button("打光", Callable(), "LightToggle")
	_light_toggle_button.toggle_mode = true
	_light_toggle_button.toggled.connect(_on_light_toggled)
	row.add_child(_light_toggle_button)
	_branch_detail_button = _make_control_button("枝叶特写", Callable(self, "focus_branch"), "BranchDetail")
	_branch_detail_button.visible = false
	row.add_child(_branch_detail_button)
	_reset_sun_button = _make_control_button("复位光照", Callable(self, "reset_sun"), "ResetSun")
	row.add_child(_reset_sun_button)
	_auto_rotate_button = _make_control_button("自动旋转", Callable(), "AutoRotate")
	_auto_rotate_button.toggle_mode = true
	_auto_rotate_button.toggled.connect(_on_auto_rotate_toggled)
	row.add_child(_auto_rotate_button)
	row.add_child(_make_control_button("重置视角", Callable(self, "reset_view"), "ResetView"))
	_pause_button = _make_control_button("暂停动画", Callable(self, "toggle_animation"), "Animation")
	row.add_child(_pause_button)
	row.add_child(_make_control_button("缩小", Callable(self, "zoom_view").bind(0.8), "ZoomOut"))
	row.add_child(_make_control_button("放大", Callable(self, "zoom_view").bind(1.25), "ZoomIn"))
	_play_button = _make_control_button("播放音乐", Callable(self, "toggle_music"), "Music")
	row.add_child(_play_button)
	_style_scrollbars(scroll, Color(0.12, 0.2, 0.16, 0.35), 5.0, Color(0.0, 0.0, 0.0, 0.0))

	_hint_label = _label("Godot 实时 · 拖动环绕 · 滚轮缩放", 12, Color(0.24, 0.33, 0.28, 0.62), _font_sans)
	_hint_label.name = "StageHint"
	_hint_label.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_ui_root.add_child(_hint_label)
	_update_hint_text()


func _make_search() -> LineEdit:
	var edit := LineEdit.new()
	edit.name = "Search"
	edit.placeholder_text = "搜索 %d 件素材…" % _asset_ids.size()
	edit.clear_button_enabled = false
	edit.custom_minimum_size = Vector2(0.0, 42.0)
	edit.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	edit.add_theme_font_override("font", _font_sans)
	edit.add_theme_font_size_override("font_size", 14)
	edit.add_theme_color_override("font_color", PINE_TEXT)
	edit.add_theme_color_override("font_placeholder_color", PINE_DIM)
	edit.add_theme_color_override("font_selected_color", PINE_TEXT)
	edit.add_theme_color_override("caret_color", GOLD)
	edit.add_theme_color_override("selection_color", Color("3d5c4c"))
	edit.add_theme_stylebox_override("normal", _flat(PINE_FIELD, 11, PINE_LINE, 1, 13, 9))
	edit.add_theme_stylebox_override("read_only", _flat(PINE_FIELD, 11, PINE_LINE, 1, 13, 9))
	edit.add_theme_stylebox_override("focus", _flat(Color("11251d"), 11, GOLD, 1, 13, 9))
	edit.text_changed.connect(_on_search_changed)
	return edit


func _build_filters() -> void:
	_filter_buttons.clear()
	var group := ButtonGroup.new()
	group.allow_unpress = false
	for category in CATEGORY_ORDER:
		if category != "all" and _category_count(category) == 0:
			continue
		var button := Button.new()
		button.name = "Filter_" + category
		button.toggle_mode = true
		button.button_group = group
		button.focus_mode = Control.FOCUS_NONE
		button.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
		button.add_theme_font_override("font", _font_sans)
		button.add_theme_font_size_override("font_size", 13)
		_style_filter_button(button)
		var label := str(CATEGORY_NAMES.get(category, category))
		button.text = "%s %d" % [label, _category_count(category)]
		var text_width := _font_sans.get_string_size(button.text, HORIZONTAL_ALIGNMENT_LEFT, -1.0, 13).x
		button.custom_minimum_size = Vector2(ceilf(text_width + 28.0), 28.0)
		button.tooltip_text = ("只看%s" % label) if category != "all" else "显示全部素材"
		button.toggled.connect(_on_filter_toggled.bind(category))
		_filter_flow.add_child(button)
		_filter_buttons[category] = button
		button.set_pressed_no_signal(category == "all")


func _build_asset_list() -> void:
	_asset_buttons.clear()
	var group := ButtonGroup.new()
	group.allow_unpress = false
	for id in _asset_ids:
		var asset: Dictionary = _assets[id]
		var display_name := str(asset.get("name", id))
		var button := Button.new()
		button.name = "Asset_" + id.replace(".", "_").replace("-", "_")
		button.text = display_name
		button.toggle_mode = true
		button.button_group = group
		button.alignment = HORIZONTAL_ALIGNMENT_LEFT
		button.clip_text = true
		button.text_overrun_behavior = TextServer.OVERRUN_TRIM_ELLIPSIS
		button.focus_mode = Control.FOCUS_NONE
		button.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
		button.custom_minimum_size = Vector2(170.0, 34.0)
		button.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		button.add_theme_font_override("font", _font_sans)
		button.add_theme_font_size_override("font_size", 14)
		_style_asset_button(button)
		button.tooltip_text = "查看 %s" % display_name
		button.pressed.connect(_on_asset_pressed.bind(id))
		_asset_flow.add_child(button)
		_asset_buttons[id] = button

	_empty_label = _label("没有找到匹配的素材", 13, PINE_MUTED, _font_sans)
	_empty_label.name = "EmptyHint"
	_empty_label.custom_minimum_size = Vector2(210.0, 30.0)
	_empty_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_LEFT
	_empty_label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	_empty_label.visible = false
	_asset_flow.add_child(_empty_label)


func _style_filter_button(button: Button) -> void:
	button.add_theme_stylebox_override("normal", _flat(Color("1a3127"), 9, PINE_LINE, 1, 11, 3))
	button.add_theme_stylebox_override("hover", _flat(Color("244236"), 9, Color("3e5f4e"), 1, 11, 3))
	button.add_theme_stylebox_override("pressed", _flat(PARCHMENT, 9, PARCHMENT, 1, 11, 3))
	button.add_theme_stylebox_override("hover_pressed", _flat(PARCHMENT_HI, 9, GOLD, 1, 11, 3))
	button.add_theme_stylebox_override("disabled", _flat(Color("182c23"), 9, PINE_LINE, 1, 11, 3))
	button.add_theme_stylebox_override("focus", _empty_style())
	button.add_theme_color_override("font_color", Color("d9d0bc"))
	button.add_theme_color_override("font_hover_color", Color("fff8e9"))
	button.add_theme_color_override("font_pressed_color", INK)
	button.add_theme_color_override("font_hover_pressed_color", INK)
	button.add_theme_color_override("font_focus_color", Color("fff8e9"))
	button.add_theme_color_override("font_disabled_color", PINE_DIM)


func _style_asset_button(button: Button) -> void:
	button.add_theme_stylebox_override("normal", _flat(Color(0.0, 0.0, 0.0, 0.0), 8, Color.TRANSPARENT, 0, 12, 5))
	button.add_theme_stylebox_override("hover", _flat(Color(1.0, 1.0, 1.0, 0.065), 8, Color.TRANSPARENT, 0, 12, 5))

	var pressed_style := _flat(PARCHMENT, 8, GOLD, 0, 12, 5)
	pressed_style.border_width_left = 3
	pressed_style.border_color = GOLD
	button.add_theme_stylebox_override("pressed", pressed_style)

	var hover_pressed := _flat(PARCHMENT_HI, 8, GOLD, 0, 12, 5)
	hover_pressed.border_width_left = 3
	hover_pressed.border_color = GOLD
	button.add_theme_stylebox_override("hover_pressed", hover_pressed)

	button.add_theme_stylebox_override("focus", _empty_style())
	button.add_theme_stylebox_override("disabled", _flat(Color(0.0, 0.0, 0.0, 0.0), 8, Color.TRANSPARENT, 0, 12, 5))
	button.add_theme_color_override("font_color", Color("e4dbc6"))
	button.add_theme_color_override("font_hover_color", Color("fff9ea"))
	button.add_theme_color_override("font_pressed_color", INK)
	button.add_theme_color_override("font_hover_pressed_color", INK)
	button.add_theme_color_override("font_focus_color", Color("fff9ea"))
	button.add_theme_color_override("font_disabled_color", PINE_DIM)


func _make_control_button(text: String, action: Callable, node_name: String) -> Button:
	var button := Button.new()
	button.name = node_name
	button.text = text
	button.focus_mode = Control.FOCUS_NONE
	button.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
	button.custom_minimum_size = Vector2(0.0, 32.0)
	button.add_theme_font_override("font", _font_sans)
	button.add_theme_font_size_override("font_size", 13)
	button.add_theme_stylebox_override("normal", _flat(Color(0.0, 0.0, 0.0, 0.0), 10, Color.TRANSPARENT, 0, 12, 6))
	button.add_theme_stylebox_override("hover", _flat(Color("e8deca"), 10, Color.TRANSPARENT, 0, 12, 6))
	button.add_theme_stylebox_override("pressed", _flat(Color("d8cab0"), 10, Color.TRANSPARENT, 0, 12, 6))
	button.add_theme_stylebox_override("disabled", _flat(Color(0.0, 0.0, 0.0, 0.0), 10, Color.TRANSPARENT, 0, 12, 6))
	button.add_theme_stylebox_override("focus", _empty_style())
	button.add_theme_color_override("font_color", Color("20352b"))
	button.add_theme_color_override("font_hover_color", INK)
	button.add_theme_color_override("font_pressed_color", INK)
	button.add_theme_color_override("font_focus_color", INK)
	button.add_theme_color_override("font_disabled_color", Color("a49c8e"))
	if action.is_valid():
		button.pressed.connect(action)
	return button


func _label(text: String, size: int, color: Color, font: Font) -> Label:
	var label := Label.new()
	label.text = text
	label.mouse_filter = Control.MOUSE_FILTER_IGNORE
	label.add_theme_font_override("font", font)
	label.add_theme_font_size_override("font_size", size)
	label.add_theme_color_override("font_color", color)
	return label


func _divider(color: Color) -> ColorRect:
	var line := ColorRect.new()
	line.color = color
	line.custom_minimum_size = Vector2(0.0, 1.0)
	line.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return line


func _make_pill(label: Label) -> PanelContainer:
	var pill := PanelContainer.new()
	pill.mouse_filter = Control.MOUSE_FILTER_IGNORE
	pill.add_theme_stylebox_override("panel", _flat(PARCHMENT_LO, 8, Color.TRANSPARENT, 0, 10, 4))
	pill.add_child(label)
	return pill


func _flat(bg: Color, radius: int = 0, border: Color = Color.TRANSPARENT, border_width: int = 0, pad_h: int = 0, pad_v: int = 0) -> StyleBoxFlat:
	var style := StyleBoxFlat.new()
	style.bg_color = bg
	style.set_corner_radius_all(radius)
	style.content_margin_left = pad_h
	style.content_margin_right = pad_h
	style.content_margin_top = pad_v
	style.content_margin_bottom = pad_v
	if border_width > 0:
		style.set_border_width_all(border_width)
		style.border_color = border
	return style


func _empty_style() -> StyleBoxEmpty:
	return StyleBoxEmpty.new()


func _make_info_style(bottom: bool) -> StyleBoxFlat:
	var style := _flat(PARCHMENT_HI, 0)
	style.border_color = PARCHMENT_LINE
	if bottom:
		style.border_width_top = 1
		style.shadow_color = Color(0.05, 0.1, 0.08, 0.16)
		style.shadow_size = 16
		style.shadow_offset = Vector2(0.0, -2.0)
	else:
		style.border_width_left = 1
		style.shadow_color = Color(0.05, 0.1, 0.08, 0.14)
		style.shadow_size = 18
		style.shadow_offset = Vector2(-2.0, 0.0)
	return style


func _make_controls_style() -> StyleBoxFlat:
	var style := _flat(Color(0.98, 0.96, 0.92, 0.95), 18, PARCHMENT_LINE, 1)
	style.shadow_color = Color(0.07, 0.12, 0.1, 0.16)
	style.shadow_size = 12
	style.shadow_offset = Vector2(0.0, 4.0)
	return style


func _style_scrollbars(scroll: ScrollContainer, grabber: Color, thickness: float, track: Color) -> void:
	if scroll == null:
		return
	_style_scrollbar(scroll.get_v_scroll_bar(), grabber, thickness, track)
	_style_scrollbar(scroll.get_h_scroll_bar(), grabber, thickness, track)


func _style_scrollbar(bar: ScrollBar, grabber: Color, thickness: float, track: Color) -> void:
	bar.custom_minimum_size = Vector2(thickness, thickness)
	var radius := int(maxf(2.0, floorf(thickness * 0.5)))
	bar.add_theme_stylebox_override("scroll", _flat(track, radius))
	bar.add_theme_stylebox_override("grabber", _flat(grabber, radius))

	var highlighted := grabber.lightened(0.16)
	highlighted.a = clampf(grabber.a + 0.18, 0.0, 1.0)
	bar.add_theme_stylebox_override("grabber_highlight", _flat(highlighted, radius))

	var pressed := grabber.lightened(0.26)
	pressed.a = clampf(grabber.a + 0.28, 0.0, 1.0)
	bar.add_theme_stylebox_override("grabber_pressed", _flat(pressed, radius))


# ---------------------------------------------------------------- UI behaviour


func _format_number(value: Variant) -> String:
	if value is float:
		var number := float(value)
		if is_finite(number) and is_equal_approx(number, roundf(number)):
			return str(int(roundf(number)))
		return str(number)
	if value is int:
		return str(value)
	return str(value)


func _category_count(category: String) -> int:
	if category == "all":
		return _asset_ids.size()
	var total := 0
	for id in _asset_ids:
		var asset: Dictionary = _assets[id]
		if str(asset.get("category", "")) == category:
			total += 1
	return total


func _category_label(asset: Dictionary) -> String:
	var category := str(asset.get("category", ""))
	return str(CATEGORY_NAMES.get(category, category))


func _matches_filter(id: String) -> bool:
	var asset: Dictionary = _assets[id]
	if _active_category != "all" and str(asset.get("category", "")) != _active_category:
		return false
	if _query.is_empty():
		return true
	var haystack := str(_search_blobs.get(id, ""))
	for token in _query.split(" ", false):
		if haystack.find(token) == -1:
			return false
	return true


func _refresh_list() -> void:
	var visible_count := 0
	for id in _asset_ids:
		var button := _asset_buttons.get(id) as Button
		if button == null:
			continue
		var is_visible := _matches_filter(id)
		button.visible = is_visible
		if is_visible:
			visible_count += 1
	if _empty_label != null:
		_empty_label.visible = visible_count == 0
	if _list_count_label != null:
		_list_count_label.text = "%d / %d" % [visible_count, _asset_ids.size()]
	_update_mobile_strip_width()


func _reset_asset_scroll() -> void:
	if _asset_scroll == null:
		return
	if _layout_mode == LAYOUT_NARROW:
		_asset_scroll.scroll_horizontal = 0
	else:
		_asset_scroll.scroll_vertical = 0


func _on_search_changed(new_text: String) -> void:
	_last_search_text = new_text
	var next_query := new_text.strip_edges().to_lower()
	if next_query == _query:
		return
	_query = next_query
	_refresh_list()
	_reset_asset_scroll()


func _on_filter_toggled(toggled_on: bool, category: String) -> void:
	if toggled_on:
		_set_category(category)


func _set_category(category: String) -> void:
	if not _filter_buttons.has(category):
		return
	var already_active := category == _active_category
	var button := _filter_buttons.get(category) as Button
	if button != null and not button.button_pressed:
		button.set_pressed_no_signal(true)
	if already_active:
		return
	_active_category = category
	_refresh_list()
	_reset_asset_scroll()


func _on_asset_pressed(id: String) -> void:
	select_asset(id)


func _mark_selected_button(id: String) -> void:
	var target := _asset_buttons.get(id) as Button
	if target != null:
		target.set_pressed_no_signal(true)


func _ensure_asset_visible(id: String) -> void:
	if _clean_mode or _asset_scroll == null:
		return
	var button := _asset_buttons.get(id) as Button
	if button != null and button.visible:
		_asset_scroll.call_deferred("ensure_control_visible", button)


func _update_info(id: String, asset: Dictionary) -> void:
	if _info_title == null:
		return
	var display_name := str(asset.get("name", id))
	var intro := str(asset.get("intro", "")).strip_edges()
	if intro.is_empty():
		intro = "暂无简介。"
	_info_title.text = display_name
	_info_kicker.text = "%s  ·  %s" % [_category_label(asset), id]
	_info_intro.text = intro

	var version_value: Variant = asset.get("version", 1)
	_info_version.text = "版本 v%s" % _format_number(version_value)

	var defaults: Variant = asset.get("defaults", {})
	var seed_value: Variant = null
	if defaults is Dictionary and (defaults as Dictionary).has("seed"):
		seed_value = (defaults as Dictionary)["seed"]
	elif asset.has("seed"):
		seed_value = asset["seed"]
	if seed_value == null:
		_info_seed.text = "种子 未指定"
	else:
		_info_seed.text = "种子 %s" % _format_number(seed_value)

	if _intro_scroll != null:
		_intro_scroll.scroll_vertical = 0
	_update_reference(id)


func _update_reference(id: String) -> void:
	if _reference_panel == null or _reference_texture == null:
		return
	var texture: Texture2D = null
	if not _is_audio_asset and not id.is_empty():
		var path := "res://gallery/reference/" + id + ".webp"
		if ResourceLoader.exists(path):
			var resource: Resource = load(path)
			if resource is Texture2D:
				texture = resource as Texture2D
		elif FileAccess.file_exists(path):
			var image := Image.load_from_file(path)
			if image != null:
				texture = ImageTexture.create_from_image(image)
	_reference_texture.texture = texture
	_reference_panel.visible = texture != null and _layout_mode == LAYOUT_WIDE


# --------------------------------------------------------------------- layout


func _layout_ui() -> void:
	if _ui_root == null:
		return
	var viewport_size := _viewport_size()
	if OS.has_feature("web"):
		get_viewport().scaling_3d_scale = 1.0
	else:
		get_viewport().scaling_3d_scale = clampf(1920.0 / maxf(1.0, float(get_window().size.x)), 1.0, 2.0)
	if _embed_mode:
		_layout_embed(viewport_size)
		return
	if _clean_mode:
		_stage_rect = Rect2(Vector2.ZERO, viewport_size)
		_update_camera()
		_layout_web_status()
		return

	# The project stretches with aspect "expand", so portrait windows keep the
	# base logical width and grow taller. Classify by shape, not raw width.
	var view_aspect := viewport_size.x / maxf(viewport_size.y, 1.0)
	var mode := LAYOUT_WIDE
	if view_aspect < NARROW_ASPECT:
		mode = LAYOUT_NARROW
	elif view_aspect < WIDE_ASPECT:
		mode = LAYOUT_COMPACT
	if mode != _layout_mode:
		_layout_mode = mode
		_configure_mode(mode)

	match _layout_mode:
		LAYOUT_WIDE:
			var sidebar_w := clampf(viewport_size.x * 0.235, 288.0, 322.0)
			var info_w := clampf(viewport_size.x * 0.265, 312.0, 368.0)
			_sidebar.visible = true
			_sidebar.position = Vector2.ZERO
			_sidebar.size = Vector2(sidebar_w, viewport_size.y)
			_mobile_header.visible = false
			_info_panel.visible = true
			_info_panel.position = Vector2(viewport_size.x - info_w, 0.0)
			_info_panel.size = Vector2(info_w, viewport_size.y)
			_stage_rect = Rect2(sidebar_w, 0.0, maxf(80.0, viewport_size.x - sidebar_w - info_w), viewport_size.y)
		LAYOUT_COMPACT:
			var sidebar_w := clampf(viewport_size.x * 0.27, 236.0, 272.0)
			var info_h := clampf(viewport_size.y * 0.27, 214.0, 260.0)
			_sidebar.visible = true
			_sidebar.position = Vector2.ZERO
			_sidebar.size = Vector2(sidebar_w, viewport_size.y)
			_mobile_header.visible = false
			_info_panel.visible = true
			_info_panel.position = Vector2(sidebar_w, viewport_size.y - info_h)
			_info_panel.size = Vector2(maxf(80.0, viewport_size.x - sidebar_w), info_h)
			_stage_rect = Rect2(sidebar_w, 0.0, maxf(80.0, viewport_size.x - sidebar_w), maxf(60.0, viewport_size.y - info_h))
		LAYOUT_NARROW:
			var info_h := clampf(viewport_size.y * 0.28, 196.0, 270.0)
			if viewport_size.y < 620.0:
				info_h = clampf(viewport_size.y * 0.26, 160.0, 196.0)
			_sidebar.visible = false
			_mobile_header.visible = true
			_mobile_header.position = Vector2.ZERO
			_mobile_header.size = Vector2(viewport_size.x, HEADER_H)
			_info_panel.visible = true
			_info_panel.position = Vector2(0.0, viewport_size.y - info_h)
			_info_panel.size = Vector2(viewport_size.x, info_h)
			_stage_rect = Rect2(0.0, HEADER_H, viewport_size.x, maxf(60.0, viewport_size.y - HEADER_H - info_h))

	var stage_w := _stage_rect.size.x
	var stage_h := _stage_rect.size.y
	var controls_gap := 24.0 if stage_w >= 180.0 else 8.0
	var controls_w := minf(610.0, maxf(0.0, stage_w - controls_gap))
	_controls_panel.size = Vector2(controls_w, CONTROLS_H)
	_controls_panel.position = Vector2(
		_stage_rect.position.x + (stage_w - controls_w) * 0.5,
		_stage_rect.end.y - CONTROLS_H - 16.0
	)
	_controls_panel.visible = stage_h >= 96.0
	_layout_sun_dial()

	_hint_label.visible = _layout_mode != LAYOUT_NARROW and stage_w >= 460.0 and stage_h >= 260.0
	_hint_label.position = _stage_rect.position + Vector2(20.0, 16.0)
	_update_camera()
	_layout_web_status()


func _layout_embed(viewport_size: Vector2) -> void:
	_stage_rect = Rect2(Vector2.ZERO, viewport_size)
	if _sidebar != null:
		_sidebar.visible = false
	if _mobile_header != null:
		_mobile_header.visible = false
	if _info_panel != null:
		_info_panel.visible = false
	if _controls_panel != null:
		_controls_panel.visible = false
	if _hint_label != null:
		_hint_label.visible = false
	_layout_sun_dial()
	_update_camera()
	_layout_web_status()


func _layout_sun_dial() -> void:
	if _sun_dial == null or not is_instance_valid(_sun_dial):
		return
	var rect := _stage_rect
	var dial_min := 54.0
	var side_margin := clampf((rect.size.x - dial_min) * 0.5, 0.0, 32.0)
	var toolbar_reserve := (CONTROLS_H + 16.0 + 12.0) if _controls_panel.visible else 0.0
	var usable_h := maxf(0.0, rect.size.y - toolbar_reserve)
	var top_margin := clampf(usable_h - dial_min, 0.0, 64.0)
	_sun_dial.position = rect.position + Vector2(side_margin, top_margin)
	_sun_dial.size = Vector2(
		maxf(0.0, rect.size.x - side_margin * 2.0),
		maxf(0.0, usable_h - top_margin)
	)
	_sun_dial.visible = _light_mode


func _configure_mode(mode: int) -> void:
	var narrow := mode == LAYOUT_NARROW
	_arrange_containers(narrow)
	_set_asset_buttons_mode(narrow)
	_set_filter_flow_mode(narrow)

	var wide := mode == LAYOUT_WIDE
	var compact := mode == LAYOUT_COMPACT
	_info_panel.add_theme_stylebox_override("panel", _make_info_style(not wide))

	var left := 28
	var top := 34
	var right := 28
	var bottom := 26
	if compact:
		left = 24
		top = 20
		right = 24
		bottom = 16
	elif narrow:
		left = 16
		top = 14
		right = 16
		bottom = 12
	_info_margin.add_theme_constant_override("margin_left", left)
	_info_margin.add_theme_constant_override("margin_top", top)
	_info_margin.add_theme_constant_override("margin_right", right)
	_info_margin.add_theme_constant_override("margin_bottom", bottom)

	_info_box.add_theme_constant_override("separation", 12 if wide else (8 if compact else 6))
	_info_title.add_theme_font_size_override("font_size", 33 if wide else (27 if compact else 24))
	_info_kicker.add_theme_font_size_override("font_size", 11 if narrow else 12)
	_info_intro.add_theme_font_size_override("font_size", 16 if wide else (15 if compact else 14))
	_info_intro.add_theme_constant_override("line_spacing", 7 if wide else (5 if compact else 4))
	_intro_heading.visible = wide
	if _reference_panel != null:
		_reference_panel.visible = wide and not _is_audio_asset and _reference_texture != null and _reference_texture.texture != null
	_meta_row.add_theme_constant_override("separation", 6 if narrow else 8)
	_search.custom_minimum_size.y = 38.0 if narrow else 42.0


func _move_control(control: Control, parent: Node, index: int = -1) -> void:
	if control == null or parent == null:
		return
	var old_parent := control.get_parent()
	if old_parent == parent:
		if index >= 0 and control.get_index() != index:
			parent.move_child(control, index)
		return
	if old_parent != null:
		old_parent.remove_child(control)
	parent.add_child(control)
	if index >= 0 and index < parent.get_child_count():
		parent.move_child(control, index)


func _arrange_containers(narrow: bool) -> void:
	if narrow:
		_move_control(_search, _mobile_box, 1)
		_move_control(_filter_flow, _mobile_filter_scroll, -1)
		_move_control(_asset_scroll, _mobile_box, -1)
		_filter_flow.size_flags_horizontal = Control.SIZE_SHRINK_BEGIN
		_asset_flow.size_flags_horizontal = Control.SIZE_SHRINK_BEGIN
		_asset_flow.add_theme_constant_override("h_separation", 6)
		_asset_flow.add_theme_constant_override("v_separation", 0)
		_asset_scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_AUTO
		_asset_scroll.vertical_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
		_asset_scroll.custom_minimum_size = Vector2(0.0, 38.0)
		_asset_scroll.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		_asset_scroll.size_flags_vertical = Control.SIZE_SHRINK_BEGIN
	else:
		_move_control(_search, _sidebar_box, 2)
		_move_control(_filter_flow, _desktop_filter_host, -1)
		_move_control(_asset_scroll, _desktop_asset_host, -1)
		_filter_flow.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		_asset_flow.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		_asset_flow.add_theme_constant_override("h_separation", 0)
		_asset_flow.add_theme_constant_override("v_separation", 4)
		_asset_scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
		_asset_scroll.vertical_scroll_mode = ScrollContainer.SCROLL_MODE_AUTO
		_asset_scroll.custom_minimum_size = Vector2(0.0, 0.0)
		_asset_scroll.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		_asset_scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL


func _set_asset_buttons_mode(horizontal: bool) -> void:
	for id in _asset_ids:
		var button := _asset_buttons.get(id) as Button
		if button == null:
			continue
		if horizontal:
			var asset: Dictionary = _assets[id]
			var text := str(asset.get("name", id))
			var text_width := _font_sans.get_string_size(text, HORIZONTAL_ALIGNMENT_LEFT, -1.0, 14).x
			button.custom_minimum_size = Vector2(ceilf(text_width + 36.0), 30.0)
			button.size_flags_horizontal = Control.SIZE_SHRINK_BEGIN
		else:
			button.custom_minimum_size = Vector2(170.0, 34.0)
			button.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_update_mobile_strip_width()


func _update_mobile_strip_width() -> void:
	if _asset_flow == null:
		return
	if _layout_mode != LAYOUT_NARROW:
		_asset_flow.custom_minimum_size.x = 0.0
		return
	var total := 0.0
	var count := 0
	for id in _asset_ids:
		var button := _asset_buttons.get(id) as Button
		if button != null and button.visible:
			total += button.custom_minimum_size.x
			count += 1
	if count == 0:
		total = 220.0
	else:
		total += float(count - 1) * 6.0
	_asset_flow.custom_minimum_size.x = total + 4.0


func _set_filter_flow_mode(narrow: bool) -> void:
	if _filter_flow == null:
		return
	if narrow:
		_filter_flow.size_flags_horizontal = Control.SIZE_SHRINK_BEGIN
		_filter_flow.custom_minimum_size.x = _filter_strip_width()
	else:
		_filter_flow.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		_filter_flow.custom_minimum_size.x = 0.0


func _filter_strip_width() -> float:
	var total := 0.0
	var count := 0
	for key in _filter_buttons.keys():
		var button := _filter_buttons[key] as Button
		if button != null:
			total += button.custom_minimum_size.x
			count += 1
	if count > 1:
		total += float(count - 1) * 6.0
	return total + 4.0
