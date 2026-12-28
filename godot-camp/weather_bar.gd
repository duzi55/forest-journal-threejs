extends CanvasLayer

signal change_time(time:float)
signal play
signal sound
var slider := HSlider.new()
var status := Label.new()
var action := Button.new()
var volume := Button.new()

func panel_style(col:Color, pad:int, radius:int) -> StyleBoxFlat:
	var style:=StyleBoxFlat.new()
	style.bg_color=col
	style.set_corner_radius_all(radius)
	style.content_margin_left=pad
	style.content_margin_right=pad
	style.content_margin_top=5
	style.content_margin_bottom=5
	return style

func button(row:HBoxContainer, item:Button, label:String, call:Callable):
	item.text=label
	item.focus_mode=Control.FOCUS_NONE
	item.add_theme_stylebox_override("normal",panel_style(Color("456564"),14,15))
	item.add_theme_stylebox_override("hover",panel_style(Color("618179"),14,15))
	item.add_theme_stylebox_override("pressed",panel_style(Color("314a50"),14,15))
	item.add_theme_color_override("font_color",Color("fff5dc"))
	item.pressed.connect(call)
	row.add_child(item)

func _ready():
	var panel:=PanelContainer.new()
	add_child(panel)
	panel.set_anchors_and_offsets_preset(Control.PRESET_CENTER_BOTTOM)
	panel.grow_horizontal=Control.GROW_DIRECTION_BOTH
	panel.grow_vertical=Control.GROW_DIRECTION_BEGIN
	panel.offset_bottom=-14
	var box:=panel_style(Color("fffbefed"),9,22)
	box.shadow_size=5
	box.shadow_color=Color("21383520")
	panel.add_theme_stylebox_override("panel",box)
	var row:=HBoxContainer.new()
	panel.add_child(row)
	row.add_theme_constant_override("separation",14)
	button(row,action,"暂停",func(): play.emit())
	status.add_theme_color_override("font_color",Color("314c4d"))
	status.custom_minimum_size.x=122
	status.vertical_alignment=VERTICAL_ALIGNMENT_CENTER
	row.add_child(status)
	slider.max_value=90.
	slider.step=.1
	slider.custom_minimum_size=Vector2(240,28)
	slider.scrollable=false
	slider.focus_mode=Control.FOCUS_NONE
	slider.value_changed.connect(func(value): change_time.emit(value))
	for key in ["slider","grabber_area","grabber_area_highlight"]:
		var bar:=panel_style(Color("cedbcb") if key=="slider" else Color("608588"),0,3)
		bar.content_margin_top=2
		bar.content_margin_bottom=2
		slider.add_theme_stylebox_override(key,bar)
	row.add_child(slider)
	button(row,Button.new(),"重播",func(): change_time.emit(0.); play.emit())
	button(row,volume,"开启雨声",func(): sound.emit())
	build_calendar()

func refresh(time:float, running:bool, audible:bool):
	slider.set_value_no_signal(minf(90.,time))
	var label:="雨后放晴"
	if time<4.: label="晴间多云"
	elif time<25.: label="雨云渐近"
	elif time<37.: label="初雨"
	elif time<55.: label="阵雨"
	elif time<67.: label="雨势渐弱"
	elif time<81.: label="云开见日"
	status.text="%s   %02d s" % [label,mini(90,int(time))]
	action.text="暂停" if running else "播放"
	volume.text="关闭雨声" if audible else "开启雨声"

signal move_year(value:float)
signal cycle_year
var cycle:=Button.new()
var season:=Label.new()
var year_slider:=HSlider.new()

func build_calendar():
	var panel:=PanelContainer.new()
	add_child(panel)
	panel.set_anchors_and_offsets_preset(Control.PRESET_TOP_RIGHT)
	panel.grow_horizontal=Control.GROW_DIRECTION_BEGIN
	panel.offset_right=-16
	panel.offset_top=14
	panel.add_theme_stylebox_override("panel",panel_style(Color("fff9ebea"),10,18))
	var row:=HBoxContainer.new()
	panel.add_child(row)
	row.add_theme_constant_override("separation",10)
	season.add_theme_color_override("font_color",Color("715034"))
	season.custom_minimum_size.x=50
	season.vertical_alignment=VERTICAL_ALIGNMENT_CENTER
	row.add_child(season)
	year_slider.min_value=0.
	year_slider.max_value=4.
	year_slider.tick_count=5
	year_slider.step=.005
	year_slider.custom_minimum_size.x=132
	year_slider.focus_mode=Control.FOCUS_NONE
	year_slider.scrollable=false
	for key in ["slider","grabber_area","grabber_area_highlight"]:
		year_slider.add_theme_stylebox_override(key,slider.get_theme_stylebox(key))
	year_slider.value_changed.connect(func(value): move_year.emit(value))
	row.add_child(year_slider)
	button(row,cycle,"四季",func(): cycle_year.emit())
	button(row,Button.new(),"回到秋天",func(): move_year.emit(2.))

func show_year(value:float, running:bool):
	year_slider.set_value_no_signal(value)
	season.text=["春","夏","秋","冬","春"][int(value)]
	if value>2.08 and value<2.88: season.text="落叶"
	if value>3.08 and value<3.94: season.text="萌芽"
	cycle.text="暂停换季" if running else "播放四季"
