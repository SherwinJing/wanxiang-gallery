import * as T from '../vendor/three.module.min.js';
import {painted} from './装饰画材质.js';
let sharedStroke;

// Apply the paint bands to each scene light after Three has tested its shadow.
// The normal and the light direction are both in view space, including object rotation.
const paintedLambert=T.ShaderChunk.lights_lambert_pars_fragment.replace(
  'vec3 irradiance = dotNL * directLight.color;',
  `float paintedIncidence=.45*dotNL+.23*smoothstep(.055,.19,dotNL)+.32*smoothstep(.39,.66,dotNL);
   vec3 irradiance = paintedIncidence * directLight.color;`
);
// Three sorts shadow-casting directional lights first; the window is the only
// one in this room. Read its already-shadowed irradiance before the fill lights add theirs.
const windowLighting=T.ShaderChunk.lights_fragment_begin.replace(
  /(getDirectionalLightInfo\( directionalLight, directLight \);[\s\S]*?)(\s+RE_Direct\()/,
  `$1
    #if UNROLLED_LOOP_INDEX == 0
      windowExposure=clamp(dot(geometryNormal,directLight.direction),0.,1.)*
        clamp(max(max(directLight.color.r,directLight.color.g),directLight.color.b)*.5,0.,1.);
    #endif
    $2`
);
export function gouache(color, map, side=T.FrontSide, brush=null){
  brush??=sharedStroke??=painted('pigment');
  const mat=new T.MeshLambertMaterial({color,map,side});
  mat.onBeforeCompile=shader=>{
    if(brush){
      shader.uniforms.paintStroke={value:brush};
      shader.vertexShader='varying vec3 paintPosition,paintFace;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\npaintPosition=position;paintFace=normal;');
      shader.fragmentShader='varying vec3 paintPosition,paintFace; uniform sampler2D paintStroke;\n'+shader.fragmentShader;
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        vec3 w=pow(abs(normalize(paintFace)),vec3(4.));
        w/=max(dot(w,vec3(1.)),.001);
        vec3 p=paintPosition*.67;
        float mark=dot(w,vec3(texture2D(paintStroke,p.zy).r,
          texture2D(paintStroke,p.xz+vec2(.31,.16)).r,texture2D(paintStroke,p.xy+vec2(.64,.12)).r));
        float ridge=smoothstep(.50,.79,mark);
        diffuseColor.rgb*=.74+.51*mark;
        diffuseColor.rgb+=vec3(.011,.014,.024)*ridge;`);
    }
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <lights_lambert_pars_fragment>',paintedLambert)
      .replace('#include <lights_fragment_begin>','float windowExposure=0.;\n'+windowLighting)
      .replace('#include <opaque_fragment>',`
        vec3 roomUnderpaint=diffuseColor.rgb*vec3(.42,.425,.48);
        outgoingLight=roomUnderpaint+.58*reflectedLight.indirectDiffuse+.86*reflectedLight.directDiffuse+totalEmissiveRadiance;
        #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey=()=>brush?'paint-with-strokes':'paint';
  return mat;
}
