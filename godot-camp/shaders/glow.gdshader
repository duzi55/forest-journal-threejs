shader_type spatial;
render_mode cull_disabled,unshaded,depth_draw_never,blend_add;
uniform float moment;
uniform vec4 weather;
uniform float fire;
varying vec3 ink;
void vertex(){
 float i=float(INSTANCE_ID);
 float k=INSTANCE_CUSTOM.x;
 float phase=i*6.23+k*11.;
 vec3 p=MODEL_MATRIX[3].xyz;
 float radius=.49;
 ink=vec3(1.,.68,.174);
 if(i<22.){
  p+=INV_VIEW_MATRIX[2].xyz*.06;
  radius=i<.5?1.04:(i<1.5?2.27*fire:.71);
  radius*=1.+.033*cos(10.*moment);
  if(i<1.5)ink=vec3(1.,.46,.09);
 }else if(i<39.){
  float life=fract(moment*(.54+.77*k)+phase);
  p=vec3(.81+.092*sin(life*11.+phase)+.34*life*weather.z,.49+life*(1.1+k*.5),2.11+.093*cos(phase));
  radius=.18*(1.-life)*fire;
 }else{
  p+=vec3(.21*sin(moment*1.14+phase),.13*cos(moment*1.49+phase),.19*cos(phase+moment*.85));
  radius=(.06+.37*pow(.5+.5*sin(moment*(.97+k)+phase),1.3))*(1.-.94*weather.y);
 }
 VERTEX=p-MODEL_MATRIX[3].xyz+mat3(INV_VIEW_MATRIX)*vec3((UV-.5)*radius,0.);
}
void fragment(){
 float d=length(UV-.5)*2.;
 ALBEDO=ink;
 ALPHA=clamp(.79*(1.-smoothstep(.066,.12,d))+.62*exp(-5.25*d),0.,1.)*(1.-smoothstep(.67,1.,d));
}
