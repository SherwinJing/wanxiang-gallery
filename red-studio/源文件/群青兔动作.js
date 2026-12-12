import * as T from '../vendor/three.module.min.js';
import {gouache} from './颜料材质.js';
import {cobaltPaint} from './群青绘色.js';
import {painted} from './装饰画材质.js';

function studioCoat(source,bounce){
  const mat=gouache(source.color,source.map,source.side);
  mat.normalMap=source.normalMap;mat.normalScale.copy(source.normalScale);
  cobaltPaint(mat,'rabbit',painted('blueStudy'));
  const prepare=mat.onBeforeCompile;
  mat.onBeforeCompile=shader=>{
    prepare(shader);
    shader.uniforms.rabbitRugBounce=bounce;
    shader.fragmentShader='uniform float rabbitRugBounce;\n'+shader.fragmentShader;
    // The room's large marks were laid onto the old, centered 1.80-unit sculpture.
    shader.vertexShader=shader.vertexShader.replace('paintPosition=position;',
      'paintPosition=(position-vec3(0.,.45,0.))*1.8;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <lights_lambert_fragment>',`
      vec3 loadedPigment=texture2D(map,vMapUv).rgb;
      float eye=1.-smoothstep(.042,.111,max(loadedPigment.r,max(loadedPigment.g,loadedPigment.b)));
      // Keep the blue brushwork in the shadows, but separate the rabbit from the indigo seat.
      vec3 turquoise=mix(diffuseColor.rgb,loadedPigment,.30);
      float wash=smoothstep(.075,.47,turquoise.b+.32*turquoise.g);
      turquoise=vec3(.002,.076,.28)+vec3(.003,.45,.53)*wash+turquoise*vec3(.09,.74,.41);
      turquoise*=.85+.24*laid+.11*scratch;
      diffuseColor.rgb=mix(turquoise,loadedPigment*.32,eye);
      // The blue cushion cools the lower planes. At floor level the ochre rug
      // and the red wall leave a warm violet reflected stroke below the belly.
      float lowerPlane=(1.-smoothstep(-.54,.035,paintPosition.y))*
          (.38+.62*smoothstep(-.50,.46,-normalize(paintFace).y))*(1.-eye);
      vec3 reflectedInk=mix(vec3(.004,.012,.026),vec3(.050,.007,.010),rabbitRugBounce);
      diffuseColor.rgb+=reflectedInk*lowerPlane;
      #include <lights_lambert_fragment>`);
  };
  mat.customProgramCacheKey=()=>'animated-room-rabbit';
  return mat;
}

export async function makeRoomRabbit(loader,{height=.64}={}){
  const bytes=Uint8Array.from(atob(window.ROOM_MODELS.rabbit),c=>c.charCodeAt(0));
  const gltf=await loader.parseAsync(bytes.buffer,''),model=gltf.scene,root=new T.Group();
  root.add(model);
  const skin=model.getObjectByProperty('isSkinnedMesh',true);
  skin.geometry.computeBoundingBox();
  root.scale.setScalar(height/skin.geometry.boundingBox.getSize(new T.Vector3()).y);
  const bounce={value:0};
  skin.material=studioCoat(skin.material,bounce);skin.castShadow=skin.receiveShadow=true;
  skin.frustumCulled=false;

  // The poster has its own fixed impression, independent of the live skeleton.
  root.updateMatrixWorld(true);
  const stencil=new T.Mesh(skin.geometry,skin.material);
  stencil.applyMatrix4(skin.matrixWorld);
  const mixer=new T.AnimationMixer(model);
  const actions=Object.fromEntries(gltf.animations.map(clip=>[clip.name,mixer.clipAction(clip)]));
  const leftEar=skin.morphTargetDictionary.LeftEar;
  const earBones=skin.skeleton.bones.filter(b=>/^(Ear|EarTip)_?L$/i.test(b.name.replace('.','')));
  const earRest=earBones.map(b=>b.quaternion.clone());
  // Minimum sole height (in rabbit lengths), measured on the exported Bound clip.
  const lift=new T.LinearInterpolant(
    [1,8,10,13,15,17,18,25],[0,0,.046,.161,.098,.026,0,0],1,new Float32Array(1));
  let active=null,idleTime=0;
  function sample(name,t){
    const action=actions[name];
    if(active!==action){
      active?.stop();action.reset().play();action.paused=true;active=action;
    }
    action.time=t;mixer.update(0);skin.morphTargetInfluences[leftEar]=0;
  }
  function reset(){active?.stop();active=null;idleTime=0;sample('Listen',0);}
  function bound(progress){
    const t=T.MathUtils.clamp(progress,0,1);
    idleTime=0;sample('Bound',t*actions.Bound.getClip().duration);
    return lift.evaluate(1+24*t)[0]*root.scale.y;
  }
  function rest(dt,kind='Listen',cue=null){
    if(active!==actions[kind])idleTime=0;
    idleTime=(idleTime+dt)%actions[kind].getClip().duration;
    sample(kind,idleTime);
    if(cue!==null){
      earBones.forEach((b,i)=>b.quaternion.copy(earRest[i]));
      skin.morphTargetInfluences[leftEar]=cue;
      return cue;
    }
    // Match the two beats in the Listen clip to the water reflection.
    const f=idleTime*24+1;
    const pulse=(a,b,c)=>f<a||f>c?0:T.MathUtils.smoothstep(f<b?(f-a)/(b-a):(c-f)/(c-b),0,1);
    return kind==='Listen'?pulse(18,20,24)+.86*pulse(25,27,32):0;
  }
  reset();
  function lightFromSurface(onSeat,dt){
    bounce.value=T.MathUtils.lerp(bounce.value,onSeat?0:1,1-Math.exp(-8*dt));
  }
  return {root,stencil,bound,rest,reset,lightFromSurface,basePose:reset};
}
