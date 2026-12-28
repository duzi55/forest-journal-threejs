extends SceneTree

const Catalog = preload("res://art/catalog.json")
const Season = preload("res://world/season.gd")
const Shower = preload("res://world/shower.gd")

func _init():
	call_deferred("check")

func check():
	var index:Dictionary = Catalog.data
	for scene in index.scenes.values():
		for asset in scene.refs:
			assert(index.assets.has(asset))
		if scene.path:
			assert(ResourceLoader.exists(scene.path))
	for tree in index.planting:
		assert(index.assets.has(tree.id))
	for year in [0.,.96,1.82,2.31,3.93]:
		assert(is_equal_approx(Season.advance(year,Season.PERIOD),year))
		assert(is_equal_approx(Season.advance(Season.advance(year,3.),8.),Season.advance(year,11.)))
	assert(Shower.sample(43)==Vector4(43,1,1,1))
	assert(Shower.rain_at(68,0,1).y>0 and Shower.rain_at(68,0,0).z==0)
	assert(Shower.rain_at(43,0,1).z<Shower.rain_at(43,0,0).z)
	var counts:Dictionary={}
	var first:PackedScene=load(index.scenes.camp.path)
	var instance=first.instantiate()
	root.add_child(instance)
	current_scene=instance
	var route:=["camp","trees","meadow"]
	for i in 22:
		var id: String = route[i%3]
		var other: String = route[(i+1)%3]
		var world=current_scene
		assert(world.scene_id==id)
		world.set_process(false)
		await process_frame
		var crown=world.get_node("Landscape/Bank" if id=="meadow" else "Landscape/Crown")
		var material=crown.material_override
		if id=="meadow":
			assert(world.depth==null and not world.has_node("Litter"))
			assert(world.rain_at(Vector3.ZERO).canopy==0.)
		else:
			assert(crown.mesh.surface_get_array_len(0)==(35594 if id=="camp" else 25758)*4)
			assert(world.get_node("Litter").mesh==world.litter_mesh)
		assert(material.get_shader_parameter("cover_map")==world.cover_map)
		assert(material.get_shader_parameter("exposure_map")==world.exposure_map)
		assert(world.year==2. and not world.sound.audible)
		assert(world.has_node("glow")== (id=="camp"))
		world.seek(43.)
		world.set_year(2.27)
		world.set_sun(Vector3.UP)
		assert(material.get_shader_parameter("weather")==Vector4(43,1,1,1))
		assert(world.rain.visible and material.get_shader_parameter("sun")==Vector3.UP)
		var nodes=get_node_count()
		if counts.has(id): assert(counts[id]==nodes)
		counts[id]=nodes
		if i==21: break
		var previous:WeakRef=weakref(world)
		var old_audio:WeakRef=weakref(world.sound)
		var old_crown:WeakRef=weakref(crown)
		var menu=world.bar.get_node("Scenes")
		var clicked:=false
		for button in menu.get_children():
			if button.text==index.scenes[other].name:
				button.pressed.emit()
				clicked=true
				break
		assert(clicked)
		await scene_changed
		assert(previous.get_ref()==null and old_audio.get_ref()==null and old_crown.get_ref()==null)
	print("PASS: 21 scene switches, scene-local state, stable node counts ",counts)
	quit()
