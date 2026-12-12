import * as T from '../vendor/three.module.min.js';
import {Reflector} from '../vendor/Reflector.js';
import {painted} from './装饰画材质.js';

// Pick out the raised moulding of the fitted V2Fun frame with broken ochre.
// The original dark wood still carries the recessed channels and outer edge.
export function silverMirror(mount){
  mount.traverse(node=>{
    if(!node.isMesh)return;
    for(const frame of [node.material].flat()){
      const prepare=frame.onBeforeCompile;
      frame.onBeforeCompile=shader=>{
        prepare(shader);
        shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
          #include <color_fragment>
          vec2 oval=(paintPosition.xy-vec2(.001,.425))/vec2(.5,.426);
          float radius=length(oval);
          float rim=smoothstep(.70,.81,radius)*(1.-smoothstep(.945,.998,radius));
          float wood=dot(diffuseColor.rgb,vec3(.31,.57,.12));
          float broken=texture2D(paintStroke,vec2(oval.x*1.2+.34*oval.y,oval.y*2.3)).r;
          float gilt=rim*smoothstep(.055,.23,wood)*(.49+.46*broken);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.53,.264,.069)*(.55+wood),gilt);`);
      };
      frame.customProgramCacheKey=()=>'worn-ochre-mirror-rim';
    }
  });
  const silver=new Reflector(new T.CircleGeometry(1,80),{
    textureWidth:768,textureHeight:432,clipBias:.001,multisample:0
  });
  silver.scale.set(.565,.358,1);
  silver.position.set(.005,.513,.035);
  const mat=silver.material;
  mat.uniforms.brush={value:painted('pigment')};
  mat.vertexShader='varying vec2 silverUV;\n'+mat.vertexShader.replace(
    'vUv = textureMatrix','silverUV=uv; vUv = textureMatrix');
  mat.fragmentShader='uniform sampler2D brush; varying vec2 silverUV;\n'+mat.fragmentShader.replace(
    'gl_FragColor = vec4( blendOverlay( base.rgb, color ), 1.0 );',`
    float brushwork=texture2D(brush,silverUV*vec2(1.3,2.)).r;
    float value=dot(base.rgb,vec3(.27,.60,.13));
    vec3 darkSilver=vec3(.009,.016,.022)+base.rgb*vec3(.47,.55,.59);
    vec3 lightSilver=vec3(.012,.020,.018)+base.rgb*vec3(.78,.84,.78);
    vec3 reflection=mix(darkSilver,lightSilver,smoothstep(.09,.52,value));
    float edge=1.-smoothstep(.82,.993,length(2.*silverUV-1.)+.024*(.55-brushwork));
    gl_FragColor=vec4(reflection*(.96+.065*brushwork),edge*.92);`);
  mat.transparent=true;mat.depthWrite=false;
  silver.raycast=()=>{};
  mount.add(silver);
}
