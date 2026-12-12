import * as T from '../vendor/three.module.min.js';
import {gouache} from './颜料材质.js';
import {painted} from './装饰画材质.js';
import {paintedWoodPole} from './窗帘木杆.js';

export function hangTextile(room){
  const rail=new T.Group();
  rail.position.set(-4.47,2.75,2.64);rail.rotation.y=Math.PI/2;room.add(rail);
  const bar=paintedWoodPole();
  bar.scale.set(.284,.60,.60);bar.position.z=.019;rail.add(bar);
  const geo=new T.PlaneGeometry(1.04,1.89,52,48);
  const pos=geo.attributes.position;
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),v=(.945-pos.getY(i))/1.89;
    const folds=Math.sin(16*x+.36*Math.sin(4*v))+.34*Math.sin(32*x-1.3*v);
    const unevenHem=v*v*(.042*Math.sin(6*x-.4)+.017*Math.sin(22*x));
    pos.setXYZ(i,x+.018*v*Math.sin(5*v+4*x),-.014-1.89*v+unevenHem,
      .027+.039*folds+v*v*(.044+.024*Math.cos(6*x)));
  }
  geo.computeVertexNormals();
  // The source crop includes two strips of the pale support outside the cloth.
  const print=painted('hanging');print.repeat.x=.925;print.offset.x=.033;
  const textile=new T.Mesh(geo,gouache('#ead4c3',print,T.DoubleSide));
  textile.castShadow=true;textile.receiveShadow=true;rail.add(textile);
}
