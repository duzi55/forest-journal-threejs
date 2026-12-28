// Spring 0, summer 1, original camp autumn 2, winter 3. Shared by both passes.
uniform float year = 2.0;
vec2 spread(float bud,float release){
 float u=fract(year);
 vec2 leaves=vec2(.51,.35)+vec2(.45,.57)*bud;
 vec2 fresh=vec2(.97,.94),cold=vec2(.98,.93);
 float q=smoothstep(.22*bud,.67+.30*bud,u);
 if(release<0.){
  if(year<1.)return mix(fresh,vec2(1.),q);
  if(year<2.)return vec2(1.);
  if(year<3.)return mix(vec2(1.),cold,q);
  return mix(cold,fresh,q);
 }
 if(year<1.)return mix(leaves,vec2(1.),q);
 if(year<2.)return vec2(1.);
 if(year<3.){
  float shed=smoothstep(release-.065,release+.027,u);
  return 1.-vec2(shed,sqrt(shed));
 }
 float start=.065+.36*(1.-bud);
 return leaves*vec2(smoothstep(start,start+.39,u),smoothstep(start+.08,start+.56,u));
}
