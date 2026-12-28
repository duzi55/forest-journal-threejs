extends SceneTree

const BLENDER_MESH_PATH = "res://art/valley_blender.res"


func _init() -> void:
	call_deferred("check")


func _find_blender_meshes(landscape: Node) -> Array[MeshInstance3D]:
	var matches: Array[MeshInstance3D] = []
	for child in landscape.get_children():
		if child is MeshInstance3D:
			var instance: MeshInstance3D = child as MeshInstance3D
			var mesh: Mesh = instance.mesh
			if mesh != null and mesh.resource_path == BLENDER_MESH_PATH:
				matches.append(instance)
	return matches


func check() -> void:
	var packed: PackedScene = load("res://scenes/stump-valley/blender_preview.tscn") as PackedScene
	assert(packed != null, "Missing blender preview scene")
	var world = packed.instantiate()
	assert(world != null, "Could not instantiate blender preview scene")
	root.add_child(world)
	current_scene = world
	world.set_process(false)

	assert(world.blender_stump, "Expected blender_stump to be enabled")
	var eye: Node3D = world.eye as Node3D
	assert(eye != null, "Missing world eye")
	assert(eye.position.is_equal_approx(Vector3(0.0, 10.0, 0.0)), "Expected initial eye at (0, 10, 0), got %s" % eye.position)

	var landscape: Node = world.get_node("Landscape") as Node
	assert(landscape != null, "Missing Landscape node")
	var matches: Array[MeshInstance3D] = _find_blender_meshes(landscape)
	assert(matches.size() == 1, "Expected one blender mesh in Landscape, found %d" % matches.size())
	var stump: MeshInstance3D = matches[0]
	var mesh: ArrayMesh = stump.mesh as ArrayMesh
	assert(mesh != null, "Blender mesh is not an ArrayMesh")
	assert(mesh.get_surface_count() == 2, "Expected 2 surfaces in valley_blender.res, got %d" % mesh.get_surface_count())

	var field_material: Material = world.field_material as Material
	var hero_material: Material = world.hero_material as Material
	assert(field_material != null, "Missing field_material")
	assert(hero_material != null, "Missing hero_material")
	var surface0: Material = stump.get_surface_override_material(0)
	var surface1: Material = stump.get_surface_override_material(1)
	assert(surface0 != null and surface0 == field_material, "Surface 0 is not using field_material")
	assert(surface1 != null and surface1 == hero_material, "Surface 1 is not using hero_material")
	assert(surface0 != surface1, "Surface materials must be distinct")

	var arrays: Array = mesh.surface_get_arrays(1)
	assert(arrays.size() > Mesh.ARRAY_TEX_UV, "Missing surface 1 arrays")
	var vertices: PackedVector3Array = arrays[Mesh.ARRAY_VERTEX]
	var normals: PackedVector3Array = arrays[Mesh.ARRAY_NORMAL]
	var colors: PackedColorArray = arrays[Mesh.ARRAY_COLOR]
	var uvs: PackedVector2Array = arrays[Mesh.ARRAY_TEX_UV]
	assert(mesh.surface_get_array_len(1) > 10000, "Expected surface 1 vertex count > 10000, got %d" % mesh.surface_get_array_len(1))
	assert(vertices.size() > 10000, "Expected surface 1 vertices > 10000, got %d" % vertices.size())
	assert(normals.size() == vertices.size(), "Surface 1 normals missing or mismatched")
	assert(colors.size() == vertices.size(), "Surface 1 colors missing or mismatched")
	assert(uvs.size() == vertices.size(), "Surface 1 UVs missing or mismatched")

	var bounds: AABB = AABB(vertices[0], Vector3.ZERO)
	for i in range(1, vertices.size()):
		bounds = bounds.expand(vertices[i])
	var top_y: float = bounds.position.y + bounds.size.y
	var size_x: float = bounds.size.x
	assert(top_y >= 25.0 and top_y <= 32.0, "Surface 1 top Y %.3f outside [25, 32]" % top_y)
	assert(size_x >= 54.0 and size_x <= 72.0, "Surface 1 X size %.3f outside [54, 72]" % size_x)

	world.seek(43.0)
	world.set_progress(1.0)
	assert(absf(eye.position.z + 63.0) <= 1.0, "Expected eye z near -63 after progress 1, got %.3f" % eye.position.z)
	world.set_progress(0.0)
	assert(is_zero_approx(float(world.progress)), "Expected progress 0, got %s" % str(world.progress))

	var stable_matches: Array[MeshInstance3D] = _find_blender_meshes(landscape)
	assert(stable_matches.size() == 1, "Expected one blender mesh after returning, found %d" % stable_matches.size())
	var stable_stump: MeshInstance3D = stable_matches[0]
	assert(stable_stump.mesh == mesh, "Blender mesh changed after seek/progress")
	assert(stable_stump.mesh.resource_path == BLENDER_MESH_PATH, "Blender mesh resource path changed")

	print("PASS: Blender stump")
	quit()
