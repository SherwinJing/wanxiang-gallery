import * as T from '../vendor/three.module.min.js';

// One camera on both sides of the studio's working door. The bend inside
// keeps the path between the fish table and the chair, clear of both models.
export function studioPassage(hinge,stage){
  const v=(x,y,z)=>new T.Vector3(x,y,z);
  const eye=new T.CatmullRomCurve3([
    v(-2.04,1.50,6.32),v(-1.69,1.51,4.46),v(-.75,1.58,2.40),
    v(.40,1.87,.83),v(0,0,0)
  ]);
  const firstLook=v(-.74,1.40,-.38),landingLook=v(0,0,0);
  let age=0;
  function close(){
    hinge.rotation.y=0;
    delete stage.dataset.passage;
  }
  return {
    start(){age=0;stage.dataset.passage='outside';},
    close,
    sample(dt,posterView,position,aim){
      age+=dt;
      const t=T.MathUtils.smoothstep(age,.40,3.72);
      eye.points[4].fromArray(posterView[0]);
      eye.getPoint(t,position);
      aim.lerpVectors(firstLook,landingLook.fromArray(posterView[1]),T.MathUtils.smoothstep(t,.20,1));
      // The leaf opens inward. Close it only once it is behind the camera.
      const swing=1.13+.40*T.MathUtils.smoothstep(age,0,1.15);
      hinge.rotation.y=swing*(1-T.MathUtils.smoothstep(t,.62,.93));
      if(t>=1){close();return;}
      stage.dataset.passage=position.z>4.65?'outside':position.z>3.55?'threshold':'inside';
    }
  };
}
