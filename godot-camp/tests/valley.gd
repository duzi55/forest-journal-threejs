extends SceneTree

const Catalog = preload("res://art/catalog.json")
const Survey = preload("res://art/valley.json")
const Field = preload("res://art/valley_field.res")
const Shower = preload("res://world/shower.gd")

func _init():
	call_deferred("check")

func check():
	var survey:Dictionary=Survey.data
	assert(survey.schema==3 and survey.route.size()==631)
	var roles:Dictionary={}
	var allowed:Dictionary={}
	for entry in survey.tiles:
		var role=entry["role"]
		assert(typeof(role)==TYPE_INT or typeof(role)==TYPE_FLOAT)
		var label:=str(entry["name"])
		roles[label]=int(role)
		var reach:=float(entry["range"])
		if reach>=200. or Vector2(float(entry["x"]),float(entry["z"])).distance_to(Vector2.ZERO)<=float(entry["radius"])+reach+4.:
			allowed[label]=true
	var world=load(Catalog.data.scenes["stump-valley"].path).instantiate()
	root.add_child(world)
	current_scene=world
	world.set_process(false)
	var front:MultiMeshInstance3D=world.get_node("CloudFront")
	assert(front.multimesh.instance_count==128*167)
	var front_material:ShaderMaterial=front.material_override
	var volume:ImageTexture3D=front_material.get_shader_parameter("volume")
	assert(volume.get_width()==181 and volume.get_height()==92 and volume.get_depth()==82)
	var marks:Texture2D=front_material.get_shader_parameter("marks")
	assert(marks.get_width()==416 and marks.get_height()==167)
	var wisps:Texture2D=front_material.get_shader_parameter("wisps")
	assert(wisps.get_width()==512 and wisps.get_height()==512)
	var terrain=world.get_node("Landscape")
	var start:Vector3=world.eye.position
	assert(start.is_equal_approx(Vector3(0,10,0)))
	var viewport_size:Vector2=world.get_viewport().get_visible_rect().size
	var aspect:float=viewport_size.x/viewport_size.y
	var tall:=1.-smoothstep(.53,1.77,aspect)
	var near_size:float=2.*world.eye.near*tan(deg_to_rad(world.eye.fov)*.5)
	var shift:float=0. if tall<=.01 else .084*tall*near_size*aspect
	assert(world.eye.projection==Camera3D.PROJECTION_FRUSTUM)
	assert(is_equal_approx(world.eye.size,near_size))
	assert(world.eye.frustum_offset.is_equal_approx(Vector2(shift,0.)))
	var first:int=terrain.get_child_count()
	assert(first>0 and first<survey.tiles.size())
	var field:Image=Field.get_image()
	assert(field.get_size()==Vector2i(280,280))
	world.seek(43.)
	var under:=false
	var open:=false
	var path:=PackedVector3Array()
	var visited:Dictionary={}
	var off_roles:Dictionary={}
	for i in 201:
		world.set_progress(i/200.)
		var p:Vector3=world.eye.position
		if Vector2(p.x,p.z).length()>=13.:
			assert(world.eye.frustum_offset.is_equal_approx(Vector2.ZERO))
		if i>0: assert(p.distance_to(path[-1])<.65)
		path.append(p)
		var uv:=(Vector2(p.x,p.z)-Vector2(-48,-96))/112.
		var cell:=field.get_pixelv(Vector2i(uv*280.))
		assert(p.y>cell.r+.45)
		var cover:=cell.b if p.y<cell.g else 0.
		var rain:Dictionary=world.rain_at(p)
		var expected:=Shower.rain_at(43.,clampf(.135*p.x+.098*p.z,-8.,8.),cover)
		assert(is_equal_approx(rain.canopy,cover) and is_equal_approx(rain.through,expected.z))
		if cover>.15:
			under=true
			assert(world.rain_at(p+Vector3.UP*40.).canopy==0.)
		if cover==0.: open=true
		for mesh in terrain.get_children():
			visited[mesh.mesh.resource_name]=true
			var role:int=roles.get(String(mesh.name),-1)
			assert(role>=0)
			if role==3 or role==7:
				off_roles[role]=true
				assert(mesh.cast_shadow==GeometryInstance3D.SHADOW_CASTING_SETTING_OFF)
			else:
				assert(mesh.cast_shadow==GeometryInstance3D.SHADOW_CASTING_SETTING_ON)
	assert(under and open)
	assert(off_roles.has(3) and off_roles.has(7))
	assert(is_equal_approx(world.eye.position.z,-63.))
	assert(world.elapsed==43. and not world.playing)
	for i in range(200,-1,-1):
		world.set_progress(i/200.)
		assert(world.eye.position.is_equal_approx(path[i]))
	# Forward/back loading restores the start with a bounded, settled tile set.
	var returned:int=terrain.get_child_count()
	assert(world.eye.position.is_equal_approx(start))
	assert(returned>=first and returned<=allowed.size() and returned<survey.tiles.size())
	for mesh in terrain.get_children():
		assert(allowed.has(String(mesh.name)))
	for i in range(1,201):
		world.set_progress(i/200.)
	for i in range(200,-1,-1):
		world.set_progress(i/200.)
		assert(world.eye.position.is_equal_approx(path[i]))
	assert(world.eye.position.is_equal_approx(start))
	assert(terrain.get_child_count()==returned)
	world.travel.value=.5
	assert(is_equal_approx(world.progress,.5))
	assert(world.rain.position==world.eye.position)
	for code in [KEY_W,KEY_S]:
		var held:=InputEventKey.new()
		held.keycode=code
		held.pressed=true
		Input.parse_input_event(held)
		Input.flush_buffered_events()
		world._process(.1)
		held=held.duplicate()
		held.pressed=false
		Input.parse_input_event(held)
		Input.flush_buffered_events()
		assert(world.elapsed==43.)
		if code==KEY_W: assert(world.progress>.5)
	assert(is_equal_approx(world.progress,.5))
	var event:=InputEventKey.new()
	event.keycode=KEY_HOME
	event.pressed=true
	world._unhandled_input(event)
	assert(world.eye.position.is_equal_approx(start))
	assert(is_zero_approx(world.travel.value))
	world.seek(0.)
	assert(world.rain_at(start).through==0.)
	await process_frame
	print("PASS: valley route, return, canopy and rain, ",visited.size()," tiles visited")
	quit()
