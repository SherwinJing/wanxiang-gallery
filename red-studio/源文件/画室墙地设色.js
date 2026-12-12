import * as T from '../vendor/three.module.min.js';

function pigment(hex){
  return 'vec3('+new T.Color(hex).toArray().map(channel=>channel.toFixed(5)).join(',')+')';
}

// Each mixture is anchored to the architecture. The existing V2Fun paint
// samples supply the bristle shapes even when the player turns or walks closer.
const coats={
  windowWall:`
    vec3 fabric=texture2D(map,vMapUv).rgb;
    float flower=1.-smoothstep(.044,.21,fabric.r-max(fabric.g,fabric.b));
    vec3 red=mix(${pigment('#a12915')},${pigment('#da4320')},.18+.62*body);
    // The window keeps a trace of the scrolls. Leave the rabbit's silhouette in clear red.
    float ornament=flower*(1.-smoothstep(-.38,.55,w.x));
    diffuseColor.rgb=mix(red,${pigment('#742128')},ornament*.55)*(.88+.21*drag);
  `,
  rug:`
    vec3 yarn=texture2D(map,vMapUv).rgb;
    float gold=smoothstep(.026,.094,yarn.g);
    vec3 madder=mix(${pigment('#651830')},${pigment('#982a26')},body*.72);
    vec3 naples=mix(${pigment('#b15b1c')},${pigment('#e99b26')},smoothstep(.07,.21,yarn.g));
    float edge=smoothstep(.56,.95,gold)*(1.-smoothstep(.104,.17,yarn.g));
    diffuseColor.rgb=mix(madder,naples,gold)*(.83+.16*drag+.09*body);
    diffuseColor.rgb=mix(diffuseColor.rgb,${pigment('#a94723')},edge*.35);
    if(abs(paintFace.y)<.6)diffuseColor.rgb=mix(${pigment('#64182b')},${pigment('#a23139')},drag);
  `,
  floor:`
    float board=(w.x+.085*w.z)*2.7;
    float gap=abs(fract(board+.006*(drag-.5))-.5);
    float seam=smoothstep(.475,.498,gap)*( .2+.8*smoothstep(.37,.8,body));
    float plank=.5+.5*sin(floor(board)*19.37);
    vec3 wood=mix(${pigment('#67251c')},${pigment('#b86926')},.22+.30*plank+.41*drag);
    float scumble=texture2D(map,vec2(w.x*1.52+.11*w.z,w.z*.45)).r;
    diffuseColor.rgb=mix(wood,${pigment('#884352')},seam*.66)*(.84+.19*drag+.16*scumble);
    vec2 rim=vec2(3.52,3.88)-abs(w.xz-vec2(-.975,.5375));
    float shade=min(rim.x,rim.y)+.036*(scumble-.44);
    diffuseColor.rgb*=.48+.52*smoothstep(.01,.22,shade);
    vec2 q=w.xz-vec2(.15,-.22);
    q=abs(mat2(.9955,-.09486,.09486,.9955)*q)-vec2(2.8,1.95);
    diffuseColor.rgb*=.47+.53*smoothstep(.0,.088,max(q.x,q.y)+.022*(drag-.5));
  `,
  trim:`
    float y=w.y+.013*(drag-.47)+.006*(body-.42);
    vec3 rail=mix(${pigment('#6c2a45')},${pigment('#b6554d')},.25+.57*body);
    rail=mix(rail,${pigment('#f4ab53')},smoothstep(.074,.095,y)*(.51+.48*drag));
    diffuseColor.rgb=mix(${pigment('#36203f')},rail,smoothstep(.0,.027,y));
  `
};

export function roomCoat(material,kind){
  const previous=material.onBeforeCompile;
  material.onBeforeCompile=shader=>{
    previous(shader);
    shader.vertexShader='varying vec3 wallPosition;\n'+shader.vertexShader.replace('#include <project_vertex>',
      'wallPosition=(modelMatrix*vec4(transformed,1.)).xyz;\n#include <project_vertex>');
    shader.fragmentShader='varying vec3 wallPosition;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      {
      vec3 w=wallPosition;
      vec2 plane=abs(paintFace.y)>.5?w.xz:(abs(paintFace.x)>.5?w.zy:w.xy);
      float drag=smoothstep(.31,.90,texture2D(paintStroke,plane*vec2(.47,2.2)+vec2(.14*plane.y,.13)).r);
      float body=smoothstep(.29,.88,texture2D(paintStroke,plane*vec2(.30,.51)+vec2(.21,.68)).r);
      ${coats[kind]}
      }
      #include <color_fragment>`);
  };
  material.customProgramCacheKey=()=>'atelier-surface-'+kind;
  return material;
}
