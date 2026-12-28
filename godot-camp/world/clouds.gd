extends RefCounted

var clouds: Array[MeshInstance3D] = []
var cloud_origin:Vector3

func attach(parent:Node3D, first:MeshInstance3D, origin:Vector3, paints:Array[ShaderMaterial]):
	cloud_origin=origin
	clouds.append(first)
	for i in 3:
		var bank:MeshInstance3D=first.duplicate()
		parent.add_child(bank,true)
		clouds.append(bank)
	setup_streamers(paints)

func setup_streamers(paints:Array[ShaderMaterial]):
	# Keep the same topology for every frame. Vertex IDs drive the folds.
	var vertices:=PackedVector3Array()
	vertices.resize(174)
	var indices:=PackedInt32Array()
	for j in 3:
		for i in range(1,25):
			var k:=2*(25*j+i)
			indices.append_array([k-2,k-1,k,k,k-1,k+1])
	for i in range(150,174): indices.append(i)
	var arrays:=[]
	arrays.resize(Mesh.ARRAY_MAX)
	arrays[Mesh.ARRAY_VERTEX]=vertices
	arrays[Mesh.ARRAY_INDEX]=indices
	var mesh:=ArrayMesh.new()
	mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,arrays)
	var strokes:=MeshInstance3D.new()
	strokes.name="Streamers"
	strokes.mesh=mesh
	strokes.custom_aabb=AABB(Vector3(-2,-1.4,-.6),Vector3(4.5,2.,1.5))
	strokes.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	var mat:=ShaderMaterial.new()
	mat.shader=preload("res://shaders/streamers.gdshader")
	strokes.material_override=mat
	clouds[0].add_child(strokes)
	paints.append(mat)

func update(t: float, cover: float):
	for i in clouds.size():
		var cloud:=clouds[i]
		cloud.visible=i==0 or cover>.002
		# Different heights, widths and lean merge the banks into one front.
		var drift:=.41*sin(.067*t)
		var shift:=1.-cover
		match i:
			0:
				cloud.scale=Vector3(.89+.49*cover,.89+.48*cover,.89)
				cloud.position=Vector3(.096+drift,5.76-.19*cover,-.78)
			1:
				cloud.scale=Vector3(1.03,1.28,.75)*maxf(.001,cover)
				cloud.rotation.y=PI
				cloud.position=Vector3(.27+drift+shift*1.2,5.81,-1.37)
			2:
				cloud.scale=Vector3(1.08,.60,.7)*maxf(.001,cover)
				cloud.position=Vector3(-1.1+drift-2.*shift,5.16,-1.72)
			3:
				cloud.scale=Vector3(.91,.73,.6)*maxf(.001,cover)
				cloud.rotation.y=.65
				cloud.position=Vector3(1.72+drift+shift,5.06,-1.91)
		cloud.position+=cloud_origin-Vector3(.096,5.76,-.78)
