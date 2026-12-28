extends SceneTree

func _init():
	call_deferred("check_scene")

func key(camp, code:Key):
	var event:=InputEventKey.new()
	event.pressed=true
	event.keycode=code
	camp._unhandled_input(event)

func check_scene():
	var camp=load("res://camp.tscn").instantiate()
	root.add_child(camp)
	camp.set_process(false)
	await process_frame
	assert(camp.get_node("Landscape").get_child_count()==13)
	assert(camp.get_node("Landscape/Crown").mesh.surface_get_array_len(0)==35594*4)
	assert(camp.rain.multimesh.instance_count==3750)
	var floor_map:Texture2D=load("res://art/exposure.res")
	var field=floor_map.get_image()
	var probes:Dictionary={}
	var roof:=0
	var leaves:=0
	for y in field.get_height():
		for x in field.get_width():
			var cell:=field.get_pixel(x,y)
			var point:=Vector3((x+.5)*14./320.-7.,.75,(y+.5)*14./320.-7.)
			if cell.a>1.:
				roof+=1
				probes.roof=point
			elif cell.b>.85 and cell.g>2. and cell.r<1.15:
				point.y=1.2
				probes["birch" if x<160 else "pine"]=point
			if cell.b>.55 and cell.g>cell.r: leaves+=1
	assert(roof>400 and leaves>1000)
	var cover:Texture2D=load("res://art/cover.res")
	var masks=cover.get_image()
	var birch:=0
	var pine:=0
	for y in 320:
		for x in 320:
			var full:=masks.get_pixel(x,y).r
			var bare:=masks.get_pixel(x+2240,y+320).r
			var buds:=masks.get_pixel(x+2240,y+960).r
			assert(absf(full-field.get_pixel(x,y).b)<.003)
			if full<.55: continue
			if x<160:
				assert(bare==0. and buds>0. and buds<=full)
				birch+=1
			else:
				assert(bare==full and buds==full)
				pine+=1
	assert(birch>1000 and pine>1000)
	var count=camp.get_child_count()
	var mat:ShaderMaterial=camp.get_node("Landscape/Brook").material_override
	key(camp,KEY_1)
	assert(not camp.playing and not camp.rain.visible)
	camp.bar.action.pressed.emit()
	assert(camp.playing)
	camp._process(20.)
	assert(mat.get_shader_parameter("weather").y>0.)
	camp.bar.slider.value=43.
	assert(not camp.playing and camp.elapsed==43.)
	var first=mat.get_shader_parameter("weather")
	assert(first==Vector4(43.,1.,1.,1.) and camp.rain.visible)
	assert(camp.rain_at(probes.roof).shelter and camp.rain_at(probes.roof).through==0.)
	assert(camp.rain_at(probes.roof+Vector3.UP*8.).through==1.)
	var autumn:Dictionary=camp.rain_at(probes.birch)
	var evergreen:Dictionary=camp.rain_at(probes.pine)
	assert(autumn.canopy>.85 and autumn.drip>0. and autumn.through<1.)
	camp.set_year(3.)
	assert(camp.rain_at(probes.birch).through==1.)
	assert(absf(camp.rain_at(probes.pine).through-evergreen.through)<.003)
	camp.set_year(2.)
	assert(camp.rain_at(probes.birch)==autumn)
	var crown=camp.get_node("Landscape/Crown")
	var original=crown.mesh
	var litter=camp.get_node("Litter")
	assert(litter.mesh.surface_get_array_len(0)>2000)
	assert(camp.year==2. and not camp.cycling)
	camp.bar.year_slider.value=3.
	assert(camp.year==3. and camp.elapsed==43.)
	camp.bar.cycle.pressed.emit()
	camp._process(.38)
	assert(is_equal_approx(camp.year,3.05))
	key(camp,KEY_Y)
	assert(not camp.cycling)
	for season in [2.24,2.33,2.24,3.,3.75,4.,1.,2.]:
		camp.set_year(season)
		for brush in [crown.material_override,litter.material_override,camp.depth.pigment,camp.rain.material_override]:
			assert(is_equal_approx(brush.get_shader_parameter("year"),fposmod(season,4.)))
		assert(mat.get_shader_parameter("weather")==first and crown.mesh==original)
	for sun in [Vector3.LEFT,Vector3.RIGHT,Vector3.FORWARD,Vector3.BACK,Vector3.UP,camp.SUN]:
		camp.set_sun(sun)
		assert(camp.get_node("Sun").basis.z.is_equal_approx(sun.normalized()))
		assert(camp.depth.get_camera_3d().basis.z.is_equal_approx(sun.normalized()))
		assert(crown.material_override.get_shader_parameter("sun").is_equal_approx(sun.normalized()))
	print("PASS: seasons, crown mesh reuse, sunlight, interception cells, birch ",birch,", pine ",pine)
	key(camp,KEY_M)
	key(camp,KEY_SPACE)
	assert(camp.sound.audible and camp.sound.layers[0].stream!=null)
	key(camp,KEY_SPACE)
	assert(camp.sound.layers[0].stream_paused)
	key(camp,KEY_4)
	assert(not camp.rain.visible and mat.get_shader_parameter("weather")==Vector4(90.,0.,0.,0.))
	key(camp,KEY_2)
	assert(mat.get_shader_parameter("weather")==first)
	var right:=InputEventMouseButton.new()
	right.button_index=MOUSE_BUTTON_RIGHT
	right.pressed=true
	camp._unhandled_input(right)
	var drag:=InputEventMouseMotion.new()
	drag.button_mask=MOUSE_BUTTON_MASK_RIGHT
	drag.relative=Vector2(70.,-15.)
	camp._unhandled_input(drag)
	assert(not camp.get_node("Sun").basis.z.is_equal_approx(camp.SUN))
	assert(camp.yaw==0. and camp.year==2. and camp.elapsed==43.)
	key(camp,KEY_K)
	assert(camp.get_node("Sun").basis.z.is_equal_approx(camp.SUN.normalized()))
	key(camp,KEY_R)
	for frame in 1150: camp._process(.1)
	assert(not camp.rain.visible and camp.get_child_count()==count)
	assert(camp.bar.slider.value==90.)
	key(camp,KEY_H)
	assert(not camp.bar.visible)
	var wheel:=InputEventMouseButton.new()
	wheel.button_index=MOUSE_BUTTON_WHEEL_UP
	wheel.pressed=true
	camp._unhandled_input(wheel)
	assert(camp.zoom>1.)
	key(camp,KEY_HOME)
	assert(camp.zoom==1.)
	print("PASS: 115 s, pause, seek, rewind, sky, rain, audio, framing, ",roof," roof cells, ",leaves," canopy cells")
	for layer in camp.sound.layers:
		layer.stop()
	camp.queue_free()
	await process_frame
	await process_frame
	quit()
