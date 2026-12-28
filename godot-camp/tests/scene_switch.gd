extends SceneTree

const Catalog = preload("res://art/catalog.json")
const Survey = preload("res://art/valley.json")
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
	var route:=["camp","trees","meadow","stump-valley"]
	for i in 22:
		var id: String = route[i%route.size()]
		var other: String = route[(i+1)%route.size()]
		var world=current_scene
		assert(world.scene_id==id)
		world.set_process(false)
		await process_frame
		var valley:=id=="stump-valley"
		var crown=world.get_node("Landscape").get_child(0) if valley else world.get_node("Landscape/Bank" if id=="meadow" else "Landscape/Crown")
		var material=crown.material_override
		if valley:
			assert(world.progress==0. and world.eye.projection==Camera3D.PROJECTION_FRUSTUM)
			assert(material.get_shader_parameter("field")!=null)
		elif id=="meadow":
			assert(world.depth==null and not world.has_node("Litter"))
			assert(world.rain_at(Vector3.ZERO).canopy==0.)
		else:
			assert(crown.mesh.surface_get_array_len(0)==(35594 if id=="camp" else 25758)*4)
			assert(world.get_node("Litter").mesh==world.litter_mesh)
		if not valley:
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
		if valley and i==19:
			var terrain=world.get_node("Landscape")
			var landmark:Vector3=world.eye.position
			var fresh:int=terrain.get_child_count()
			var allowed:=0
			for entry in Survey.data.tiles:
				var reach:=float(entry["range"])
				if reach>=200. or Vector2(float(entry["x"]),float(entry["z"])).distance_to(Vector2.ZERO)<=float(entry["radius"])+reach+4.:
					allowed+=1
			var settled:=0
			for lap in 2:
				for step in range(1,201):
					world.set_progress(step/200.)
				for step in range(200,-1,-1):
					world.set_progress(step/200.)
				assert(world.eye.position.is_equal_approx(landmark))
				var tile_count:=terrain.get_child_count()
				if lap==0:
					settled=tile_count
					assert(tile_count>=fresh and tile_count<=allowed and tile_count<Survey.data.tiles.size())
				else:
					assert(tile_count==settled)
			var stable_nodes=get_node_count()
			var year=world.year
			for change in 20:
				year=Season.advance(year,.6)
				world.set_year(year)
			assert(get_node_count()==stable_nodes)
			world.set_year(2.27)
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
