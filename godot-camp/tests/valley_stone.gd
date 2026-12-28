extends SceneTree

func fail(message: String) -> void:
	push_error("valley_stone: " + message)
	quit(1)

func check_texture(path: String, side: int, channels: int) -> bool:
	var texture := load(path) as ImageTexture
	if texture == null:
		fail(path + " is not an ImageTexture")
		return false
	var image := texture.get_image()
	if image == null or image.get_width() != side or image.get_height() != side:
		fail(path + " must be %dx%d" % [side, side])
		return false
	if not image.has_mipmaps() or image.get_mipmap_count() < 2:
		fail(path + " is missing mipmaps")
		return false
	image.convert(Image.FORMAT_RGBA8)
	var pixels := image.get_data()
	if pixels.size() < side * side * 4:
		fail(path + " has truncated pixel data")
		return false
	for channel in channels:
		var low := 255
		var high := 0
		for i in range(channel, side * side * 4, 4):
			low = mini(low, pixels[i])
			high = maxi(high, pixels[i])
			if low != high:
				break
		if low == high:
			fail("%s channel %d is constant" % [path, channel])
			return false
	return true

func check_stone(tile: Dictionary) -> bool:
	var path := "res://art/%s.res" % str(tile["name"])
	var mesh := load(path) as ArrayMesh
	if mesh == null or mesh.get_surface_count() < 1:
		fail("Cannot load ArrayMesh " + path)
		return false
	var arrays := mesh.surface_get_arrays(0)
	var vertices = arrays[Mesh.ARRAY_VERTEX]
	var uv = arrays[Mesh.ARRAY_TEX_UV]
	if vertices == null or uv == null or vertices.size() == 0 or uv.size() != vertices.size():
		fail(path + " has invalid vertex or UV arrays")
		return false
	var count: int = vertices.size()
	var c0 = arrays[Mesh.ARRAY_CUSTOM0]
	var c1 = arrays[Mesh.ARRAY_CUSTOM1]
	var c2 = arrays[Mesh.ARRAY_CUSTOM2]
	for pair in [[c0, "CUSTOM0"], [c1, "CUSTOM1"], [c2, "CUSTOM2"]]:
		var channel = pair[0]
		if typeof(channel) != TYPE_PACKED_FLOAT32_ARRAY or channel.size() != count * 4:
			fail("%s %s must be PackedFloat32Array of %d floats" % [path, pair[1], count * 4])
			return false
	var dry := 0
	var wet := 0
	var x0 := INF
	var x1 := -INF
	var z0 := INF
	var z1 := -INF
	for i in count:
		var y: float = uv[i].y
		if y == 0.0:
			dry += 1
		elif y > 0.0:
			wet += 1
		var k := i * 4
		var nx: float = c2[k]
		var ny: float = c2[k + 1]
		var nz: float = c2[k + 2]
		var length2 := nx * nx + ny * ny + nz * nz
		if not is_finite(length2) or length2 <= 1e-12:
			fail("%s has zero CUSTOM2 normal at vertex %d" % [path, i])
			return false
		var bx: float = c0[k]
		var bz: float = c0[k + 2]
		if not is_finite(bx) or not is_finite(bz):
			fail("%s has non-finite bed coordinates at vertex %d" % [path, i])
			return false
		x0 = minf(x0, bx)
		x1 = maxf(x1, bx)
		z0 = minf(z0, bz)
		z1 = maxf(z1, bz)
	if dry == 0 or wet == 0:
		fail("%s needs dry (UV.y=0) and wet (UV.y>0) vertices" % path)
		return false
	if x0 == x1 or z0 == z1:
		fail("%s bed x/z coordinates do not vary" % path)
		return false
	return true

func _init() -> void:
	if not check_texture("res://art/valley_slope.res", 1536, 3):
		return
	if not check_texture("res://art/valley_mineral.res", 512, 4):
		return
	var manifest = load("res://art/valley.json")
	if manifest == null:
		fail("Cannot load res://art/valley.json")
		return
	var found := 0
	for tile in manifest.data.tiles:
		if int(tile["role"]) == 1:
			found += 1
			if not check_stone(tile):
				return
	if found == 0:
		fail("valley.json has no role 1 tile")
		return
	print("valley_stone: OK")
	quit()
