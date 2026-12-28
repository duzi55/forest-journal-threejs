shader_type spatial;
render_mode cull_disabled, ambient_light_disabled, specular_disabled, alpha_to_coverage;

uniform vec3 sun = vec3(-0.68604, 0.71945, 0.10838);
uniform float moment = 0.0;
uniform sampler2D swatches : filter_linear, repeat_disable;
uniform sampler2D brush : filter_linear_mipmap, repeat_disable;
uniform sampler2D volume : filter_linear, repeat_disable;
uniform vec3 origin = vec3(0.0);
uniform vec3 invSize = vec3(1.0);
uniform vec3 volumeSize = vec3(1.0);
uniform float valley_scale = 1.0;
uniform vec3 valley_translation = vec3(0.0);

varying vec3 ink;
varying float opac;
varying vec2 buv;
varying float vshade;

// Sample the RG field from a vertically tiled RG8 atlas with one transparent
// border pixel around every slice. The border duplicates each slice edge so
// hardware bilinear x/y filtering followed by a z lerp matches the original
// linear sampler3D at every coordinate, including its clamps.
vec2 sample_field(vec3 uvw){
	vec3 c=clamp(uvw,vec3(0.0),vec3(1.0));
	float z=c.z*volumeSize.z-0.5;
	float zf=floor(z);
	float fz=z-zf;
	float k0=clamp(zf,0.0,volumeSize.z-1.0);
	float k1=clamp(zf+1.0,0.0,volumeSize.z-1.0);
	float w=volumeSize.x+2.0;
	float hb=volumeSize.y+2.0;
	float height=hb*volumeSize.z;
	float u=(c.x*volumeSize.x+1.0)/w;
	float y=c.y*volumeSize.y+1.0;
	vec2 uv0=vec2(u,(k0*hb+y)/height);
	vec2 uv1=vec2(u,(k1*hb+y)/height);
	vec2 a=textureLod(volume,uv0,0.0).rg;
	vec2 b=textureLod(volume,uv1,0.0).rg;
	return mix(a,b,fz);
}

float growth(float event,float cover){
	return (0.52+0.48*cover)*(1.0+0.22*event);
}

float water(float dry,float event,float cover){
	return smoothstep(-0.066,0.096,cover-dry+0.37*event*smoothstep(0.0,0.48,cover));
}

// Preview time 0 uses the original cloudPaint uniform defaults: zones are zero
// (event and slope zero) and shear is zero. Density and the drying point still
// come from the real 3D field on every ray step.
float moisture(vec3 p,float cover){
	p.y/=growth(0.0,cover);
	vec2 mass=sample_field((p-origin)*invSize);
	return mass.r*water(mass.g,0.0,cover);
}

float optical_depth(vec3 p,vec3 ray,float size,float cover,float thickness){
	float fog=0.0;
	float span=0.077;
	float t=0.036;
	for(int i=0;i<10;i++){
		fog+=span*moisture(p+ray*(size*t),cover);
		t+=span*1.16;
		span*=1.32;
	}
	return fog*thickness*(0.37+0.63*cover);
}

vec3 dye_lod(float row,float t){
	float h=float(textureSize(swatches,0).y);
	return textureLod(swatches,vec2(clamp(t,0.0,1.0),(row+0.5)/h),0.0).rgb;
}

// Original wash() at the day preview (sky = day, no dusk lift).
vec3 wash_day(vec3 value,float sun_amt,float leaf){
	float l=dot(value,vec3(0.287,0.59,0.123));
	float soft=0.09+0.03*leaf;
	vec3 c=mix(value,vec3(l),soft);
	c=c*0.963+vec3(0.034,0.036,0.028);
	vec3 cool=c*vec3(0.77,0.86,0.92)+vec3(0.015,0.026,0.051);
	vec3 warm=c*vec3(1.061,1.044,0.982)+vec3(0.025,0.023,0.014);
	return mix(value,mix(cool,warm,sun_amt),0.24);
}

vec3 to_linear(vec3 c){
	vec3 hi=pow(c*0.9478672986+vec3(0.0521327014),vec3(2.4));
	vec3 lo=c*0.0773993808;
	vec3 cut=step(c,vec3(0.04045));
	return mix(hi,lo,cut);
}

float brush_coverage(float a,float edge){
	float w=max(fwidth(a),0.0001);
	return smoothstep(edge-w*0.5,edge+w*0.5,a);
}

void vertex(){
	vec3 brush_normal=normalize(NORMAL);
	vec3 anchor=(VERTEX-valley_translation)/valley_scale;
	vec4 c0=CUSTOM0;
	vec4 c1=CUSTOM1;
	vec4 c2=CUSTOM2;
	vec4 c3=CUSTOM3;
	float pigment_x=c0.x;
	float dry=c0.y;
	float scatter_edge=c0.z;
	float row=c0.w;
	vec2 shape_uv=c1.xy/valley_scale;
	float angle=c1.z;
	float shade_strength=c1.w;
	float cover=c2.z;
	float stroke_size=c3.x;
	float thickness=c3.y;
	vec3 beam=normalize(sun);

	float growth_v=growth(0.0,cover);
	float wet=water(dry,0.0,cover);
	float fringe=smoothstep(0.0,0.14,scatter_edge);
	float opacity_v=smoothstep(0.0,0.095,wet)*smoothstep(0.02,0.15,cover);
	float contraction=smoothstep(0.0,0.105,wet)*(0.87+0.13*wet);
	opac=opacity_v;
	if(wet<0.003)opac=0.0;

	vec3 place=anchor+brush_normal*(scatter_edge*0.55*0.0);
	place.y*=growth_v;

	mat3 view3=mat3(MODELVIEW_MATRIX);
	vec3 plane=normalize(view3*brush_normal);
	float inner=smoothstep(0.086,0.64,abs(plane.z));
	float rolled_angle=angle*(0.67+0.33*inner)-0.53*plane.x*plane.y-0.25*plane.x;
	// Orthographic SUNBREAK sight and bisector are both (0,0,1), so the
	// billboard reflection leaves the rolled stroke axis unchanged.
	vec3 eye=normalize(inverse(view3)*vec3(0.0,0.0,1.0));
	vec3 stroke_dir=inverse(view3)*vec3(cos(rolled_angle),sin(rolled_angle),0.0);
	vec2 corner=c2.xy;
	vec3 center=(anchor-origin-0.31*plane.z*eye)*invSize;
	vec3 extent=stroke_dir*(0.49*shape_uv.x)*invSize;
	vec3 tip=center+extent*(2.0*corner.x-1.0);
	vec2 mass=sample_field(tip);
	float support=smoothstep(0.025,0.58,mass.r)*smoothstep(0.23,0.97,water(mass.g,0.0,cover));
	float full=inner*smoothstep(0.22,0.89,wet);
	float tip_roll=1.0-smoothstep(0.18,0.9,wet);
	vec2 span=shape_uv;
	span.x=mix(0.268+0.084*tip_roll,span.x,full*support);
	span.y=mix(0.243+0.048*tip_roll,span.y,full);
	vec2 pos=corner-vec2(0.5);
	float ca=cos(rolled_angle);
	float sa=sin(rolled_angle);
	vec2 daub=mat2(vec2(ca,sa),vec2(-sa,ca))*(pos*span);
	daub-=0.32*plane.xy*dot(plane.xy,daub);
	vec3 delta=vec3(daub*valley_scale*mix(1.0,0.62,fringe)*contraction,0.0);
	vec4 p=MODELVIEW_MATRIX*vec4(valley_scale*place+valley_translation,1.0);
	p.xyz+=delta;
	VERTEX=(inverse(MODELVIEW_MATRIX)*p).xyz;
	buv=UV;
	vshade=shade_strength;

	vec3 white=wash_day(vec3(0.996,0.985,0.951),0.94,0.0);
	vec3 ink_v=white;
	if(shade_strength>0.0){
		vec3 warped=brush_normal;
		warped.y/=growth_v;
		vec3 n=normalize((MODEL_MATRIX*vec4(warped,0.0)).xyz);
		vec3 ray=normalize(inverse(mat3(MODEL_MATRIX))*beam);
		float fog=optical_depth(place,ray,stroke_size,cover,thickness);
		float facing=dot(n,beam);
		float direct=smoothstep(-0.56,0.90,facing)*exp(-1.43*fog);
		float scatter=exp(-0.88*fog);
		float exposure=0.097+0.195*scatter+0.557*direct+0.082*facing;
		float band=clamp(exposure+pigment_x,0.015,1.0)*9.0;
		float lightness=(floor(band)+smoothstep(0.14,0.86,fract(band)))/9.0;
		vec3 bank=((anchor-origin)*invSize-vec3(0.5))*invSize;
		vec3 ridge=normalize((MODEL_MATRIX*vec4(bank,0.0)).xyz);
		float rounded=0.46+0.59*dot(ridge,beam);
		float milk=0.095+0.15*scatter+0.44*direct+0.08*facing+0.21*exposure;
		float field_light=mix(milk,mix(0.318,rounded,scatter),0.166);
		float reflected=0.112+0.278*scatter+0.018*(1.0+facing)+0.157*max(0.0,-n.y);
		lightness=max(reflected,field_light-0.076+0.113*scatter);
		float volume_depth=sample_field((anchor-origin-0.31*brush_normal)*invSize).r;
		float liquid=smoothstep(0.54,0.96,volume_depth)*(1.0-smoothstep(0.56,0.85,(anchor.y-origin.y)*invSize.y));
		float silver=exp(-0.65*fog);
		lightness+=0.088*silver;
		lightness=clamp(lightness*(1.0-0.38*liquid)+0.051*liquid+0.34*pigment_x,0.106,0.999);
		lightness=mix(0.33+0.18*scatter,lightness,0.83+0.14*silver);
		ink_v=dye_lod(row,lightness);
		float diffuse_light=(1.0-liquid)*(0.088+0.115*silver)*smoothstep(-0.09,0.81,beam.y);
		ink_v=mix(ink_v,vec3(1.0,0.961,0.901),diffuse_light);
		ink_v=mix(white,wash_day(ink_v,lightness,0.0),shade_strength);
	}
	ink=ink_v;
}

void fragment(){
	vec4 mark=texture(brush,buv);
	float small=smoothstep(0.049,0.16,max(length(dFdx(buv)),length(dFdy(buv))));
	float a=min(1.0,mark.a*(1.0+0.92*small))*opac;
	float area=brush_coverage(a,0.38);
	float relief=(mark.r-0.5)*0.132*0.62;
	vec3 color=ink+relief*vshade;
	ALBEDO=vec3(0.0);
	EMISSION=to_linear(color);
	ALPHA=area;
}
