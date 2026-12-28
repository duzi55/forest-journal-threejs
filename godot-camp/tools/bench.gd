extends SceneTree
## Measure real rendered frames, without PNG capture or readback in the loop.
## godot --resolution 1920x1080 --script tools/bench.gd -- camp 120
const Catalog = preload("res://art/catalog.json")

func _init():
	call_deferred("profile")

func profile():
	var args:=OS.get_cmdline_user_args()
	var id: String = args[0] if args.size()>0 else "camp"
	var n:=int(args[1]) if args.size()>1 else 120
	if DisplayServer.get_name()=="headless" or n<2 or not Catalog.data.scenes.get(id,{}).get("path"):
		printerr("Use a graphics device and a native scene ID with at least two frames.")
		quit(2)
		return
	var start:=Time.get_ticks_usec()
	var world=load(Catalog.data.scenes[id].path).instantiate()
	root.add_child(world)
	world.set_process(false)
	world.bar.visible=false
	world.frame()
	await RenderingServer.frame_post_draw
	var report:Dictionary={
		"scene":id,"frames_per_case":n,"viewport":str(root.size),
		"device":RenderingServer.get_video_adapter_name(),
		"driver":RenderingServer.get_current_rendering_driver_name(),
		"godot":Engine.get_version_info().string,
		"scene_first_draw_ms":(Time.get_ticks_usec()-start)/1000.,
		"cases":{}
	}
	var cases: Array[String] = ["orbit","shower","season"]
	if world.has_method("set_progress"):
		cases.append("walk")
	for test in cases:
		world.set_year(2.)
		world.seek(0. if test=="orbit" else 43.)
		world.yaw=0.
		if test=="walk":
			world.set_progress(0.)
		world.frame()
		await RenderingServer.frame_post_draw
		await RenderingServer.frame_post_draw
		var intervals:Array[float]=[]
		var peak:=0
		var previous:=Time.get_ticks_usec()
		for i in n:
			var u:=float(i+1)/n
			if test=="orbit":
				world.yaw=TAU*u
				world.frame()
			elif test=="shower":
				world.seek(38.+10.*u)
			elif test=="walk":
				world.set_progress(1.-absf(2.*u-1.))
			else:
				world.set_year(2.+u)
			await RenderingServer.frame_post_draw
			var now:=Time.get_ticks_usec()
			intervals.append((now-previous)/1000.)
			previous=now
			peak=maxi(peak,int(Performance.get_monitor(Performance.RENDER_TOTAL_DRAW_CALLS_IN_FRAME)))
		intervals.sort()
		report.cases[test]={"p50_ms":intervals[ceili(.5*n)-1],"p95_ms":intervals[ceili(.95*n)-1],
			"max_ms":intervals.back(),"peak_calls":peak,"static_bytes":OS.get_static_memory_usage()}
	var path:="user://bench-"+id+".json"
	var file:=FileAccess.open(path,FileAccess.WRITE)
	if file==null:
		quit(1)
		return
	file.store_string(JSON.stringify(report,"  "))
	file.close()
	print(ProjectSettings.globalize_path(path)," ",report)
	quit()
