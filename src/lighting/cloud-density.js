// Both the visible brush surface and the light-space integration use
// these exact weather transforms, moisture thresholds and density values.
export const cloudDensityGLSL=`
 uniform highp sampler3D volume;
 uniform vec3 origin,invSize;
 uniform float thickness,cover,zones[7];
 uniform vec2 shear;
 // A differentiable height profile. Its slope transforms the normals
 // with the displaced surface, even under non-uniform parent scales.
 const vec2 zoneAxis=vec2(1.,.28);
 float updraft(vec2 xz,out float slope){
  float t=clamp(.5+invSize.x*dot(xz,zoneAxis),0.,.99999)*6.;
  int i=int(t);
  float u=fract(t),a=zones[i],b=zones[i+1];
  slope=(b-a)*36.*invSize.x*u*(1.-u);
  return mix(a,b,u*u*(3.-2.*u));
 }
 float growth(float event){
  return (.52+.48*cover)*(1.+.22*event);
 }
 float water(float dry,float event){
  return smoothstep(-.066,.096,cover-dry+.37*event*smoothstep(0.,.48,cover));
 }
 float moisture(vec3 p){
  p.xz-=shear*p.y;
  float slope;
  float event=updraft(p.xz,slope);
  p.y/=growth(event);
  vec2 mass=textureLod(volume,(p-origin)*invSize,0.).rg;
  return mass.r*water(mass.g,event);
 }
 float extinction(float path){
  return path*thickness*(.37+.63*cover);
 }
`
