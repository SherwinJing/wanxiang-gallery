import * as T from '../vendor/three.module.min.js';

// Break the outer strokes into the plaster. Keep the interactive surface rectangular
// so aiming near the dry edge still leads into the same story.
export function posterCutout(art,bunny,brush) {
  const ground=art.material;
  const prepare=ground.onBeforeCompile;
  ground.transparent=true;ground.depthWrite=false;
  ground.onBeforeCompile=shader=>{
    prepare(shader);
    shader.fragmentShader=shader.fragmentShader.replace('#include <alphamap_fragment>',`
      #include <alphamap_fragment>
      vec2 uv=vMapUv;
      vec2 margin=min(uv,1.-uv);
      vec3 oil=texture2D(map,uv).rgb;
      // Lift the indigo leaves and the green foothold out of their painted
      // ground. The vermilion between them belongs to the actual window wall.
      float cool=max(oil.g,oil.b)/max(oil.r,.002);
      float foliage=smoothstep(.58,.94,cool);
      float comb=texture2D(paintStroke,uv*vec2(1.3,3.8)).r;
      float broken=texture2D(paintStroke,uv*vec2(8.1,2.4)).r;
      float edge=min(margin.x,margin.y*.93);
      float contour=.009+.017*(.5+.5*sin(uv.y*9.+uv.x*15.))+.037*(1.-comb);
      diffuseColor.a*=foliage*smoothstep(contour-.014,contour+.046,edge+.028*(broken-.5));`);
  };
  ground.customProgramCacheKey=()=>'garden-plaster';

  const foothold=-.54;
  const root=new T.Group();root.position.set(0,foothold,.012);art.add(root);
  function impression(color,dx,dy,z) {
    const silhouette=bunny.clone(true);
    const paper=new T.MeshBasicMaterial({color,map:brush,side:T.DoubleSide});
    silhouette.traverse(mesh=>{
      delete mesh.userData.action;
      if(!mesh.isMesh)return;
      mesh.material=paper;mesh.castShadow=false;mesh.receiveShadow=false;
    });
    const layer=new T.Group();layer.position.set(dx,dy,z);layer.scale.set(.83,.83,.012);
    layer.add(silhouette);root.add(layer);
  }
  impression('#81564d',-.008,-.006,0);
  impression('#efc99a',0,0,.008);
  art.userData.action='poster';
  return {
    home(out) { return art.localToWorld(out.set(0,foothold,.043)); },
    empty(value) { root.visible=value; }
  };
}
