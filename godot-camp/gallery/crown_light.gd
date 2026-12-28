extends RefCounted

# CPU approximation of the Three.js solar crown map. A parent calls apply()
# after a tree is loaded or its settled sun direction changes; nothing here
# runs per frame or uses a viewport.

const TEXTURE_WIDTH := 256
const TAP_RADIUS := 0.19
const ELLIPSE_SCALE := 0.346
const DISC_SCALE := 0.31
const SHADOW_BIAS := 0.018
const SHADOW_FALLOFF := 3.2

class SurfaceData:
	var material: ShaderMaterial
	var quad_count: int = 0
	var lit: PackedFloat32Array = PackedFloat32Array()

class Build:
	var beam: Vector3 = Vector3.ZERO
	var axis_u: Vector3 = Vector3.ZERO
	var axis_v: Vector3 = Vector3.ZERO
	var surfaces: Array = []
	var center_u: PackedFloat32Array = PackedFloat32Array()
	var center_v: PackedFloat32Array = PackedFloat32Array()
	var depth: PackedFloat32Array = PackedFloat32Array()
	var coef_a: PackedFloat32Array = PackedFloat32Array()
	var coef_b: PackedFloat32Array = PackedFloat32Array()
	var coef_c: PackedFloat32Array = PackedFloat32Array()
	var half_u: PackedFloat32Array = PackedFloat32Array()
	var half_v: PackedFloat32Array = PackedFloat32Array()
	var sample_radius: PackedFloat32Array = PackedFloat32Array()
	var caster_surface: PackedInt32Array = PackedInt32Array()
	var caster_local: PackedInt32Array = PackedInt32Array()
	var min_u: float = 1.0e30
	var max_u: float = -1.0e30
	var min_v: float = 1.0e30
	var max_v: float = -1.0e30
	var total_half: float = 0.0

static func apply(model: Node3D, axis: Vector3) -> void:
	if model == null:
		return
	var axis_length := axis.length()
	if axis_length < 0.000001:
		return
	var beam := axis / axis_length
	var axis_u := Vector3.UP.cross(beam)
	if axis_u.length_squared() < 0.000001:
		axis_u = Vector3.RIGHT.cross(beam)
	axis_u = axis_u.normalized()
	var axis_v := beam.cross(axis_u).normalized()

	var root_xform := model.global_transform if model.is_inside_tree() else model.transform
	var build := Build.new()
	build.beam = beam
	build.axis_u = axis_u
	build.axis_v = axis_v
	_collect_node(model, root_xform, build)

	var count := build.depth.size()
	var cells: Dictionary = {}
	var cols := 0
	var cell_size := 1.0
	if count > 0:
		var extent_u := build.max_u - build.min_u
		var extent_v := build.max_v - build.min_v
		var avg_half := build.total_half / float(count)
		cell_size = maxf(avg_half, maxf(extent_u, extent_v) / 128.0)
		cell_size = maxf(cell_size, 0.0001)
		cols = int(floor(extent_u / cell_size)) + 1
		var rows := int(floor(extent_v / cell_size)) + 1
		var order: Array = []
		order.resize(count)
		for i in count:
			order[i] = i
		order.sort_custom(func(a, b): return build.depth[a] > build.depth[b])
		for value in order:
			var i: int = value
			var cu := build.center_u[i]
			var cv := build.center_v[i]
			var hu := build.half_u[i]
			var hv := build.half_v[i]
			var x0 := maxi(0, int(floor((cu - hu - build.min_u) / cell_size)))
			var x1 := mini(cols - 1, int(floor((cu + hu - build.min_u) / cell_size)))
			var y0 := maxi(0, int(floor((cv - hv - build.min_v) / cell_size)))
			var y1 := mini(rows - 1, int(floor((cv + hv - build.min_v) / cell_size)))
			for gy in range(y0, y1 + 1):
				var row := gy * cols
				for gx in range(x0, x1 + 1):
					var key := row + gx
					var bucket = cells.get(key)
					if bucket == null:
						bucket = []
						cells[key] = bucket
					bucket.append(i)

		for i in count:
			var su := build.center_u[i]
			var sv := build.center_v[i]
			var receiver_depth := build.depth[i]
			var radius := build.sample_radius[i]
			var lit := 0.2 * (
				_tap(build, cells, cols, cell_size, su + radius, sv, receiver_depth)
				+ _tap(build, cells, cols, cell_size, su - radius, sv, receiver_depth)
				+ _tap(build, cells, cols, cell_size, su, sv + radius, receiver_depth)
				+ _tap(build, cells, cols, cell_size, su, sv - radius, receiver_depth)
				+ _tap(build, cells, cols, cell_size, su, sv, receiver_depth)
			)
			var surface: SurfaceData = build.surfaces[build.caster_surface[i]]
			surface.lit[build.caster_local[i]] = clampf(lit, 0.0, 1.0)

	for value in build.surfaces:
		var surface: SurfaceData = value
		var height := maxi(1, (surface.lit.size() + TEXTURE_WIDTH - 1) >> 8)
		var bytes := PackedByteArray()
		bytes.resize(TEXTURE_WIDTH * height)
		for i in surface.lit.size():
			bytes[i] = int(clampf(surface.lit[i], 0.0, 1.0) * 255.0 + 0.5)
		var texture := _make_texture(bytes, height)
		var material := surface.material
		material.set_shader_parameter("crown_light", texture)
		material.set_shader_parameter("crown_light_on", true)
		material.set_meta("crown_light_bytes", bytes)
		material.set_meta("crown_light_width", TEXTURE_WIDTH)
		material.set_meta("crown_light_height", height)
		material.set_meta("crown_light_format", Image.FORMAT_R8)

static func _collect_node(node: Node, xform: Transform3D, build: Build) -> void:
	if node is MeshInstance3D:
		_collect_instance(node as MeshInstance3D, xform, build)
	for child in node.get_children():
		if child is Node3D:
			_collect_node(child, xform * (child as Node3D).transform, build)
		else:
			_collect_node(child, xform, build)

static func _collect_instance(instance: MeshInstance3D, xform: Transform3D, build: Build) -> void:
	var mesh := instance.mesh
	if mesh == null:
		return
	var scale_x := maxf(0.0001, xform.basis.x.length())
	for surface_index in mesh.get_surface_count():
		var active := instance.get_active_material(surface_index)
		if not (active is ShaderMaterial):
			continue
		var material := active as ShaderMaterial
		if not _is_spray_material(material):
			continue
		_prepare_brush(material)
		material.set_shader_parameter("crown_light_on", false)
		var arrays := mesh.surface_get_arrays(surface_index)
		if arrays.size() <= Mesh.ARRAY_CUSTOM3:
			continue
		var vertices = arrays[Mesh.ARRAY_VERTEX]
		var shapes = arrays[Mesh.ARRAY_CUSTOM1]
		var flags_array = arrays[Mesh.ARRAY_CUSTOM3]
		if typeof(vertices) != TYPE_PACKED_VECTOR3_ARRAY:
			continue
		if typeof(shapes) != TYPE_PACKED_FLOAT32_ARRAY or typeof(flags_array) != TYPE_PACKED_FLOAT32_ARRAY:
			continue
		var vertex_count: int = vertices.size()
		if vertex_count < 4 or (vertex_count & 3) != 0:
			continue
		if shapes.size() < vertex_count * 4 or flags_array.size() < vertex_count * 4:
			continue
		var quad_count := vertex_count >> 2
		var data := SurfaceData.new()
		data.material = material
		data.quad_count = quad_count
		data.lit.resize(quad_count)
		data.lit.fill(1.0)
		var surface_id := build.surfaces.size()
		build.surfaces.append(data)

		for quad in quad_count:
			var base := quad * 16
			var flags := int(floor(float(flags_array[base + 3]) + 0.5))
			if (flags & 1) == 0:
				continue
			var shape_x := float(shapes[base])
			if shape_x <= 0.00001:
				continue
			var shape_y := float(shapes[base + 1])
			var roll := float(shapes[base + 2])
			var anchor: Vector3 = vertices[quad * 4]
			var world := xform * anchor
			var cu := world.dot(build.axis_u)
			var cv := world.dot(build.axis_v)
			var cd := world.dot(build.beam)
			var scaled_x := shape_x * scale_x
			var sample_r := TAP_RADIUS * scaled_x

			var a: float
			var b: float
			var c: float
			var hu: float
			var hv: float
			if (flags & 24) != 0:
				var rx := maxf(0.0001, ELLIPSE_SCALE * scaled_x)
				var ry := maxf(0.0001, ELLIPSE_SCALE * shape_y * scale_x)
				var cr := cos(roll)
				var sr := sin(roll)
				var inv_x := 1.0 / (rx * rx)
				var inv_y := 1.0 / (ry * ry)
				a = cr * cr * inv_x + sr * sr * inv_y
				b = cr * sr * (inv_x - inv_y)
				c = sr * sr * inv_x + cr * cr * inv_y
				hu = sqrt(cr * cr * rx * rx + sr * sr * ry * ry)
				hv = sqrt(sr * sr * rx * rx + cr * cr * ry * ry)
			else:
				var disc := maxf(0.0001, DISC_SCALE * scaled_x)
				var inv := 1.0 / (disc * disc)
				a = inv
				b = 0.0
				c = inv
				hu = disc
				hv = disc

			build.center_u.append(cu)
			build.center_v.append(cv)
			build.depth.append(cd)
			build.coef_a.append(a)
			build.coef_b.append(b)
			build.coef_c.append(c)
			build.half_u.append(hu)
			build.half_v.append(hv)
			build.sample_radius.append(sample_r)
			build.caster_surface.append(surface_id)
			build.caster_local.append(quad)
			build.total_half += maxf(hu, hv)
			build.min_u = minf(build.min_u, cu - hu)
			build.max_u = maxf(build.max_u, cu + hu)
			build.min_v = minf(build.min_v, cv - hv)
			build.max_v = maxf(build.max_v, cv + hv)

static func _prepare_brush(material: ShaderMaterial) -> void:
	if material.has_meta("crown_brush_processed"):
		return
	material.set_meta("crown_brush_processed", true)
	var source = material.get_shader_parameter("brush")
	if not (source is Texture2D):
		return
	var brush := source as Texture2D
	var image := brush.get_image()
	if image == null or image.is_empty():
		return
	if image.is_compressed() and image.decompress() != OK:
		return
	image.clear_mipmaps()
	image.premultiply_alpha()
	image.generate_mipmaps()
	var texture := ImageTexture.create_from_image(image)
	if texture == null:
		return
	material.set_shader_parameter("brush", texture)
	material.set_shader_parameter("brush_premultiplied", true)

static func _is_spray_material(material: ShaderMaterial) -> bool:
	var shader := material.shader
	if shader == null:
		return false
	if shader.resource_path.get_file() == "sprays.gdshader":
		return true
	if shader.resource_name == "sprays":
		return true
	return shader.code.contains("study_leaf") and shader.code.contains("isFoliage")

static func _tap(build: Build, cells: Dictionary, cols: int, cell_size: float, su: float, sv: float, receiver_depth: float) -> float:
	var gx := int(floor((su - build.min_u) / cell_size))
	var gy := int(floor((sv - build.min_v) / cell_size))
	if gx < 0 or gx >= cols or gy < 0:
		return 1.0
	var bucket = cells.get(gy * cols + gx)
	if bucket == null:
		return 1.0
	# Buckets were filled in descending sun depth, so the first ellipse that
	# covers this tap is the nearest occluder and later entries cannot beat it.
	for i in bucket:
		var du: float = su - build.center_u[i]
		var dv: float = sv - build.center_v[i]
		if build.coef_a[i] * du * du + 2.0 * build.coef_b[i] * du * dv + build.coef_c[i] * dv * dv <= 1.0:
			var depth := build.depth[i] - receiver_depth - SHADOW_BIAS
			if depth <= 0.0:
				return 1.0
			return exp(-SHADOW_FALLOFF * depth)
	return 1.0

static func _make_texture(bytes: PackedByteArray, height: int) -> ImageTexture:
	var image := Image.create_from_data(TEXTURE_WIDTH, height, false, Image.FORMAT_R8, bytes)
	return ImageTexture.create_from_image(image)
