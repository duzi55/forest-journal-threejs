extends SceneTree

const MARKS_WIDTH := 416
const MARKS_HEIGHT := 167
const MARKS_BYTES := MARKS_WIDTH * MARKS_HEIGHT * 4 * 4
const VOLUME_WIDTH := 181
const VOLUME_HEIGHT := 92
const VOLUME_DEPTH := 82
const VOLUME_BYTES := VOLUME_WIDTH * VOLUME_HEIGHT * VOLUME_DEPTH * 2

func fail(message: String) -> void:
	push_error("bake_front: " + message)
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

func read_file(path: String, size: int, label: String) -> PackedByteArray:
	var f := FileAccess.open(path, FileAccess.READ)
	if f == null:
		fail("Cannot open %s: %s" % [path, error_string(FileAccess.get_open_error())])
		return PackedByteArray()
	var length := f.get_length()
	if size >= 0 and length != size:
		f.close()
		fail("%s must be %d bytes, got %d" % [label, size, length])
		return PackedByteArray()
	if size < 0 and length <= 0:
		f.close()
		fail("%s is empty" % label)
		return PackedByteArray()
	var data := f.get_buffer(length)
	f.close()
	if data.size() != length:
		fail("%s could not be read completely" % label)
		return PackedByteArray()
	return data

func _init():
	var meta_bytes := read_file("res://.godot/front.json", -1, "front.json")
	if meta_bytes.is_empty():
		return
	var json := JSON.new()
	if json.parse(meta_bytes.get_string_from_utf8()) != OK:
		fail("Invalid front.json at line %d: %s" % [json.get_error_line(), json.get_error_message()])
		return
	var meta = json.data
	if typeof(meta) != TYPE_DICTIONARY:
		fail("front.json root must be an object")
		return
	for key in ["origin", "invSize"]:
		var values = meta.get(key)
		if typeof(values) != TYPE_ARRAY or values.size() != 3:
			fail("front.json %s must contain 3 numbers" % key)
			return
		for value in values:
			if not is_number(value):
				fail("front.json %s must contain only numbers" % key)
				return
	if not is_number(meta.get("thickness")):
		fail("front.json thickness must be a number")
		return
	var matrix = meta.get("matrix")
	if typeof(matrix) != TYPE_ARRAY or matrix.size() != 16:
		fail("front.json matrix must contain 16 numbers")
		return
	for value in matrix:
		if not is_number(value):
			fail("front.json matrix must contain only numbers")
			return
	var rows = meta.get("rows")
	if not is_number(rows) or float(rows) != floor(float(rows)) or float(rows) != float(MARKS_HEIGHT):
		fail("front.json rows must be %d" % MARKS_HEIGHT)
		return

	var marks_bytes := read_file("res://.godot/front_marks.bin", MARKS_BYTES, "front marks")
	if marks_bytes.is_empty():
		return
	var marks := Image.create_from_data(MARKS_WIDTH, MARKS_HEIGHT, false, Image.FORMAT_RGBAF, marks_bytes)
	if marks == null or marks.is_empty() or marks.get_width() != MARKS_WIDTH or marks.get_height() != MARKS_HEIGHT or marks.get_format() != Image.FORMAT_RGBAF:
		fail("front marks must be %dx%d RGBAF" % [MARKS_WIDTH, MARKS_HEIGHT])
		return
	if not keep(ImageTexture.create_from_image(marks), "front_marks"):
		return

	var volume_bytes := read_file("res://.godot/front_volume.bin", VOLUME_BYTES, "front volume")
	if volume_bytes.is_empty():
		return
	if not keep(ImageTexture.create_from_image(Image.create_from_data(181, 92 * 82, false, Image.FORMAT_RG8, volume_bytes)), "front_volume"):
		return

	var wisps := Image.load_from_file("res://.godot/front_wisps.png")
	if wisps == null or wisps.is_empty():
		fail("Invalid front wisps PNG")
		return
	wisps.flip_y()
	wisps.generate_mipmaps()
	if not keep(ImageTexture.create_from_image(wisps), "front_wisps"):
		return

	var out := FileAccess.open("res://art/front.json", FileAccess.WRITE)
	if out == null:
		fail("Cannot write res://art/front.json: " + error_string(FileAccess.get_open_error()))
		return
	out.store_buffer(meta_bytes)
	out.flush()
	var write_err := out.get_error()
	out.close()
	if write_err != OK:
		fail("Cannot write res://art/front.json: " + error_string(write_err))
		return
	print("baked front marks ", MARKS_WIDTH, "x", MARKS_HEIGHT, " rows ", int(rows), ", volume ", VOLUME_WIDTH, "x", VOLUME_HEIGHT, "x", VOLUME_DEPTH)
	quit()
