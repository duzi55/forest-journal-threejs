extends SceneTree

const FIELD_SIZE := 280
const FIELD_BYTES := FIELD_SIZE * FIELD_SIZE * 4 * 4
const MINERAL_SIZE := 512
const MINERAL_BYTES := MINERAL_SIZE * MINERAL_SIZE * 4
const TIDE_SIZE := 512
const CONTACT_WIDTH := 240
const CONTACT_HEIGHT := 2048
const SWATCH_WIDTH := 256
const CHANNELS := ["position", "normal", "uv", "uv2", "index"]
const STRIDES := [12, 12, 8, 8, 4]

func fail(message: String) -> void:
	push_error("bake_valley: " + message)
	quit(1)

func is_number(value) -> bool:
	var kind := typeof(value)
	return kind == TYPE_FLOAT or kind == TYPE_INT

# Save a native compressed resource, stopping on the first write error.
func keep(res: Resource, label: String) -> bool:
	var path := "res://art/" + label + ".res"
	var err := ResourceSaver.save(res, path, ResourceSaver.FLAG_COMPRESS)
	if err != OK:
		fail("Cannot save %s: %s" % [path, error_string(err)])
		return false
	return true

func read_exact(f: FileAccess, size: int, label: String) -> PackedByteArray:
	var remaining := f.get_length() - f.get_position()
	if size < 0 or size > remaining:
		fail("%s is truncated: need %d bytes, %d remain" % [label, size, remaining])
		return PackedByteArray()
	var data := f.get_buffer(size)
	if data.size() != size:
		fail("%s could not be read completely" % label)
		return PackedByteArray()
	return data

func read_blob(f: FileAccess, label: String) -> PackedByteArray:
	if f.get_length() - f.get_position() < 4:
		fail("%s is missing its size prefix" % label)
		return PackedByteArray()
	var size := f.get_32()
	if size <= 0:
		fail("%s is empty" % label)
		return PackedByteArray()
	return read_exact(f, size, label)

func texture_payload(blob: PackedByteArray, label: String, width: int, height: int) -> PackedByteArray:
	if blob.size() < 8:
		fail("%s is missing its width and height" % label)
		return PackedByteArray()
	var actual_width := int(blob.decode_u32(0))
	var actual_height := int(blob.decode_u32(4))
	if actual_width != width or actual_height != height:
		fail("%s must be %dx%d, got %dx%d" % [label, width, height, actual_width, actual_height])
		return PackedByteArray()
	var bytes := width * height * 4
	if blob.size() - 8 != bytes:
		fail("%s must contain %d pixel bytes, got %d" % [label, bytes, blob.size() - 8])
		return PackedByteArray()
	return blob.slice(8)

func _init():
	var manifest_file := FileAccess.open("res://.godot/valley.json", FileAccess.READ)
	if manifest_file == null:
		fail("Cannot open res://.godot/valley.json: " + error_string(FileAccess.get_open_error()))
		return
	var manifest_length := manifest_file.get_length()
	var manifest_bytes := manifest_file.get_buffer(manifest_length)
	if manifest_bytes.size() != manifest_length:
		fail("Cannot read res://.godot/valley.json completely")
		return
	manifest_file.close()
	var json := JSON.new()
	if json.parse(manifest_bytes.get_string_from_utf8()) != OK:
		fail("Invalid valley.json at line %d: %s" % [json.get_error_line(), json.get_error_message()])
		return
	var manifest = json.data
	if typeof(manifest) != TYPE_DICTIONARY:
		fail("valley.json root must be an object")
		return
	if not is_number(manifest.get("schema")) or float(manifest.get("schema")) != 3.0:
		fail("Unsupported valley.json schema; expected 3")
		return
	var tiles = manifest.get("tiles")
	if typeof(tiles) != TYPE_ARRAY or tiles.is_empty():
		fail("valley.json tiles must be a non-empty array")
		return
	var roles := {}
	for i in tiles.size():
		var tile = tiles[i]
		if typeof(tile) != TYPE_DICTIONARY:
			fail("tile %d must be an object" % i)
			return
		var tile_name = tile.get("name")
		if typeof(tile_name) != TYPE_STRING:
			fail("tile %d name must be a string" % i)
			return
		if tile_name != "valley_%d" % i:
			fail("tile %d must be named valley_%d, got %s" % [i, i, tile_name])
			return
		for key in ["x", "z", "radius", "range"]:
			if not is_number(tile.get(key)):
				fail("tile %s %s must be a number" % [tile_name, key])
				return
		var role = tile.get("role")
		if not is_number(role) or float(role) != floor(float(role)) or float(role) < 0.0 or float(role) > 8.0:
			fail("tile %s role must be an integer from 0 to 8" % tile_name)
			return
		roles[int(role)] = true
		var tile_lods = tile.get("lods")
		if typeof(tile_lods) != TYPE_ARRAY:
			fail("tile %s lods must be an array" % tile_name)
			return
		var previous := -1.0
		for j in tile_lods.size():
			var threshold = tile_lods[j]
			if not is_number(threshold):
				fail("tile %s lods[%d] must be a number" % [tile_name, j])
				return
			var value := float(threshold)
			if value <= 0.0 or value >= 1.0 or value <= previous:
				fail("tile %s lods[%d] must increase within 0..1" % [tile_name, j])
				return
			previous = value
	for required in [0, 1, 2, 3, 4, 7, 8]:
		if not roles.has(required):
			fail("valley.json is missing required static layer role %d" % required)
			return
	var route = manifest.get("route")
	if typeof(route) != TYPE_ARRAY or route.size() < 2:
		fail("valley.json route requires at least two samples")
		return
	for i in route.size():
		var point = route[i]
		if typeof(point) != TYPE_ARRAY or point.size() != 5:
			fail("route[%d] must contain 5 numbers" % i)
			return
		for value in point:
			if not is_number(value):
				fail("route[%d] must contain only numbers" % i)
				return

	var f := FileAccess.open("res://.godot/valley.bin", FileAccess.READ)
	if f == null:
		fail("Cannot open res://.godot/valley.bin: " + error_string(FileAccess.get_open_error()))
		return
	var rain_bytes := read_exact(f, FIELD_BYTES, "rain field")
	if rain_bytes.is_empty():
		return
	var field := Image.create_from_data(FIELD_SIZE, FIELD_SIZE, false, Image.FORMAT_RGBAF, rain_bytes)
	if field == null or field.is_empty() or field.get_width() != FIELD_SIZE or field.get_height() != FIELD_SIZE or field.get_format() != Image.FORMAT_RGBAF:
		fail("rain field must be %dx%d RGBAF" % [FIELD_SIZE, FIELD_SIZE])
		return
	field.convert(Image.FORMAT_RGBAH)
	if field.get_format() != Image.FORMAT_RGBAH:
		fail("rain field could not be converted to RGBAH")
		return
	if not keep(ImageTexture.create_from_image(field), "valley_field"):
		return

	var custom0 := read_blob(f, "custom0")
	if custom0.is_empty():
		return
	var custom1 := read_blob(f, "custom1")
	if custom1.is_empty():
		return
	var rock_custom0 := read_blob(f, "rock custom0")
	if rock_custom0.is_empty():
		return
	var rock_custom1 := read_blob(f, "rock custom1")
	if rock_custom1.is_empty():
		return
	var rock_custom2 := read_blob(f, "rock custom2")
	if rock_custom2.is_empty():
		return
	var mineral_bytes := read_blob(f, "mineral paper")
	if mineral_bytes.is_empty():
		return
	if mineral_bytes.size() != MINERAL_BYTES:
		fail("mineral paper must be %d bytes, got %d" % [MINERAL_BYTES, mineral_bytes.size()])
		return
	var timber_custom0 := read_blob(f, "timber custom0")
	if timber_custom0.is_empty():
		return
	var timber_custom1 := read_blob(f, "timber custom1")
	if timber_custom1.is_empty():
		return
	var timber_custom2 := read_blob(f, "timber custom2")
	if timber_custom2.is_empty():
		return
	var stream_custom0 := read_blob(f, "stream custom0")
	if stream_custom0.is_empty():
		return
	var stream_custom1 := read_blob(f, "stream custom1")
	if stream_custom1.is_empty():
		return
	var tide_blob := read_blob(f, "tide texture")
	if tide_blob.is_empty():
		return
	var contact_blob := read_blob(f, "contact texture")
	if contact_blob.is_empty():
		return
	var leaf_custom0 := read_blob(f, "leaf custom0")
	if leaf_custom0.is_empty():
		return
	var leaf_custom1 := read_blob(f, "leaf custom1")
	if leaf_custom1.is_empty():
		return
	var leaf_custom2 := read_blob(f, "leaf custom2")
	if leaf_custom2.is_empty():
		return
	var leaf_custom3 := read_blob(f, "leaf custom3")
	if leaf_custom3.is_empty():
		return
	var leaf_swatches := read_blob(f, "leaf swatches")
	if leaf_swatches.is_empty():
		return
	if rock_custom0.size() % 16 != 0 or rock_custom1.size() != rock_custom0.size() or rock_custom2.size() != rock_custom0.size():
		fail("rock custom attributes have inconsistent sizes")
		return
	if timber_custom0.size() % 16 != 0 or timber_custom1.size() != timber_custom0.size() or timber_custom2.size() != timber_custom0.size():
		fail("timber custom attributes have inconsistent sizes")
		return
	if stream_custom0.size() % 16 != 0 or stream_custom1.size() != stream_custom0.size():
		fail("stream custom attributes have inconsistent sizes")
		return
	if leaf_custom0.size() % 16 != 0 or leaf_custom1.size() != leaf_custom0.size() or leaf_custom2.size() != leaf_custom0.size() or leaf_custom3.size() != leaf_custom0.size():
		fail("leaf custom attributes have inconsistent sizes")
		return
	if leaf_swatches.size() % (SWATCH_WIDTH * 4) != 0:
		fail("leaf swatches must contain %d-pixel RGBA8 rows" % SWATCH_WIDTH)
		return
	var tide_pixels := texture_payload(tide_blob, "tide texture", TIDE_SIZE, TIDE_SIZE)
	if tide_pixels.is_empty():
		return
	var contact_pixels := texture_payload(contact_blob, "contact texture", CONTACT_WIDTH, CONTACT_HEIGHT)
	if contact_pixels.is_empty():
		return
	var mineral := Image.create_from_data(MINERAL_SIZE, MINERAL_SIZE, false, Image.FORMAT_RGBA8, mineral_bytes)
	if mineral == null or mineral.is_empty() or mineral.get_width() != MINERAL_SIZE or mineral.get_height() != MINERAL_SIZE or mineral.get_format() != Image.FORMAT_RGBA8:
		fail("mineral paper must be %dx%d RGBA8" % [MINERAL_SIZE, MINERAL_SIZE])
		return
	mineral.generate_mipmaps()
	if not keep(ImageTexture.create_from_image(mineral), "valley_mineral"):
		return
	var tide := Image.create_from_data(TIDE_SIZE, TIDE_SIZE, false, Image.FORMAT_RGBA8, tide_pixels)
	if tide == null or tide.is_empty() or tide.get_width() != TIDE_SIZE or tide.get_height() != TIDE_SIZE or tide.get_format() != Image.FORMAT_RGBA8:
		fail("tide texture must be %dx%d RGBA8" % [TIDE_SIZE, TIDE_SIZE])
		return
	tide.generate_mipmaps()
	if not keep(ImageTexture.create_from_image(tide), "valley_tide"):
		return
	var contact := Image.create_from_data(CONTACT_WIDTH, CONTACT_HEIGHT, false, Image.FORMAT_RGBA8, contact_pixels)
	if contact == null or contact.is_empty() or contact.get_width() != CONTACT_WIDTH or contact.get_height() != CONTACT_HEIGHT or contact.get_format() != Image.FORMAT_RGBA8:
		fail("contact texture must be %dx%d RGBA8" % [CONTACT_WIDTH, CONTACT_HEIGHT])
		return
	contact.generate_mipmaps()
	if not keep(ImageTexture.create_from_image(contact), "valley_contacts"):
		return
	var swatch_height: int = leaf_swatches.size() / (SWATCH_WIDTH * 4)
	var swatches := Image.create_from_data(SWATCH_WIDTH, swatch_height, false, Image.FORMAT_RGBA8, leaf_swatches)
	if swatches == null or swatches.is_empty() or swatches.get_width() != SWATCH_WIDTH or swatches.get_height() != swatch_height or swatches.get_format() != Image.FORMAT_RGBA8:
		fail("leaf swatches must be %dx%d RGBA8" % [SWATCH_WIDTH, swatch_height])
		return
	if not keep(ImageTexture.create_from_image(swatches), "valley_swatches"):
		return

	for i in tiles.size():
		var name: String = tiles[i]["name"]
		var blobs := []
		for channel in CHANNELS:
			var blob := read_blob(f, "%s %s" % [name, channel])
			if blob.is_empty():
				return
			blobs.append(blob)
		for c in CHANNELS.size():
			if blobs[c].size() % STRIDES[c] != 0:
				fail("%s %s byte size %d is not a multiple of %d" % [name, CHANNELS[c], blobs[c].size(), STRIDES[c]])
				return
		var vertices: int = blobs[0].size() / STRIDES[0]
		for c in range(1, 4):
			if blobs[c].size() / STRIDES[c] != vertices:
				fail("%s %s count does not match position count %d" % [name, CHANNELS[c], vertices])
				return
		var indices: PackedInt32Array = blobs[4].to_int32_array()
		if indices.size() % 3 != 0:
			fail("%s index count %d is not a multiple of 3" % [name, indices.size()])
			return
		for index in indices:
			if index < 0 or index >= vertices:
				fail("%s index %d is outside vertex range 0..%d" % [name, index, vertices - 1])
				return
		var arrays := []
		arrays.resize(Mesh.ARRAY_MAX)
		arrays[Mesh.ARRAY_VERTEX] = blobs[0].to_vector3_array()
		arrays[Mesh.ARRAY_NORMAL] = blobs[1].to_vector3_array()
		arrays[Mesh.ARRAY_TEX_UV] = blobs[2].to_vector2_array()
		arrays[Mesh.ARRAY_TEX_UV2] = blobs[3].to_vector2_array()
		arrays[Mesh.ARRAY_INDEX] = indices
		var flags := 0
		var role := int(tiles[i]["role"])
		if role == 7:
			if custom0.size() != vertices * 16 or custom1.size() != vertices * 16:
				fail("%s custom attributes do not match %d vertices" % [name, vertices])
				return
			arrays[Mesh.ARRAY_CUSTOM0] = custom0.to_float32_array()
			arrays[Mesh.ARRAY_CUSTOM1] = custom1.to_float32_array()
			flags |= Mesh.ARRAY_CUSTOM_RGBA_FLOAT << Mesh.ARRAY_FORMAT_CUSTOM0_SHIFT
			flags |= Mesh.ARRAY_CUSTOM_RGBA_FLOAT << Mesh.ARRAY_FORMAT_CUSTOM1_SHIFT
		elif role == 1:
			if rock_custom0.size() != vertices * 16 or rock_custom1.size() != vertices * 16 or rock_custom2.size() != vertices * 16:
				fail("%s rock attributes do not match %d vertices" % [name, vertices])
				return
			arrays[Mesh.ARRAY_CUSTOM0] = rock_custom0.to_float32_array()
			arrays[Mesh.ARRAY_CUSTOM1] = rock_custom1.to_float32_array()
			arrays[Mesh.ARRAY_CUSTOM2] = rock_custom2.to_float32_array()
			flags |= Mesh.ARRAY_CUSTOM_RGBA_FLOAT << Mesh.ARRAY_FORMAT_CUSTOM0_SHIFT
			flags |= Mesh.ARRAY_CUSTOM_RGBA_FLOAT << Mesh.ARRAY_FORMAT_CUSTOM1_SHIFT
			flags |= Mesh.ARRAY_CUSTOM_RGBA_FLOAT << Mesh.ARRAY_FORMAT_CUSTOM2_SHIFT
		elif role == 2:
			if timber_custom0.size() != vertices * 16 or timber_custom1.size() != vertices * 16 or timber_custom2.size() != vertices * 16:
				fail("%s timber attributes do not match %d vertices" % [name, vertices])
				return
			arrays[Mesh.ARRAY_CUSTOM0] = timber_custom0.to_float32_array()
			arrays[Mesh.ARRAY_CUSTOM1] = timber_custom1.to_float32_array()
			arrays[Mesh.ARRAY_CUSTOM2] = timber_custom2.to_float32_array()
			flags |= Mesh.ARRAY_CUSTOM_RGBA_FLOAT << Mesh.ARRAY_FORMAT_CUSTOM0_SHIFT
			flags |= Mesh.ARRAY_CUSTOM_RGBA_FLOAT << Mesh.ARRAY_FORMAT_CUSTOM1_SHIFT
			flags |= Mesh.ARRAY_CUSTOM_RGBA_FLOAT << Mesh.ARRAY_FORMAT_CUSTOM2_SHIFT
		elif role == 3:
			if stream_custom0.size() != vertices * 16 or stream_custom1.size() != vertices * 16:
				fail("%s stream attributes do not match %d vertices" % [name, vertices])
				return
			arrays[Mesh.ARRAY_CUSTOM0] = stream_custom0.to_float32_array()
			arrays[Mesh.ARRAY_CUSTOM1] = stream_custom1.to_float32_array()
			flags |= Mesh.ARRAY_CUSTOM_RGBA_FLOAT << Mesh.ARRAY_FORMAT_CUSTOM0_SHIFT
			flags |= Mesh.ARRAY_CUSTOM_RGBA_FLOAT << Mesh.ARRAY_FORMAT_CUSTOM1_SHIFT
		elif role == 5:
			if leaf_custom0.size() != vertices * 16 or leaf_custom1.size() != vertices * 16 or leaf_custom2.size() != vertices * 16 or leaf_custom3.size() != vertices * 16:
				fail("%s leaf attributes do not match %d vertices" % [name, vertices])
				return
			arrays[Mesh.ARRAY_CUSTOM0] = leaf_custom0.to_float32_array()
			arrays[Mesh.ARRAY_CUSTOM1] = leaf_custom1.to_float32_array()
			arrays[Mesh.ARRAY_CUSTOM2] = leaf_custom2.to_float32_array()
			arrays[Mesh.ARRAY_CUSTOM3] = leaf_custom3.to_float32_array()
			flags |= Mesh.ARRAY_CUSTOM_RGBA_FLOAT << Mesh.ARRAY_FORMAT_CUSTOM0_SHIFT
			flags |= Mesh.ARRAY_CUSTOM_RGBA_FLOAT << Mesh.ARRAY_FORMAT_CUSTOM1_SHIFT
			flags |= Mesh.ARRAY_CUSTOM_RGBA_FLOAT << Mesh.ARRAY_FORMAT_CUSTOM2_SHIFT
			flags |= Mesh.ARRAY_CUSTOM_RGBA_FLOAT << Mesh.ARRAY_FORMAT_CUSTOM3_SHIFT
		var mesh := ArrayMesh.new()
		var lods := {}
		for threshold in tiles[i].lods:
			var data := read_blob(f, name+" LOD")
			var reduced := data.to_int32_array()
			if reduced.is_empty() or data.size()%12 or reduced.size()>=indices.size():
				fail("Invalid LOD for "+name)
				return
			for index in reduced:
				if index<0 or index>=vertices:
					fail("Invalid LOD index for "+name)
					return
			lods[float(threshold)] = reduced
		mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays, [], lods, flags)
		if mesh.get_surface_count() != 1:
			fail("%s could not be added as a surface" % name)
			return
		mesh.resource_name = name
		if not keep(mesh, name):
			return
		print(name, " vertices ", vertices, " indices ", indices.size())

	if f.get_position() != f.get_length():
		fail("valley.bin has %d trailing bytes" % (f.get_length() - f.get_position()))
		return
	f.close()

	for brush in ["valley_tufts","valley_paper","valley_slope","valley_crowns","valley_mountain"]:
		var image := Image.load_from_file("res://.godot/"+brush+".png")
		if not image or image.is_empty():
			fail("Invalid brush "+brush)
			return
		if brush != "valley_slope":
			image.flip_y()
		image.generate_mipmaps()
		if not keep(ImageTexture.create_from_image(image),brush):
			return
	var out := FileAccess.open("res://art/valley.json", FileAccess.WRITE)
	if out == null:
		fail("Cannot write res://art/valley.json: " + error_string(FileAccess.get_open_error()))
		return
	out.store_buffer(manifest_bytes)
	out.flush()
	var write_err := out.get_error()
	out.close()
	if write_err != OK:
		fail("Cannot write res://art/valley.json: " + error_string(write_err))
		return
	print("baked ", tiles.size(), " valley tiles")
	quit()
