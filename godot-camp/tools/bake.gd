extends SceneTree

# Convert the temporary typed arrays to native, compressed Godot resources.
func keep(res: Resource, label: String):
	var err := ResourceSaver.save(res, "res://art/" + label + ".res", ResourceSaver.FLAG_COMPRESS)
	assert(err == OK)

func _init():
	var f := FileAccess.open("res://.godot/data.bin", FileAccess.READ)
	var manifest = JSON.parse_string(FileAccess.get_file_as_string("res://.godot/names.json"))
	if manifest.schema != 3:
		push_error("Re-run export.mjs to update the batch schema")
		quit(1)
		return
	for label in manifest.names:
		var mesh := ArrayMesh.new()
		var a := []
		a.resize(Mesh.ARRAY_MAX)
		var flags := 0
		for channel in [Mesh.ARRAY_VERTEX,Mesh.ARRAY_NORMAL,Mesh.ARRAY_TEX_UV,Mesh.ARRAY_TEX_UV2,Mesh.ARRAY_CUSTOM0,Mesh.ARRAY_CUSTOM1,Mesh.ARRAY_CUSTOM2,Mesh.ARRAY_CUSTOM3,Mesh.ARRAY_INDEX]:
			var size := f.get_32()
			if not size: continue
			var data := f.get_buffer(size)
			match channel:
				Mesh.ARRAY_VERTEX,Mesh.ARRAY_NORMAL: a[channel]=data.to_vector3_array()
				Mesh.ARRAY_TEX_UV,Mesh.ARRAY_TEX_UV2: a[channel]=data.to_vector2_array()
				Mesh.ARRAY_INDEX: a[channel]=data.to_int32_array()
				_:
					a[channel]=data.to_float32_array()
					flags |= Mesh.ARRAY_CUSTOM_RGBA_FLOAT << (Mesh.ARRAY_FORMAT_CUSTOM0_SHIFT+3*(channel-Mesh.ARRAY_CUSTOM0))
		mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,a,[],{},flags)
		mesh.resource_name=label
		print(label, " vertices ", a[0].size())
		keep(mesh,label)
	for prefix in ["","pair_"]:
		var coverage := Image.create_from_data(2560,1280,false,Image.FORMAT_R8,f.get_buffer(320*320*32))
		keep(ImageTexture.create_from_image(coverage),prefix+"cover")
		var field := Image.create_from_data(320,320,false,Image.FORMAT_RGBAF,f.get_buffer(320*320*16))
		field.convert(Image.FORMAT_RGBAH)
		keep(ImageTexture.create_from_image(field),prefix+"exposure")
	var meadow := Image.create_from_data(320,320,false,Image.FORMAT_RGBAF,f.get_buffer(320*320*16))
	meadow.convert(Image.FORMAT_RGBAH)
	keep(ImageTexture.create_from_image(meadow),"meadow_exposure")
	var swatches := Image.create_from_data(256,32,false,Image.FORMAT_RGBA8,f.get_buffer(256*32*4))
	keep(ImageTexture.create_from_image(swatches),"swatches")
	assert(f.get_position()==f.get_length())
	for label in ["brush","rug","meadowBrush"]:
		var img := Image.load_from_file("res://.godot/"+label+".png")
		img.flip_y()
		img.generate_mipmaps()
		keep(ImageTexture.create_from_image(img),"weave" if label=="rug" else label)
	quit()
