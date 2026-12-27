// A lane is drawn in plan, but its cut banks are almost vertical. On the
// cuts, turn the same gouache onto the two upright planes, in metres.
// Use the smooth grade to soften the rim and the actual triangle to keep
// a horizontal paving stamp from ever running down a steep riser.
export const cutBankGLSL=`
 vec3 cutBank(vec3 pigment,vec3 normal,vec3 pos){
  vec3 u=dFdx(pos),v=dFdy(pos);
  vec3 facet=cross(u,v);
  vec3 plane=abs(facet)*inversesqrt(max(dot(facet,facet),1.e-22));
  vec3 n=abs(normal);
  // A single tall neighbouring triangle should not flatten the
  // brush on its shallow landing, nor drag the landing down the wall.
  float crease=smoothstep(.2,.52,abs(n.y-plane.y));
  n=normalize(mix(n,plane,.12+.84*crease));
  float rise=n.y;
  float weight=1.-smoothstep(.605,.863,rise);
  if(weight<=0.)return pigment;

  // Do not derive a mip level inside the non-uniform branch. Sample each
  // orientation separately; interpolating UVs across a corner smears it.
  vec2 a=n.xz+.06*plane.xz;
  a*=a;
  float along=a.y/max(.0001,a.x+a.y);
  vec3 p=pos*metresPerUnit/strokeScale;
  float size=metresPerUnit/strokeScale;
  vec2 scale=vec2(.171,.273);
  vec2 dx=u.xy*size,dy=v.xy*size,dz=u.zy*size,dw=v.zy*size;
  vec3 swatch=mix(textureGrad(brush,p.zy*scale,dz*scale,dw*scale).rgb,
                  textureGrad(brush,p.xy*scale,dx*scale,dy*scale).rgb,along);
  mat2 skew=mat2(.672,.459,-.34,.84);
  float fleck=mix(textureGrad(brush,skew*p.zy,skew*dz,skew*dw).r,
                  textureGrad(brush,skew*p.xy,skew*dx,skew*dy).r,along)-.402;
  float chalk=swatch.r-.4;
  float grit=.53*chalk+.34*fleck;
  // Limestone, exposed ochre and clumps of lichen break into one another.
  // Keep the seams attached to the rock as the sun or observer moves.
  vec2 cut=vec2(.36*p.x-.48*p.z,p.y*.89);
  float seam=dab(cut+vec2(.34*chalk,.19*fleck))-.5;
  float moss=dab(p.xz*.46+.31*p.y+.173*chalk)+.39*seam+1.27*(swatch.g-.39);
  float lichen=smoothstep(.18,.64,moss+.34*(rise-.37));
  float tint=clamp(.5+.56*seam+1.52*grit,0.,1.);
  vec3 shale=mix(vec3(.327,.291,.252),vec3(.815,.72,.556),tint);
  vec3 herbs=mix(vec3(.148,.263,.201),vec3(.637,.673,.329),tint);
  vec3 washed=mix(shale,herbs,lichen)+vec3(1.,.93,.78)*(.45*grit+.074*seam);
  return mix(pigment,washed,weight);
 }`
