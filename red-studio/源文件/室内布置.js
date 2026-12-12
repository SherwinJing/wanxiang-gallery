import * as T from '../vendor/three.module.min.js';
import {painted} from './装饰画材质.js';
import {waterContour,waterEdge} from './鱼缸绘色.js';
import {gouache} from './颜料材质.js';
import {brushedWall} from './墙面复笔.js';
import daylight from './窗光方向.json';
import {roomCoat} from './画室墙地设色.js';
import {hangTextile} from './画室织物.js';
import {hangCurtainRail} from './窗帘木杆.js';
import {paintDoorway} from './门扇设色.js';
import {ceilingDance} from './鱼群天顶.js';
const mats=new Map();
let pigment;
function material(color){
  if(typeof color!=='string')return color;
  if(!mats.has(color))mats.set(color,gouache(color,pigment??=painted('pigment')));
  return mats.get(color);
}
function texMat(name,x=1,y=1){
  const map=painted(name);map.repeat.set(x,y);
  return gouache(0xffffff,map,T.DoubleSide);
}
function mesh(parent,geo,mat,x,y,z){
  const obj=new T.Mesh(geo,material(mat));obj.position.set(x,y,z);obj.castShadow=true;obj.receiveShadow=true;parent.add(obj);return obj;
}
function box(p,x,y,z,w,h,d,mat){return mesh(p,new T.BoxGeometry(w,h,d),mat,x,y,z);}
function anchor(parent,x,y,z){
  const a=new T.Group();a.position.set(x,y,z);parent.add(a);return a;
}
function wallPainting(room,key,x,y,z,turn,width,height){
  const panel=anchor(room,x,y,z);panel.rotation.y=turn;
  const hw=width/2,hh=height/2;
  function corners(w,h){
    return [[-w,-h],[-w,h],[w,h],[w,-h]].map(([a,b])=>new T.Vector2(a,b));
  }
  const rim=new T.Shape(corners(hw+.04,hh+.04));
  rim.holes.push(new T.Path(corners(hw-.004,hh-.004).reverse()));
  const molding=new T.ExtrudeGeometry(rim,{
    depth:.049,bevelEnabled:true,bevelThickness:.011,bevelSize:.010,bevelSegments:1
  });
  const walnut=gouache('#815343',null);
  const prepare=walnut.onBeforeCompile;
  walnut.onBeforeCompile=shader=>{
    prepare(shader);
    shader.uniforms.canvasHalf={value:new T.Vector2(hw,hh)};
    shader.fragmentShader='uniform vec2 canvasHalf;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 margin=abs(paintPosition.xy)-canvasHalf;
      float along=margin.x>margin.y?paintPosition.y:paintPosition.x;
      float rimDistance=max(margin.x,margin.y);
      float bristle=texture2D(paintStroke,vec2(along*1.7,rimDistance*5.+.34)).r;
      float crest=1.-smoothstep(.002,.010,abs(rimDistance-.030+.004*(bristle-.5)));
      float ochre=crest*smoothstep(.37,.68,bristle)*smoothstep(.58,.95,paintFace.z);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.46,.23,.075),ochre*.84);`);
  };
  walnut.customProgramCacheKey=()=>'studio-still-life-walnut';
  mesh(panel,molding,walnut,0,0,-.010);
  const oil=mesh(panel,new T.PlaneGeometry(width,height),texMat(key),0,0,.027);
  oil.castShadow=false;
}
export function furnish(scene){
  const room=new T.Group();scene.add(room);
  const ceiling=ceilingDance();
  const floor=roomCoat(texMat('wallPass'),'floor'),red=ceiling.edge(brushedWall(texMat('wall',2,1))),side=ceiling.edge(brushedWall(texMat('wall',3,1),true));
  const trim=roomCoat(texMat('wallPass'),'trim');
  box(room,0,-.085,.46,9.4,.15,8.4,floor);
  const top=box(room,0,3.77,.46,9.4,.15,8.4,ceiling.edge(texMat('wallPass'),true));
  top.userData.action='ceiling';
  // Map all three sections into the original wall texture, including the lintel.
  const doorLeft=-2.26,doorRight=-1.14,doorTop=2.24;
  function entryWall(left,right,bottom,top){
    const x=(left+right)/2,y=(bottom+top)/2;
    const panel=box(room,x,y,4.55,right-left,top-bottom,.16,red);
    const {position,normal,uv}=panel.geometry.attributes;
    for(let i=0;i<uv.count;i++){
      const nz=normal.getZ(i);
      if(Math.abs(nz)>.9)uv.setXY(i,.5+nz*(x+position.getX(i)+.90)/7.35,(y+position.getY(i)+.01)/3.72);
    }
  }
  entryWall(-4.575,doorLeft,-.01,3.71);entryWall(doorRight,2.775,-.01,3.71);
  entryWall(doorLeft,doorRight,doorTop,3.71);
  for(const [left,right] of [[-4.575,doorLeft],[doorRight,2.775]])
    box(room,(left+right)/2,.055,4.44,right-left,.11,.07,trim);
  const doorHinge=anchor(room,doorLeft,.01,4.41);
  doorHinge.userData.action='door';
  const door=anchor(doorHinge,-1.70-doorLeft,0,0);door.rotation.y=Math.PI;
  paintDoorway(door,room,box,doorLeft,doorRight,doorTop);
  // The back wall is four solid sections surrounding an actual open window.
  const wz=-3.49,wl=-3.23,wr=-.1,wb=.91,wt=3.02;
  const vines=ceiling.edge(roomCoat(brushedWall(texMat('vines')),'windowWall'));
  function backPanel(x,y,w,h){
    const panel=box(room,x,y,wz,w,h,.19,vines);
    const {position,uv}=panel.geometry.attributes;
    for(let i=0;i<uv.count;i++)uv.setXY(i,(position.getX(i)+x+2.65)/4.08,(position.getY(i)+y+.04)/3.98);
  }
  backPanel((-4.6+wl)/2,1.85,wl+4.6,3.72);
  backPanel((wr+4.6)/2,1.85,4.6-wr,3.72);
  backPanel((wl+wr)/2,wb/2,wr-wl,wb);
  backPanel((wl+wr)/2,(wt+3.72)/2,wr-wl,3.72-wt);
  box(room,-4.63,1.85,.5,.15,3.72,8.1,ceiling.edge(brushedWall(texMat('wall',1.6,1.3))));
  const shadowWall=box(room,2.68,1.85,.5,.15,3.72,8.1,side);
  shadowWall.userData.action='wall';
  box(room,0,.055,wz+.12,9.25,.11,.06,trim);
  box(room,2.57,.055,.52,.08,.11,7.94,trim);
  box(room,-4.52,.055,.52,.08,.11,7.94,trim);
  wallPainting(room,'stillLife',-4.53,1.83,.52,Math.PI/2,2.15,1.20);
  const mirror=anchor(room,.55,1.28,4.41);mirror.rotation.y=Math.PI;
  hangTextile(room);
  const windowFrame=anchor(room,(wl+wr)/2,wb-.10,-3.39);
  const geranium=anchor(room,-2.45,1.236,-3.345);geranium.rotation.y=-.23;
  const landscape=new T.MeshBasicMaterial({map:painted('sky'),side:T.DoubleSide});
  // Fold the painting back at its two edges. Its original window view keeps the same scale.
  for(const [x,z,turn] of [[-3.2,-21,0],[-19.2,-5,-Math.PI/2],[12.8,-5,Math.PI/2]]){
    const panel=mesh(room,new T.PlaneGeometry(32,18),landscape,x,.50,z);
    panel.rotation.y=turn;panel.castShadow=false;panel.receiveShadow=false;
  }
  // Fold the top strip of the same painted sky over the orchard. Each outside edge
  // shares its UVs with the panel below it, including the two side views from the sill.
  const canopy=new T.BufferGeometry();
  canopy.setAttribute('position',new T.Float32BufferAttribute([
    -19.2,9.5,-21, 12.8,9.5,-21, 12.8,9.5,11, -19.2,9.5,11, -3.2,13,-5
  ],3));
  canopy.setAttribute('uv',new T.Float32BufferAttribute([0,1, 1,1, 0,1, 1,1, .50,.905],2));
  canopy.setIndex([0,1,4, 1,2,4, 2,3,4, 3,0,4]);
  const overheadSky=mesh(room,canopy,landscape,0,0,0);
  overheadSky.castShadow=overheadSky.receiveShadow=false;
  const trees=[anchor(room,-3.42,-.45,-7.8),anchor(room,-.16,-.42,-9.25)];
  trees[1].rotation.y=1.82;
  const shrubs=[anchor(room,-3.04,.20,-4.86),anchor(room,-1.71,.09,-5.22),anchor(room,-.42,.20,-5.6)];
  shrubs[1].rotation.y=2.23;shrubs[2].rotation.y=.84;
  const curtains=[anchor(room,wl-.05,wb-.13,-3.12),anchor(room,wr+.05,wb-.13,-3.12)];
  hangCurtainRail(room,curtains);
  for(const curtain of curtains)curtain.userData.action='curtain';
  const rug=box(room,.15,.018,-.22,5.6,.029,3.9,roomCoat(texMat('rug'),'rug'));rug.rotation.y=-.095;rug.userData.action='carpet';
  const table=new T.Group();table.position.set(-1.27,0,.15);room.add(table);
  const bowl=new T.Group();bowl.position.set(-.16,.97,.13);table.add(bowl);bowl.scale.setScalar(.73);bowl.userData.action='bowl';
  const wash=(color,opacity)=>new T.MeshBasicMaterial({color,map:painted('pigment'),side:T.DoubleSide,transparent:true,opacity,depthWrite:false});
  const water=mesh(bowl,waterContour(new T.CircleGeometry(.30,56)),wash('#fade97',.25),0,.52,0);
  water.rotation.x=-Math.PI/2;
  const waterSide=mesh(bowl,waterContour(new T.CylinderGeometry(.30,.295,.47,56,1,true)),wash('#97bbce',.11),0,.285,0);
  bowl.add(waterEdge(painted('pigment')));
  for(const layer of [water,waterSide])layer.castShadow=false;
  const fish=[anchor(bowl,0,0,0),anchor(bowl,0,0,0)];
  const vaseAnchor=anchor(table,.50,.97,-.39);vaseAnchor.rotation.y=-.51;
  const studioTable=anchor(room,.42,.018,3.9);
  const book=anchor(studioTable,-.31,.74,-.06);book.rotation.y=2.86;
  const lemons=anchor(studioTable,.37,.74,.03);lemons.rotation.y=.21;
  const instrument=anchor(room,1.58,.018,4.16);instrument.rotation.set(.12,Math.PI-.18,-.13);
  const chair=new T.Group();chair.position.set(.97,.04,-.87);room.add(chair);
  const art=mesh(room,new T.PlaneGeometry(1.24,1.44),texMat('poster'),1.88,2.37,wz+.101);
  art.castShadow=false;
  const bounce=new T.HemisphereLight(0xffead1,0xa19dae,1.85);scene.add(bounce);
  const fill=new T.DirectionalLight(0xffe1b0,1.13);fill.position.set(-1.8,3.45,4.5);scene.add(fill);
  const sun=new T.DirectionalLight(0xffedc8,3.1);
  // Place the sun outside the shell. This ray goes through the window onto the blue chair.
  sun.target.position.set(.9,1.15,-.88);
  sun.position.copy(sun.target.position).addScaledVector(new T.Vector3(...daylight.ray),-9);
  scene.add(sun,sun.target);
  sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
  // The projected bounds must span the floor all the way to the entrance.
  Object.assign(sun.shadow.camera,{left:-7.1,right:7.1,top:6,bottom:-6,near:.2,far:28});
  sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.00035;sun.shadow.normalBias=.006;
  return {room,ceiling,doorHinge,shadowWall,chair,rug,curtains,fish,bowl,table,windowFrame,geranium,mirror,trees,shrubs,studioTable,book,lemons,instrument,vaseAnchor,art,sun,fill};
}
