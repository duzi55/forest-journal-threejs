shader_type spatial;
render_mode ambient_light_disabled, specular_disabled, cull_disabled;
void fragment(){
 float depth=.21*(1.-smoothstep(.27,.5,length(UV-.5)));
 ALBEDO=vec3(1.,.84,.56)*depth;
 EMISSION=1.-ALBEDO;
}
#include "sun.gdshaderinc"
