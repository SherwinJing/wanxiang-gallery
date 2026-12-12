import * as T from '../vendor/three.module.min.js';
import {painted} from './装饰画材质.js';

// A single brush impression, printed on the actual receiving surface.
// Updating its frame keeps the rabbit's contact with the seat or rug during a hop.
export function contactStroke(subject,width,depth){
  const inverse=new T.Matrix4(),stamp=painted('contactStroke');
  stamp.wrapS=stamp.wrapT=T.ClampToEdgeWrapping;
  return {
    update(){subject.updateWorldMatrix(true,false);inverse.copy(subject.matrixWorld).invert();},
    on(root){
      root.traverse(mesh=>{
        if(!mesh.isMesh)return;
        for(const mat of [mesh.material].flat()){
          const before=mat.onBeforeCompile,prior=mat.customProgramCacheKey();
          mat.onBeforeCompile=shader=>{
            before(shader);
            shader.uniforms.imprintFrame={value:inverse};
            shader.uniforms.imprintPigment={value:stamp};
            shader.uniforms.imprintSize={value:new T.Vector2(width,depth)};
            shader.vertexShader='uniform mat4 imprintFrame; varying vec3 imprint;\n'+shader.vertexShader.replace(
              '#include <project_vertex>','#include <project_vertex>\nimprint=(imprintFrame*modelMatrix*vec4(transformed,1.)).xyz;');
            shader.fragmentShader='varying vec3 imprint; uniform vec2 imprintSize; uniform sampler2D imprintPigment;\n'+shader.fragmentShader.replace(
              '#include <opaque_fragment>',`
                vec2 footUV=imprint.xz/imprintSize+vec2(.44,.43);
                float relief=(1.-smoothstep(.025,.34,-imprint.y))*smoothstep(-.045,-.004,-imprint.y);
                float deposit=texture2D(imprintPigment,clamp(footUV,0.,1.)).r*relief;
                vec3 under=outgoingLight*vec3(.60,.43,.77)+vec3(.009,.002,.014);
                outgoingLight=mix(outgoingLight,under,deposit*.87);
                #include <opaque_fragment>`);
          };
          mat.customProgramCacheKey=()=>prior+'-contact';
        }
      });
    }
  };
}
