import * as T from '../vendor/three.module.min.js';
import {painted} from './装饰画材质.js';
import {gouache} from './颜料材质.js';

let wood;
export function paintedWoodPole(){
  if(wood)return wood.clone();
  // The two olive ends are turned out of the same piece of wood as the pole.
  const half=1.87;
  const end=[[0,.031],[.022,.038],[.032,.038],[.043,.026],
    [.075,.045],[.111,.057],[.145,.050],[.174,.027],[.184,0]];
  const profile=end.slice().reverse().map(([dx,r])=>[-half-dx,r*.94]);
  profile.push([-1.33,.030],[-.77,.033],[-.17,.031],[.48,.029],[1.11,.032],[1.55,.031]);
  profile.push(...end.map(([dx,r])=>[half+dx,r]));
  const geometry=new T.LatheGeometry(profile.map(([x,r])=>new T.Vector2(r,x)),22);
  geometry.rotateZ(-Math.PI/2);
  const {position,normal,uv}=geometry.attributes;
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),y=position.getY(i);
    const rise=.006*Math.sin(2.35*x+.4)-.006*Math.cos(1.18*x);
    position.setY(i,y+rise);
    position.setZ(i,position.getZ(i)*.90+.003*Math.sin(3*x));
    // Sample the V2Fun brushwork along the wood, wrapping gold over red and plum.
    const u=(x+2.06)*.54+.034*normal.getZ(i);
    const v=.40+.57*normal.getY(i)+.10*normal.getZ(i)+.020*Math.sin(2.7*x);
    uv.setXY(i,u,Math.max(.01,Math.min(.99,v)));
  }
  geometry.computeVertexNormals();
  wood=new T.Mesh(geometry,gouache('#ffe6c3',painted('railPaint')));
  wood.castShadow=wood.receiveShadow=true;
  return wood.clone();
}

// The cloth loops move with their anchors. The wall brackets and the pole stay put.
export function hangCurtainRail(room,curtains){
  const rail=new T.Group();
  rail.position.set(-1.665,3.186,-3.155);
  rail.add(paintedWoodPole());room.add(rail);
  function fit(parent,geometry,material,x,y,z){
    const piece=new T.Mesh(geometry,material);
    piece.position.set(x,y,z);
    piece.castShadow=piece.receiveShadow=true;
    parent.add(piece);
    return piece;
  }
  const iron=gouache('#754657',null);
  for(const x of [-1.69,1.67]){
    const rose=fit(rail,new T.SphereGeometry(.063,16,10),iron,x,-.054,-.245);
    rose.scale.set(.74,1.22,.20);
    const arm=fit(rail,new T.CylinderGeometry(.017,.025,.244,9),iron,x,-.033,-.126);
    arm.rotation.x=Math.PI/2-.22;
  }

  const binding=gouache('#e0ba76',painted('pigment'),T.DoubleSide);
  const band=new T.CylinderGeometry(.051,.051,.039,18,1,true);
  band.rotateZ(Math.PI/2);
  band.scale(1,1.18,1.08);
  for(let i=0;i<curtains.length;i++){
    const curtain=curtains[i];
    for(const distance of [.075,.37,.70,1.055]){
      const x=(i===0?1:-1)*distance;
      const loop=fit(curtain,band,binding,x,3.168-curtain.position.y,rail.position.z-curtain.position.z);
      loop.rotation.z=.025*Math.sin(distance*5+i);
    }
  }
}
