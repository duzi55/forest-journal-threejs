extends SubViewport
## Reuses the original leaf mesh. Invalidate the sun pass only for
## changes to the canopy or light direction, never for camera movements.
const PALETTES = preload("res://art/rows.gd").PALETTES
var pigment := ShaderMaterial.new()
var crown: ShaderMaterial

func attach(source: MeshInstance3D):
	# The same batch in a sun-facing orthographic pass, independent of viewer zoom.
	size=Vector2i(1024,1024)
	own_world_3d=true
	transparent_bg=true
	render_target_update_mode=SubViewport.UPDATE_ONCE
	var camera:=Camera3D.new()
	camera.projection=Camera3D.PROJECTION_ORTHOGONAL
	camera.size=16.
	add_child(camera)
	var canopy:=MeshInstance3D.new()
	canopy.mesh=source.mesh
	pigment.shader=preload("res://shaders/shade_depth.gdshader")
	canopy.material_override=pigment
	add_child(canopy)
	crown=source.material_override
	crown.set_shader_parameter("crown_map",get_texture())
	crown.set_shader_parameter("year_rows",Vector4(PALETTES[0],PALETTES[1],PALETTES[2],PALETTES[3]))

func update_year(value: float):
	pigment.set_shader_parameter("year", value)
	render_target_update_mode = UPDATE_ONCE

func orient(axis: Vector3, up: Vector3):
	var camera:=get_camera_3d()
	camera.position=axis*22.
	camera.look_at(Vector3.ZERO,up)
	crown.set_shader_parameter("up_axis",camera.basis.y)
	crown.set_shader_parameter("right_axis",camera.basis.x)
	render_target_update_mode=UPDATE_ONCE
