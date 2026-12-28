extends RefCounted
## CPU side of paint.gdshaderinc. Queries are in world metres. The two
## textures stay on the GPU until the first gameplay query in this scene.
const Shower = preload("res://world/shower.gd")
var exposure: Image
var coverage: Image

func _init(ground:Texture2D, foliage:Texture2D):
	exposure=ground.get_image()
	if not foliage: return
	coverage=foliage.get_image()
	assert(coverage.get_size()==exposure.get_size()*Vector2i(8,4))

func _tile(pixel:Vector2i, i:int) -> float:
	var offset:=Vector2i(i%8, i>>3)*exposure.get_size()
	return coverage.get_pixelv(pixel+offset).r

func _foliage(pixel:Vector2i, summer:float, year:float) -> float:
	if year<=1.: return lerpf(_tile(pixel,31),summer,smoothstep(0.,1.,year))
	if year<=2.: return summer
	var frame:=15.*minf(1.,(year-2.)/.58) if year<3. else 16.+15.*(year-3.)
	return lerpf(_tile(pixel,floori(frame)),_tile(pixel,ceili(frame)),fmod(frame,1.))

func at(point:Vector3, seconds:float, year:float) -> Dictionary:
	var uv:=Vector2(point.x,point.z)/14.+Vector2(.5,.5)
	var covered:=0.
	var shelter:=false
	if Rect2(0,0,1,1).has_point(uv):
		var pixel:=Vector2i(uv*Vector2(exposure.get_size()))
		var cell:=exposure.get_pixelv(pixel)
		shelter=cell.a>0. and point.y<cell.a
		if coverage and point.y<cell.g:
			covered=_foliage(pixel,cell.b,fposmod(year,4.))
	var delay:=clampf(point.x*.86+point.z*.61,-6.,6.)
	var water:=Shower.rain_at(seconds,delay,covered)
	return {"rain":water.x, "drip":0. if shelter else water.y,
		"through":0. if shelter else water.z, "canopy":covered, "shelter":shelter}
