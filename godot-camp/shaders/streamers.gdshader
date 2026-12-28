shader_type spatial;
render_mode unshaded,cull_disabled,blend_mix,depth_draw_never;

// The three wind strokes and four folded leaves from environment/cloud.js.
uniform float moment;
uniform float year;
varying vec3 tint;
void vertex(){
 int k=VERTEX_ID;
 if(k<150){
  float j=floor(float(k)/50.);
  float phase=fract(moment*.41+j*.323);
  float u=float((k%50)/2)/24.;
  float v=phase+u*.44;
  float w=.026*sin(phase*PI)*sin(u*PI)*(k%2==0?1.:-1.);
  VERTEX=vec3(-1.77+2.60*v,-.274-j*.102-.161*v+.163*cos(v*6.28+j*.69)+w,
              .135*sin(6.*v+j*2.)+j*.086-w);
  tint=j<.5?vec3(.969,.84,.576):(j<1.5?vec3(.635,.776,.78):vec3(.569,.714,.706));
 }else{
  float j=floor(float(k-150)/6.);
  float s=fract(moment*.31+j*.253);
  float a=s*TAU+j*4.;
  vec3 p=vec3(-1.16+2.7*s,-.35-.42*s+.146*sin(a),.20+.29*cos(a));
  float w=(.108+.021*sin(j))*sin(PI*s)*(1.-smoothstep(2.23,2.78,year));
  float dx=w*cos(a*.72),dy=.58*w*sin(a*.72);
  float side=k%6<3?-1.:1.;
  vec3 tip=vec3(-.21*dx-dy*.61*side,dx*.42*side,side*w*.4*sin(a));
  VERTEX=p+(k%3==2?tip:vec3(dx,dy,w*.24)*(k%3==0?-1.:1.));
  tint=j<.5?vec3(.91,.52,.19):(j<1.5?vec3(.71,.75,.36):(j<2.5?vec3(.784,.33,.15):vec3(.98,.73,.32)));
  tint=mix(vec3(.67,.77,.35),tint,smoothstep(1.,2.,year))*(side<0.?1.:.79);
 }
}
void fragment(){
 ALBEDO=tint;
 ALPHA=.90;
}
