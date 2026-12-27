export const dabGLSL=`
float fleck(vec2 p){
 vec3 v=fract(p.xyx*vec3(.1031,.11369,.13787));
 v+=dot(v,v.yzx+19.19);return fract((v.x+v.y)*v.z);
}
float dab(vec2 p){
 vec2 b=floor(p),t=smoothstep(vec2(0.),vec2(1.),fract(p));
 return mix(mix(fleck(b),fleck(b+vec2(1,0)),t.x),mix(fleck(b+vec2(0,1)),fleck(b+1.),t.x),t.y);
}
`
export const grainGLSL=`${dabGLSL}
float brush(vec2 p){
 p+=dab(p*.54)*.7;
 return .52*dab(p)+.31*dab(p*2.7)+.17*dab(p*7.);
}
`

// Shared by the field surface, folded sheaves and distant stands. A single
// paint load follows the contour across all three, sampled in world metres.
// The finer bristles and the lighting still belong to each physical layer.
export const harvestGLSL=`
 vec3 harvestCoat(vec2 p,vec3 plot){
  vec2 sweep=vec2(p.x,p.y-.137*p.x+.69*sin(.214*p.x));
  float parcel=dab(sweep*vec2(.051,.157));
  float stroke=dab(sweep*vec2(.239,1.027)+.43*parcel)-.5;
  float dry=smoothstep(.021,.175,plot.r-plot.g);
  vec3 gold=mix(vec3(.806,.567,.239),vec3(.957,.761,.391),.21+.64*parcel);
  vec3 oat=mix(vec3(.507,.494,.232),vec3(.842,.682,.318),.38+.42*parcel);
  vec3 straw=mix(oat,gold,dry);
  return mix(straw,plot,.43)+vec3(.094,.079,.042)*stroke;
 }
 float fieldHaze(float dist){
  return .192*smoothstep(28.,144.,dist)+.688*smoothstep(91.,321.,dist);
 }
 vec3 ruralAir(float dist){
  return mix(vec3(.644,.684,.636),vec3(.383,.556,.631),smoothstep(74.,269.,dist));
 }`

// Bend at the planting, not at a moving vertex. For a distant fan the
// middle row must meet the straight edge between the two surviving corners.
// A detailed fold and the blades of its sheaf use the same curved motion.
export const cropMotionGLSL=`
 vec3 cropMotion(vec4 root,float axisZ,float drift,float t,float detail){
  float maturity=smoothstep(.21,.83,root.w);
  float gust=currentAt(vec3(root.x,0.,root.z));
  float curl=mix(t,t*t,detail);
  float side=.053*sin(root.x*5.+root.z*7.)+.045*axisZ;
  return vec3(drift*(.53*t+.47*curl),0.,side*curl)
   +vec3(.26,-.029,.09)*windPower*gust*curl*mix(.35,1.,maturity);
 }`
