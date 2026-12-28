extends SceneTree


func _init() -> void:
	call_deferred("run")


func _show_only(entries: Array, roles: Array) -> void:
	for entry in entries:
		var role: int = int(entry["role"])
		var node: MeshInstance3D = entry["node"] as MeshInstance3D
		node.visible = bool(entry["visible"]) and role in roles


func _save_shot(path: String) -> bool:
	await RenderingServer.frame_post_draw
	await RenderingServer.frame_post_draw
	var image: Image = root.get_texture().get_image()
	var err: Error = image.save_png(path)
	if err != OK:
		push_error("Failed to save %s: %s" % [path, error_string(err)])
		return false
	return true


func run() -> void:
	var packed: PackedScene = load("res://scenes/stump-valley/blender_preview.tscn") as PackedScene
	assert(packed != null, "Missing blender preview scene")
	var world = packed.instantiate()
	assert(world != null, "Could not instantiate blender preview scene")
	root.add_child(world)
	current_scene = world
	world.set_process(false)
	world.bar.visible = false
	world.set_progress(0.0)
	world.frame()
	world.seek(0.0)
	world.set_process(false)

	var entries: Array = []
	for tile in world.tiles:
		var node: MeshInstance3D = tile.node as MeshInstance3D
		if node == null:
			continue
		entries.append({"role": int(tile.role), "node": node, "visible": node.visible})

	_show_only(entries, [0, 1, 7])
	var saved: bool = await _save_shot("user://meadow-bare.png")
	if not saved:
		quit(1)
		return

	_show_only(entries, [0, 1, 6, 7])
	saved = await _save_shot("user://meadow-turf.png")
	if not saved:
		quit(1)
		return

	for entry in entries:
		var node: MeshInstance3D = entry["node"] as MeshInstance3D
		node.visible = bool(entry["visible"])
	world.set_progress(0.485)
	saved = await _save_shot("user://meadow-ford.png")
	if not saved:
		quit(1)
		return

	world.set_progress(1.0)
	await RenderingServer.frame_post_draw
	await RenderingServer.frame_post_draw
	world.set_progress(0.485)
	await RenderingServer.frame_post_draw
	await RenderingServer.frame_post_draw
	world.set_progress(0.0)
	await RenderingServer.frame_post_draw
	await RenderingServer.frame_post_draw
	saved = await _save_shot("user://meadow-return.png")
	if not saved:
		quit(1)
		return

	quit()
