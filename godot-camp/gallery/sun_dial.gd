extends Control

signal direction_changed(axis: Vector3)
signal reset_requested()

enum DragSource { NONE, MOUSE, TOUCH }

const ALTITUDE_LIMIT_DEG: float = 85.0
const DISTANCE_EXPONENT: float = 0.4
const ALTITUDE_EXPONENT: float = 2.5
const KNOB_HIT_RADIUS: float = 27.0
const GUIDE_DASH: float = 3.5
const GUIDE_GAP: float = 6.5
const DIRECTION_LABELS: Array[String] = [
	"前方", "右前方", "右侧", "右后方", "后方", "左后方", "左侧", "左前方",
]
const COLOR_GUIDE: Color = Color(0.796, 0.522, 0.204, 1.0)
const COLOR_PILL: Color = Color(1.0, 0.992, 0.945, 0.93)
const COLOR_PILL_TEXT: Color = Color(0.525, 0.333, 0.176, 1.0)
const COLOR_SUN_MAIN: Color = Color(0.976, 0.631, 0.216, 1.0)
const COLOR_SUN_SHADE: Color = Color(0.933, 0.467, 0.176, 1.0)
const COLOR_SUN_LIGHT: Color = Color(1.0, 0.812, 0.376, 1.0)
const COLOR_RAY: Color = Color(0.918, 0.663, 0.271, 1.0)

var _camera_yaw: float = 0.0
var _u: float = 0.0
var _v: float = 0.0
var _label_text: String = "顶光 · 高度 90°"
var _drag_source: int = DragSource.NONE
var _touch_index: int = -1
var _grab_offset: Vector2 = Vector2.ZERO
var _hovered: bool = false
var _skip_mouse_double_click: bool = false


func _init() -> void:
	mouse_filter = Control.MOUSE_FILTER_STOP
	focus_mode = Control.FOCUS_NONE
	mouse_default_cursor_shape = Control.CURSOR_ARROW
	clip_contents = false


func _ready() -> void:
	resized.connect(queue_redraw)
	theme_changed.connect(queue_redraw)
	mouse_entered.connect(_on_mouse_entered)
	mouse_exited.connect(_on_mouse_exited)
	visibility_changed.connect(_on_visibility_changed)


func sync(axis: Vector3, camera_yaw: float) -> void:
	_camera_yaw = camera_yaw
	var azimuth: float = atan2(axis.x, axis.z) - camera_yaw
	var altitude_deg: float = rad_to_deg(asin(clampf(axis.y, 0.0, 1.0)))
	if _apply_visual(azimuth, altitude_deg):
		queue_redraw()


func _apply_visual(azimuth: float, altitude_deg: float) -> bool:
	var distance: float = pow(clampf((90.0 - altitude_deg) / ALTITUDE_LIMIT_DEG, 0.0, 1.0), DISTANCE_EXPONENT)
	var next_u: float = distance * sin(azimuth)
	var next_v: float = distance * cos(azimuth)
	var next_label: String = _format_label(azimuth, altitude_deg)
	var changed: bool = not is_equal_approx(next_u, _u) or not is_equal_approx(next_v, _v) or next_label != _label_text
	_u = next_u
	_v = next_v
	_label_text = next_label
	return changed


func _format_label(azimuth: float, altitude_deg: float) -> String:
	var heading: String = "顶光"
	if altitude_deg <= 88.0:
		var sector: int = posmod(floori(azimuth / (PI / 4.0) + 0.5), 8)
		heading = DIRECTION_LABELS[sector]
	return "%s · 高度 %d°" % [heading, roundi(altitude_deg)]


func _place_from_normalized(x: float, y: float) -> void:
	var distance: float = minf(1.0, sqrt(x * x + y * y))
	var screen_azimuth: float = atan2(x, y)
	var world_azimuth: float = screen_azimuth + _camera_yaw
	var altitude_deg: float = 90.0 - ALTITUDE_LIMIT_DEG * pow(distance, ALTITUDE_EXPONENT)
	var altitude_rad: float = deg_to_rad(altitude_deg)
	var horizontal: float = cos(altitude_rad)
	var axis: Vector3 = Vector3(
		sin(world_azimuth) * horizontal,
		sin(altitude_rad),
		cos(world_azimuth) * horizontal
	)
	if _apply_visual(screen_azimuth, altitude_deg):
		queue_redraw()
	direction_changed.emit(axis)


func _gui_input(event: InputEvent) -> void:
	if event is InputEventMouseButton:
		_handle_mouse_button(event as InputEventMouseButton)
		accept_event()
	elif event is InputEventMouseMotion:
		_handle_mouse_motion(event as InputEventMouseMotion)
		accept_event()
	elif event is InputEventScreenTouch:
		_handle_screen_touch(event as InputEventScreenTouch)
		accept_event()
	elif event is InputEventScreenDrag:
		_handle_screen_drag(event as InputEventScreenDrag)
		accept_event()


func _handle_mouse_button(event: InputEventMouseButton) -> void:
	if event.button_index != MOUSE_BUTTON_LEFT:
		return
	if not event.pressed:
		if _drag_source == DragSource.MOUSE:
			_end_drag()
			_refresh_hover(event.position)
		return
	if _drag_source != DragSource.NONE:
		return
	if event.double_click:
		if _skip_mouse_double_click:
			_skip_mouse_double_click = false
			_set_hover(false)
			return
		if _hits_knob(event.position):
			reset_requested.emit()
		else:
			_refresh_hover(event.position)
		return
	_skip_mouse_double_click = false
	if not _hits_knob(event.position):
		_refresh_hover(event.position)
		return
	_begin_drag(DragSource.MOUSE, -1, event.position)


func _handle_mouse_motion(event: InputEventMouseMotion) -> void:
	if _drag_source == DragSource.MOUSE:
		_drag_to(event.position)
	elif _drag_source == DragSource.NONE:
		_refresh_hover(event.position)


func _handle_screen_touch(event: InputEventScreenTouch) -> void:
	if event.canceled or not event.pressed:
		if _drag_source == DragSource.TOUCH and event.index == _touch_index:
			_hovered = false
			_end_drag()
		return
	if _drag_source != DragSource.NONE:
		return
	if not _hits_knob(event.position):
		_set_hover(false)
		return
	if event.double_tap:
		_set_hover(false)
		_skip_mouse_double_click = true
		reset_requested.emit()
		return
	_skip_mouse_double_click = false
	_begin_drag(DragSource.TOUCH, event.index, event.position)


func _handle_screen_drag(event: InputEventScreenDrag) -> void:
	if _drag_source == DragSource.TOUCH and event.index == _touch_index:
		_drag_to(event.position)


func _begin_drag(source: int, pointer_index: int, pointer_local: Vector2) -> void:
	_drag_source = source
	_touch_index = pointer_index
	_grab_offset = pointer_local - _knob_center()
	_hovered = true
	_update_cursor()
	queue_redraw()


func _end_drag() -> void:
	_drag_source = DragSource.NONE
	_touch_index = -1
	_grab_offset = Vector2.ZERO
	_update_cursor()
	queue_redraw()


func _drag_to(pointer_local: Vector2) -> void:
	if size.x <= 0.0 or size.y <= 0.0:
		return
	var half: Vector2 = size * 0.5
	var target: Vector2 = pointer_local - _grab_offset
	var norm_x: float = (target.x - half.x) / half.x
	var norm_y: float = (target.y - half.y) / half.y
	_place_from_normalized(norm_x, norm_y)


func _refresh_hover(pointer_local: Vector2) -> void:
	_set_hover(_hits_knob(pointer_local))


func _set_hover(value: bool) -> void:
	var changed: bool = value != _hovered
	_hovered = value
	_update_cursor()
	if changed:
		queue_redraw()


func _update_cursor() -> void:
	if _drag_source != DragSource.NONE or _hovered:
		mouse_default_cursor_shape = Control.CURSOR_DRAG
	else:
		mouse_default_cursor_shape = Control.CURSOR_ARROW


func _knob_center() -> Vector2:
	return Vector2(size.x * (0.5 + 0.5 * _u), size.y * (0.5 + 0.5 * _v))


func _hits_knob(pointer_local: Vector2) -> bool:
	var delta: Vector2 = pointer_local - _knob_center()
	return delta.length_squared() <= KNOB_HIT_RADIUS * KNOB_HIT_RADIUS


func _on_mouse_entered() -> void:
	if _drag_source != DragSource.TOUCH:
		_refresh_hover(get_local_mouse_position())


func _on_mouse_exited() -> void:
	if _hovered:
		_hovered = false
		queue_redraw()
	_update_cursor()


func _on_visibility_changed() -> void:
	if not is_visible_in_tree():
		_skip_mouse_double_click = false
		if _drag_source != DragSource.NONE or _hovered:
			_drag_source = DragSource.NONE
			_touch_index = -1
			_grab_offset = Vector2.ZERO
			_hovered = false
			_update_cursor()
			queue_redraw()


func _draw() -> void:
	if size.x <= 0.0 or size.y <= 0.0:
		return
	var font: Font = get_theme_default_font()
	var base_size: int = get_theme_default_font_size()
	var label_size: int = clampi(base_size - 1, 12, 18)
	var guide_size: int = clampi(base_size - 4, 10, 15)
	if _drag_source != DragSource.NONE:
		_draw_guide(font, guide_size)
	_draw_sun(_knob_center())
	_draw_info(font, label_size)


func _draw_guide(font: Font, font_size: int) -> void:
	var center: Vector2 = size * 0.5
	var outer: Vector2 = (size - Vector2(6.0, 6.0)) * 0.5
	if outer.x <= 4.0 or outer.y <= 4.0:
		return
	var inner: Vector2 = outer * 0.3
	_draw_dashed_ellipse(center, outer, Color(1.0, 1.0, 1.0, 0.48), 2.8, GUIDE_DASH, GUIDE_GAP)
	_draw_dashed_ellipse(center, outer, COLOR_GUIDE, 1.35, GUIDE_DASH, GUIDE_GAP)
	_draw_dashed_ellipse(center, inner, Color(1.0, 1.0, 1.0, 0.38), 2.4, GUIDE_DASH, GUIDE_GAP)
	_draw_dashed_ellipse(center, inner, _with_alpha(COLOR_GUIDE, 0.68), 1.15, GUIDE_DASH, GUIDE_GAP)
	var knob: Vector2 = _knob_center()
	var to_knob: Vector2 = knob - center
	if to_knob.length_squared() > 4.0:
		_draw_dashed_segment(center, knob, Color(1.0, 1.0, 1.0, 0.42), 2.6)
		_draw_dashed_segment(center, knob, _with_alpha(COLOR_GUIDE, 0.86), 1.35)
	_draw_pill(Vector2(center.x, 5.0), "后", font, font_size, COLOR_PILL, COLOR_PILL_TEXT)
	_draw_pill(Vector2(center.x, size.y - 5.0), "前", font, font_size, COLOR_PILL, COLOR_PILL_TEXT)
	_draw_pill(center, "顶光", font, font_size, COLOR_PILL, COLOR_PILL_TEXT)


func _draw_info(font: Font, font_size: int) -> void:
	var active: bool = _drag_source != DragSource.NONE or _hovered
	var fill_alpha: float = 0.97 if active else COLOR_PILL.a
	var fill: Color = Color(COLOR_PILL.r, COLOR_PILL.g, COLOR_PILL.b, fill_alpha)
	_draw_pill(Vector2(size.x * 0.5, -20.0), _label_text, font, font_size, fill, COLOR_PILL_TEXT, 88.0)


func _draw_pill(
	center: Vector2,
	text: String,
	font: Font,
	font_size: int,
	fill: Color,
	text_color: Color,
	min_width: float = 0.0
) -> void:
	var text_size: Vector2 = font.get_string_size(text, HORIZONTAL_ALIGNMENT_LEFT, -1.0, font_size)
	var pill_size: Vector2 = Vector2(maxf(min_width, text_size.x + 18.0), font.get_height(font_size) + 6.0)
	var pill_rect: Rect2 = Rect2(center - pill_size * 0.5, pill_size)
	var style: StyleBoxFlat = StyleBoxFlat.new()
	style.bg_color = fill
	style.border_color = _with_alpha(COLOR_GUIDE, 0.32)
	style.set_border_width_all(1)
	style.set_corner_radius_all(roundi(pill_size.y * 0.5))
	style.shadow_color = Color(0.27, 0.14, 0.04, 0.18)
	style.shadow_size = 4
	style.shadow_offset = Vector2(0.0, 1.5)
	draw_style_box(style, pill_rect)
	var baseline: Vector2 = Vector2(
		center.x - text_size.x * 0.5,
		center.y + (font.get_ascent(font_size) - font.get_descent(font_size)) * 0.5
	)
	draw_string(font, baseline, text, HORIZONTAL_ALIGNMENT_LEFT, -1.0, font_size, text_color)


func _draw_dashed_ellipse(
	center: Vector2,
	radii: Vector2,
	color: Color,
	width: float,
	dash_length: float,
	gap_length: float
) -> void:
	if radii.x <= 0.0 or radii.y <= 0.0:
		return
	var period: float = maxf(dash_length + gap_length, 1.0)
	var perimeter: float = PI * (3.0 * (radii.x + radii.y) - sqrt((3.0 * radii.x + radii.y) * (radii.x + 3.0 * radii.y)))
	var count: int = clampi(roundi(perimeter / period), 16, 200)
	var step: float = TAU / float(count)
	var duty: float = dash_length / period
	for i in range(count):
		var start_angle: float = float(i) * step
		var end_angle: float = start_angle + step * duty
		var mid_angle: float = (start_angle + end_angle) * 0.5
		var points: PackedVector2Array = PackedVector2Array([
			center + Vector2(cos(start_angle) * radii.x, sin(start_angle) * radii.y),
			center + Vector2(cos(mid_angle) * radii.x, sin(mid_angle) * radii.y),
			center + Vector2(cos(end_angle) * radii.x, sin(end_angle) * radii.y),
		])
		draw_polyline(points, color, width, true)


func _draw_dashed_segment(from_point: Vector2, to_point: Vector2, color: Color, width: float) -> void:
	var delta: Vector2 = to_point - from_point
	var length: float = delta.length()
	if length < 1.0:
		return
	var direction: Vector2 = delta / length
	var cursor: float = 0.0
	while cursor < length:
		var dash_end: float = minf(cursor + GUIDE_DASH, length)
		draw_line(from_point + direction * cursor, from_point + direction * dash_end, color, width, true)
		cursor += GUIDE_DASH + GUIDE_GAP


func _draw_sun(knob: Vector2) -> void:
	var dragging: bool = _drag_source != DragSource.NONE
	var grow: float = 1.07 if dragging else (1.035 if _hovered else 1.0)
	var glow_alpha: float = 0.34 if dragging else (0.28 if _hovered else 0.22)
	_draw_radial_glow(knob, 33.0 * grow, glow_alpha)
	_draw_radial_glow(knob, 23.0 * grow, glow_alpha * 0.55)
	_draw_rays(knob, grow)
	_draw_sun_body(knob, grow)


func _draw_radial_glow(center: Vector2, radius: float, center_alpha: float) -> void:
	var segments: int = 32
	var inner: Color = Color(1.0, 0.79, 0.29, center_alpha)
	var outer: Color = Color(1.0, 0.79, 0.29, 0.0)
	for i in range(segments):
		var a0: float = TAU * float(i) / float(segments)
		var a1: float = TAU * float(i + 1) / float(segments)
		var points: PackedVector2Array = PackedVector2Array([
			center,
			center + Vector2(cos(a0), sin(a0)) * radius,
			center + Vector2(cos(a1), sin(a1)) * radius,
		])
		draw_primitive(points, PackedColorArray([inner, outer, outer]), PackedVector2Array())


func _draw_rays(knob: Vector2, grow: float) -> void:
	var ray_glow: Color = Color(1.0, 0.78, 0.28, 0.26)
	for i in range(8):
		var fi: float = float(i)
		var angle: float = fi * TAU / 8.0 + sin(fi * 2.37) * 0.032
		var direction: Vector2 = Vector2(cos(angle), sin(angle))
		var inner_radius: float = (16.8 + sin(fi * 1.7) * 0.35) * grow
		var outer_radius: float = (22.1 + sin(fi * 2.1 + 0.6) * 0.85) * grow
		var start: Vector2 = knob + direction * inner_radius
		var finish: Vector2 = knob + direction * outer_radius
		draw_line(start, finish, ray_glow, 5.2 * grow, true)
		draw_line(start, finish, COLOR_RAY, 1.9 * grow, true)
		draw_circle(finish, 0.95 * grow, COLOR_RAY)


func _draw_sun_body(knob: Vector2, grow: float) -> void:
	var radius: float = 12.4 * grow
	var shadow: PackedVector2Array = _blob_points(knob + Vector2(0.8, 1.15) * grow, radius * 1.04, 0.6)
	draw_colored_polygon(shadow, Color(0.38, 0.17, 0.04, 0.20))
	var body_center: Vector2 = knob + Vector2(-0.25, -0.35) * grow
	var body: PackedVector2Array = _blob_points(body_center, radius, 0.0)
	draw_colored_polygon(body, COLOR_SUN_MAIN)
	draw_colored_polygon(_sun_shade_points(knob, radius), COLOR_SUN_SHADE)
	var outline: PackedVector2Array = body.duplicate()
	outline.append(body[0])
	draw_polyline(outline, _with_alpha(COLOR_SUN_SHADE, 0.66), 1.25 * grow, true)
	var highlight_center: Vector2 = knob + Vector2(-0.35, -0.45) * grow
	var highlight_radius: float = radius * 0.55
	var arc_start: float = deg_to_rad(198.0)
	var arc_end: float = deg_to_rad(286.0)
	draw_arc(highlight_center, highlight_radius, arc_start, arc_end, 18, COLOR_SUN_LIGHT, 2.8 * grow, true)
	draw_circle(highlight_center + Vector2(cos(arc_start), sin(arc_start)) * highlight_radius, 1.4 * grow, COLOR_SUN_LIGHT)
	draw_circle(highlight_center + Vector2(cos(arc_end), sin(arc_end)) * highlight_radius, 1.4 * grow, COLOR_SUN_LIGHT)
	draw_arc(
		highlight_center,
		radius * 0.58,
		deg_to_rad(8.0),
		deg_to_rad(48.0),
		10,
		_with_alpha(COLOR_SUN_LIGHT, 0.92),
		1.9 * grow,
		true
	)
	draw_circle(knob + Vector2(-4.3, -4.6) * grow, 1.5 * grow, Color(1.0, 0.96, 0.76, 0.88))


func _sun_shade_points(knob: Vector2, radius: float) -> PackedVector2Array:
	var points: PackedVector2Array = PackedVector2Array()
	var start_angle: float = 0.26
	var end_angle: float = PI - 0.26
	var outer_count: int = 15
	for i in range(outer_count):
		var t: float = float(i) / float(outer_count - 1)
		var angle: float = lerpf(start_angle, end_angle, t)
		var wobble: float = 1.0 + 0.016 * sin(angle * 3.0 + 0.4)
		points.append(knob + Vector2(cos(angle) * radius * 0.98, sin(angle) * radius * 0.95) * wobble)
	var inner_count: int = 13
	for i in range(inner_count):
		var t: float = float(i) / float(inner_count - 1)
		var angle: float = lerpf(end_angle, start_angle, t)
		var inner_factor: float = 0.98 - 0.34 * sin(t * PI)
		points.append(knob + Vector2(cos(angle) * radius * inner_factor, sin(angle) * radius * 0.95 * inner_factor))
	return points


func _blob_points(center: Vector2, radius: float, phase: float) -> PackedVector2Array:
	var points: PackedVector2Array = PackedVector2Array()
	var count: int = 30
	for i in range(count):
		var angle: float = TAU * float(i) / float(count)
		var wobble: float = 1.0
		wobble += 0.034 * sin(angle * 3.0 + 0.5 + phase)
		wobble += 0.020 * sin(angle * 5.0 - 0.8 + phase * 1.7)
		wobble += 0.010 * cos(angle * 2.0 + 0.3)
		var direction: Vector2 = Vector2(cos(angle), sin(angle) * 0.97)
		points.append(center + direction * radius * wobble)
	return points


func _with_alpha(color: Color, alpha: float) -> Color:
	return Color(color.r, color.g, color.b, color.a * alpha)
