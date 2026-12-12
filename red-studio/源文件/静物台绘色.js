import {MathUtils} from '../vendor/three.module.min.js';

// Each foot leans its own way. Keep the original bearing plane for the book.
export function shapeStudioDesk(mesh){
  const geometry=mesh.geometry.clone(),p=geometry.attributes.position;
  geometry.computeBoundingBox();
  const {min,max}=geometry.boundingBox;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const foot=1-MathUtils.smoothstep(y,min.y,max.y);
    const top=MathUtils.smoothstep(y,.56,.61);
    p.setXYZ(i,x+.10*z+foot*(.018*Math.sign(z)-.018*Math.sign(x)*Math.sign(z)),
      y,z+.043*x+.022*x*x+.020*foot*Math.sign(x)+top*.009*Math.sin(8*x+1.2));
  }
  p.needsUpdate=true;geometry.computeVertexNormals();geometry.computeBoundingBox();geometry.computeBoundingSphere();
  mesh.geometry=geometry;
  for(const mat of [mesh.material].flat()){
    const prepare=mat.onBeforeCompile;
    mat.onBeforeCompile=shader=>{
      prepare(shader);
      shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        {
          vec3 pigment=diffuseColor.rgb;
          float value=dot(pigment,vec3(.28,.54,.18));
          vec2 uv=paintPosition.xz*vec2(1.13,2.51)+.12*paintPosition.y;
          float grain=texture2D(paintStroke,uv).r;
          float sunlight=smoothstep(.10,.42,value+.21*(grain-.64));
          vec3 olive=mix(vec3(.092,.124,.059),vec3(.33,.37,.169),sunlight);
          float rim=smoothstep(.594,.607,paintPosition.y)*(1.-smoothstep(.25,.79,normalize(paintFace).y));
          float carryingPlane=smoothstep(-.18,.35,dot(normalize(paintFace),normalize(vec3(-.45,.12,.8)))+.38*(grain-.64));
          vec3 leg=mix(vec3(.040,.049,.102),vec3(.166,.151,.196),carryingPlane*.73+sunlight*.27);
          vec3 wood=mix(leg,olive,smoothstep(.53,.588,paintPosition.y));
          float pull=smoothstep(-.31,.12,paintPosition.x-.7*paintPosition.z+.14*(grain-.64));
          wood=mix(wood,mix(vec3(.097,.103,.139),vec3(.48,.285,.093),pull),rim*(.53+.38*grain));
          float board=smoothstep(.60,.617,paintPosition.y)*smoothstep(.5,.88,normalize(paintFace).y);
          float stroke=smoothstep(-.076,.01,paintPosition.z+.16*paintPosition.x+.08*(grain-.62));
          wood=mix(wood,vec3(.24,.33,.16),.32*board*stroke);
          diffuseColor.rgb=mix(wood,pigment,.30)*(.82+.25*grain);
        }`);
    };
    mat.customProgramCacheKey=()=>'studio-table-olive';
  }
}

// Retain the V2Fun fruit skin and the marks on the dish. Two broad mixtures
// carry the yellow of the window frame and the near-violet of its cloth.
export function paintLemonDish(material){
  const prepare=material.onBeforeCompile;
  material.onBeforeCompile=shader=>{
    prepare(shader);
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      {
        vec3 skin=texture2D(map,vMapUv).rgb;
        float yellow=skin.g-skin.b;
        float fruit=max(smoothstep(.035,.092,yellow)*smoothstep(-.14,-.058,paintPosition.y),
                        smoothstep(-.025,.035,paintPosition.y));
        float drag=texture2D(paintStroke,paintPosition.xz*vec2(1.9,.66)+paintPosition.y*.55).r;
        float turn=dot(normalize(paintFace),normalize(vec3(-.48,.58,.24)));
        float plane=smoothstep(-.28,.10,turn+.77*(drag-.64)+.28*skin.r);
        vec3 rind=mix(vec3(.52,.225,.025),vec3(.91,.61,.054),plane);
        float light=smoothstep(.68,.81,turn+.65*(drag-.63));
        rind=mix(rind,vec3(.98,.80,.19),light*.53);
        float indigo=smoothstep(.035,.14,skin.b-skin.r*.58);
        vec3 clay=mix(vec3(.48,.30,.25),vec3(.86,.70,.55),smoothstep(.06,.40,skin.r));
        clay=mix(clay,vec3(.11,.11,.23),indigo*.78);
        diffuseColor.rgb=mix(clay,rind,fruit)*(.83+.23*drag);
      }`);
  };
  material.customProgramCacheKey=()=>'lemons-ochre-dish';
}
