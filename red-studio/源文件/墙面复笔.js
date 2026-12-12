import {painted} from './装饰画材质.js';

let redPass;
// Map both paint scales in metres so the four panels around the window
// share the same marks. Camera turns never move the pigment on the wall.
export function brushedWall(material,sidePetals=false){
  redPass??=painted('wallPass');
  const previous=material.onBeforeCompile;
  material.onBeforeCompile=shader=>{
    previous(shader);
    shader.uniforms.wallPass={value:redPass};
    shader.vertexShader='varying vec2 wallXY;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      vec3 surfacePoint=(modelMatrix*vec4(transformed,1.)).xyz;
      vec3 direction=mat3(modelMatrix)*objectNormal;
      wallXY=vec2(abs(direction.x)>abs(direction.z)?surfacePoint.z:surfacePoint.x,surfacePoint.y);`);
    // Each lance is a single bowed pull of the brush in wall metres.
    const petalPaint=sidePetals?`
      float petal(vec2 p,vec2 foot,vec2 tip,float width,float bend){
        vec2 stem=tip-foot;
        float t=dot(p-foot,stem)/dot(stem,stem);
        float u=clamp(t,0.,1.);
        vec2 perpendicular=normalize(vec2(-stem.y,stem.x));
        float d=dot(p-foot,perpendicular)-sin(3.14159*u)*bend;
        float breadth=width*pow(max(0.,sin(3.14159*pow(u,.74))),.74);
        return max(abs(d)-breadth, max(-t,t-1.)*length(stem));
      }`:'';
    shader.fragmentShader='uniform sampler2D wallPass; varying vec2 wallXY;\n'+petalPaint+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 sweep=vec2(wallXY.x+.13*wallXY.y,wallXY.y-.09*wallXY.x);
      float broad=texture2D(wallPass,sweep*vec2(.42,.50)+.39).r;
      float nib=texture2D(wallPass,vec2(-sweep.y,sweep.x)*vec2(1.2,.85)+.63).r;
      float bristle=smoothstep(.42,.72,nib);
      float ground=smoothstep(.055,.19,diffuseColor.r-max(diffuseColor.b,diffuseColor.g));
      float dab=smoothstep(.29,.75,broad);
      // Carmine glazes alternate with cadmium scumbles on one continuous red ground.
      vec3 lake=mix(vec3(.385,.024,.012),vec3(.565,.042,.013),dab);
      lake=mix(lake,vec3(.68,.072,.021),.29*bristle*dab);
      diffuseColor.rgb=mix(diffuseColor.rgb*(.90+.15*bristle),lake,ground*.86);
      ${sidePetals?`
      {
        vec2 p=wallXY+vec2(.018*(nib-.5),.021*(broad-.5));
        float mark=petal(p,vec2(-2.39,2.43),vec2(-3.14,2.90),.115,.080);
        mark=min(mark,petal(p,vec2(-2.35,2.36),vec2(-2.48,3.21),.12,-.095));
        mark=min(mark,petal(p,vec2(-2.37,2.13),vec2(-1.88,2.63),.096,-.061));
        mark=min(mark,petal(p,vec2(-2.60,1.86),vec2(-3.25,2.18),.145,.068));
        mark=min(mark,petal(p,vec2(-2.63,1.70),vec2(-2.16,1.93),.072,-.045));
        mark=min(mark,petal(p,vec2(3.72,.46),vec2(3.05,.93),.12,.093));
        mark=min(mark,petal(p,vec2(3.68,.60),vec2(3.43,1.27),.098,-.080));
        vec3 darkLake=vec3(.024,.014,.079);
        vec3 cobalt=mix(vec3(.024,.068,.35),vec3(.100,.25,.52),.60*dab+.19*bristle);
        vec3 stroke=mix(darkLake,cobalt,smoothstep(.014,.055+.013*dab,-mark));
        diffuseColor.rgb=mix(diffuseColor.rgb,stroke,(1.-smoothstep(-.006,.008,mark))*smoothstep(1.5,2.9,p.x));
      }
      `:''}
      `);
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      #if NUM_DIR_LIGHTS > 0
        // The diffuse patch comes from the sun shadow map. Only the thin oil glaze
        // changes with viewing angle, and only where daylight reaches the paint.
        vec3 halfLight=normalize(directionalLights[0].direction+normalize(vViewPosition));
        float sheen=pow(max(0.,dot(normalize(normal),halfLight)),12.);
        outgoingLight+=windowExposure*(diffuseColor.rgb*vec3(.16,.10,.04)+
          vec3(.115,.059,.031)*sheen*(.45+.55*bristle));
        ${sidePetals?`
          vec3 apricot=mix(vec3(.90,.295,.117),vec3(1.,.54,.254),.64*dab+.31*bristle);
          outgoingLight=mix(outgoingLight,apricot,smoothstep(.03,.63,windowExposure)*.95);`:''}
      #endif
      #include <opaque_fragment>`);
  };
  material.customProgramCacheKey=()=>sidePetals?'vermilion-wall-petals':'vermilion-wall-brush';
  return material;
}
