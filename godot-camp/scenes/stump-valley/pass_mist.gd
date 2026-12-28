extends RefCounted

# Port of passMist() from src/scenes/stump-valley/horizon.js.
const PassMistShader = preload("res://shaders/pass_mist.gdshader")
const Stains = preload("res://art/valley_mountain.res")
const CORNERS := [[-1.0,-1.0],[1.0,-1.0],[1.0,1.0],[-1.0,1.0]]
const BANKS := [
	[-0.4453,246,22.77,28.72,3.19,0.32,35],
	[-0.412,279,24.53,30.35,6.07,0.42,48],
	[-0.3476,294,22.94,18.49,4.69,0.52,28],
	[-0.3241,301,25.6,32.5,21.8,0.94,100],
	[-0.2973,313,27.78,27.67,17.67,0.87,47],
	[-0.2717,312,20.9,34.4,8.14,0.46,57],
	[-0.344,254,19.2,41,8.4,0.45,70],
	[-0.228,281,19.83,38,6.5,0.56,68],
	[-0.2401,332,25.4,18.89,8.28,0.53,39],
	[-0.2247,311,23.2,32.15,12.39,0.7,62],
	[-0.1684,385,24.05,28.43,8.84,0.52,49],
	[-0.1397,310,15.33,18.87,8.97,0.44,46],
	[-0.1036,342,16.8,26.31,8.99,0.52,55],
	[-0.0426,292,9.62,45.46,5.83,0.45,45],
	[-0.4236,160,8.66,16.45,2.55,0.37,40],
	[-0.1915,164,6.75,23.24,2.46,0.43,42],
	[-0.0683,170,10.1,14.59,2.54,0.39,37],
	[0.3667,470,19.35,42.68,9.85,0.42,35],
	[0.4186,402,30.8,64.17,17.34,0.64,73],
	[0.4793,555,49.32,71.49,18.57,0.65,68],
	[0.566,623,53.55,110.05,19.27,0.43,59],
	[0.6278,728,74.14,98.08,25.43,0.62,63],
	[0.3942,324,8.41,26.84,7.11,0.49,34],
	[0.4516,271,10.41,16.23,7.03,0.37,30],
	[0.5268,489,22.32,76.13,9.27,0.53,45],
	[0.621,412,22.73,42.35,8.63,0.62,51],
	[0.5037,232,4.9,34.04,4.17,0.36,35],
	[0.5913,178,8.49,25.94,3.02,0.42,42],
	[0.461,1418,231,257,84,0.55,102],
	[0.411,1389,214,160,71,0.38,56],
	[0.333,1369,169,172,58,0.33,42],
	[0.546,1421,259,213,92,0.44,58],
	[-1.45,301,36,82,19,0.58,63],
	[-1.32,343,42,54,23,0.7,44],
	[1.63,289,32,65,24,0.6,58],
	[1.86,345,27,89,15,0.5,42],
	[2.87,329,37,98,16,0.65,61],
	[3.18,294,31,64,22,0.49,54],
	[3.39,335,28,97,13,0.58,39],
	[-0.504,380,38,36,6.2,0.48,40],
	[-0.458,388,38.8,31,12.9,0.61,68],
	[-0.422,382,36.7,42,7.3,0.52,42],
]

static func _next(state: Array[int]) -> float:
	state[0] = (state[0] * 1664525 + 1013904223) & 0xFFFFFFFF
	return float(state[0]) / 4294967296.0

static func build() -> MeshInstance3D:
	var vertices: PackedVector3Array = PackedVector3Array()
	var uvs: PackedVector2Array = PackedVector2Array()
	var uv2s: PackedVector2Array = PackedVector2Array()
	var custom0: PackedFloat32Array = PackedFloat32Array()
	var custom1: PackedFloat32Array = PackedFloat32Array()
	var indices: PackedInt32Array = PackedInt32Array()
	var state: Array[int] = [7419]
	for bank in BANKS:
		var angle: float = float(bank[0])
		var distance: float = float(bank[1])
		var elevation: float = float(bank[2])
		var width: float = float(bank[3])
		var height: float = float(bank[4])
		var body: float = float(bank[5])
		var count: int = int(bank[6])
		var phase: float = 6.28 * _next(state)
		var turn: float = (_next(state) - 0.46) * 0.33
		for _i in count:
			var radius: float = sqrt(_next(state))
			var a: float = 6.28 * _next(state)
			var u: float = radius * cos(a)
			var v: float = radius * sin(a)
			var weight: float = 0.35 + 0.65 * (1.0 - radius * radius)
			var depth: float = distance + (_next(state) - 0.5) * width * 0.49
			var center: float = angle + u * width * 0.545 / distance
			var lift: float = 0.47 * v + 0.088 * sin(7.0 * u + phase) + turn * u
			var dab_size: float = 0.24 + 0.29 * pow(_next(state), 1.41)
			var span: float = width * dab_size * 1.13
			var thick: float = height * (dab_size * 0.72 + 0.23 * _next(state)) + 0.042 * span
			var tilt: float = 0.52 * turn + (_next(state) - 0.5) * 0.34
			var seed_value: float = _next(state) * 13.0
			var k: int = vertices.size()
			var px: float = depth * sin(center)
			var py: float = elevation + height * lift
			var pz: float = -depth * cos(center)
			for corner in CORNERS:
				vertices.append(Vector3(px, py, pz))
				uvs.append(Vector2(float(corner[0]), float(corner[1])))
				uv2s.append(Vector2(span, thick))
				custom0.append(tilt)
				custom0.append(seed_value)
				custom0.append(phase)
				custom0.append(body * weight)
				custom1.append(u * 0.72)
				custom1.append(v)
				custom1.append(0.36)
				custom1.append(0.0)
			indices.append(k)
			indices.append(k + 1)
			indices.append(k + 2)
			indices.append(k + 2)
			indices.append(k + 3)
			indices.append(k)
	var arrays: Array = []
	arrays.resize(Mesh.ARRAY_MAX)
	arrays[Mesh.ARRAY_VERTEX] = vertices
	arrays[Mesh.ARRAY_TEX_UV] = uvs
	arrays[Mesh.ARRAY_TEX_UV2] = uv2s
	arrays[Mesh.ARRAY_CUSTOM0] = custom0
	arrays[Mesh.ARRAY_CUSTOM1] = custom1
	arrays[Mesh.ARRAY_INDEX] = indices
	var flags: int = (Mesh.ARRAY_CUSTOM_RGBA_FLOAT << Mesh.ARRAY_FORMAT_CUSTOM0_SHIFT) | (Mesh.ARRAY_CUSTOM_RGBA_FLOAT << Mesh.ARRAY_FORMAT_CUSTOM1_SHIFT)
	var mesh: ArrayMesh = ArrayMesh.new()
	mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays, [], {}, flags)
	var material: ShaderMaterial = ShaderMaterial.new()
	material.shader = PassMistShader
	material.set_shader_parameter("stain", Stains)
	var mist: MeshInstance3D = MeshInstance3D.new()
	mist.name = "PassMist"
	mist.mesh = mesh
	mist.material_override = material
	mist.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	return mist
