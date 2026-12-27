// One dry brush for both streams. Use the continuous stroke coordinates
// for mip selection, before varying the tile and the amount of missing ink.
export const reflectionsGLSL=`
  float hash(vec2 cell){
   vec3 h=fract(cell.xyx*vec3(.1031,.103,.0973));
   h+=dot(h,h.yzx+33.33);return fract((h.x+h.y)*h.z);
  }
  // One tile from the same ragged stipple atlas as the pine and birch.
  float dab(vec2 p,float fill){
   vec2 id=floor(p);
   float s=hash(id+8.3);
   vec2 local=fract(p)-.5;
   local.y+=local.x*(s-.5)*.30;
   local=local*vec2(.84+s*.32,1.13+.85*hash(id+2.1))+.5;
   vec2 tile=floor(4.*vec2(hash(id),hash(id+9.7)));
   // The random tile index is discontinuous, so take derivatives before wrapping.
   float lod=clamp(log2(98.*max(length(dFdx(p)),length(dFdy(p)))),0.,4.);
   float ink=textureLod(paintAtlas,(tile+clamp(local,0.,1.))*.25,lod).a;
   return smoothstep(.31,.6,ink)*step(s,fill);
  }`
