// For matte surfaces in the valley. Requires the shared lightGLSL and
// valleyLight chunks. The sky bands are the broad gradients of the valley
// dome, omitting the sun disc, which the scene already lights separately.
// The scene owns all time, beam, ambient, sun and cloud uniforms.
export const valleyDiffuseGLSL=`
 #ifdef SUN_FILTER
  // Integrate the valley sky gradient over a diffuse upper hemisphere.
  // A two-point rule keeps the sky independent of the view, with the same
  // day, twilight and night bands as the sky dome. Direct sun is separate.
  vec3 skyBand(float a){
    vec3 blue=mix(vec3(.836,.891,.959),vec3(.607,.739,.88),smoothstep(-.04,.35,a));
    blue=mix(blue,vec3(.232,.422,.634),smoothstep(.26,.91,a));
    vec3 peach=mix(vec3(.988,.705,.507),vec3(.423,.422,.601),smoothstep(.024,.53,a));
    vec3 day=mix(blue,peach,.86*sky.y);
    vec3 night=mix(vec3(.168,.247,.35),vec3(.049,.093,.19),smoothstep(-.045,.45,a));
    return mix(night,day,sky.x);
  }
  vec3 diffuseSky(){
    return .5*(skyBand(.21132487)+skyBand(.78867513));
  }
 #endif
 vec3 valleyDiffuse(vec3 albedo,float facing,float skyView,float h,float rough,
                    vec3 ground,float skyLight,float covered){
  #ifdef SUN_FILTER
   // View factors of the two hemispheres. Reflectance stays fixed.
   vec3 upper=diffuseSky();
   vec3 lower=ground;
   float skyValue=dot(upper,vec3(.2126,.7152,.0722));
   vec3 radiance=upper/max(skyValue,.001);
   // The lower hemisphere sees illuminated grass. Scatter at the
   // rough bark softens the horizon; a cloud never removes skylight.
   vec3 bounce=lower*(sunAmbient+sunKey*skyLight*max(0.,beam.y));
   // The nearby ground subtends a smaller angle higher on the tree.
   float localGround=inversesqrt(1.+h*h/16.);
   vec3 horizon=mix(radiance,bounce,.5*localGround);
   float hemi=1.+dot(lower,vec3(.2126,.7152,.0722));
   vec3 response=mix(.5*horizon,radiance,skyView)*(2./hemi);
   float dispersion=1.-.5*rough*rough/(rough*rough+.33);
   float key=max(0.,facing);
   // A rough cut catches warm grazing light mainly along exposed ridges.
   float direct=skyLight*(1.-covered)*key*dispersion*(1.+.44*smoothstep(.22,.82,key));
   vec3 lit=albedo*(response*sunAmbient*(1.-.31*covered)+direct*sunKey);
   vec3 excess=max(vec3(0.),lit-.891);
   lit-=excess*excess/(excess+.128);
   return wash(lit,direct,0.);
  #else
   return meadowLight(albedo,facing,skyLight,covered);
  #endif
 }
`
