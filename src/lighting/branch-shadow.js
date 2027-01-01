// Filter blocker coverage in the light's own texel grid. A tree several
// metres away casts a penumbra on the wall; a rafter touching it does not.
// Both estimates use the same depth pass and the same receiver plane.
export const branchShadowGLSL=`
 float branchShadow(vec3 p,vec3 axis){
  if(shadowScale<=0.)return 0.;
  vec2 slope=receiverSlope(axis);
  vec2 grid=vec2(textureSize(crownMap,0));
  float texel=1./(shadowScale*grid.x);
  float range=distance(p,cameraPosition);
  if(range>25.||texel<.009)return shadowAt(p,0.,slope);
  vec3 q=(sunView*vec4(p,1.)).xyz*.5+.5;
  if(q.z<=0.||q.z>=1.||any(greaterThan(abs(q.xy-.5),vec2(.5))))return 0.;
  vec2 center=q.xy*grid;
  vec2 sums=vec2(0.),weights=vec2(0.);
  // A compact, smooth kernel integrates thin branches without quantising
  // the result into a handful of fully lit / unlit samples. Fade back
  // to the normal footprint as the whole building recedes.
  float spread=mix(3.44,1.71,smoothstep(12.,25.,range));
  vec2 kernel=1./vec2(1.71*1.71,spread*spread);
  for(int y=-3;y<=3;y++)for(int x=-3;x<=3;x++){
   ivec2 cell=ivec2(floor(center))+ivec2(x,y);
   vec2 delta=vec2(cell)+.5-center;
   vec2 w=max(vec2(0.),1.-dot(delta,delta)*kernel);
   w*=w;
   weights+=w;
   if(any(lessThan(cell,ivec2(0)))||any(greaterThanEqual(cell,ivec2(grid))))continue;
   float depth=texelFetch(crownMap,cell,0).r;
   float gap=(q.z-depth)*shadowDepth+clamp(dot(slope,delta*texel),-1.6,0.);
   float farCast=smoothstep(.9,6.,gap);
   sums+=w*vec2(1.-farCast,farCast)*smoothstep(.05,.388,gap);
  }
  vec2 shade=sums/weights;
  return shade.x+(1.-shade.x)*shade.y;
 }`
