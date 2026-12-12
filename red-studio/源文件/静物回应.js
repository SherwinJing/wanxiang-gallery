import * as T from '../vendor/three.module.min.js';

const blue='#183f94',paper='#ffedb7',gold='#ffbf42',red='#d94628';
const smooth=T.MathUtils.smoothstep;

// Each cut-out sits in its object's local frame. Only the original models pick up taps.
function mark(parent,color,shape,x=0,y=0,z=0){
  const geometry=Array.isArray(shape)
    ?new T.ShapeGeometry(new T.Shape(shape.map(([a,b])=>new T.Vector2(a,b)))):shape;
  const brush=new T.Mesh(geometry,new T.MeshBasicMaterial({
    color,transparent:true,depthWrite:false,side:T.DoubleSide
  }));
  brush.raycast=()=>{};brush.position.set(x,y,z);brush.renderOrder=7;
  parent.add(brush);return brush;
}

function mirrorClues(mirror){
  const glass=new T.Group();mirror.add(glass);glass.position.set(.005,.513,.039);
  const wash=mark(glass,paper,new T.CircleGeometry(1,48));
  wash.scale.set(.37,.232,1);wash.renderOrder=6;
  const signs={};
  for(const key of ['table','window','chair','done']){
    const g=new T.Group();signs[key]=g;glass.add(g);
  }
  mark(signs.table,red,[[-.237,0],[-.147,.079],[-.041,.095],[.11,.027],[.225,.106],[.18,.008],[.23,-.089],[.108,-.015],[-.023,-.083],[-.16,-.054]]);
  mark(signs.table,blue,new T.CircleGeometry(.018,12),-.139,.019,.002).renderOrder=8;
  for(const side of [-1,1]){
    const curtain=mark(signs.window,blue,[[.041,.143],[.184,.143],[.16,-.143],[.082,-.15],[.137,-.028],[.091,.034]]);
    curtain.scale.x=side;
  }
  mark(signs.window,gold,new T.CircleGeometry(.053,20),0,.045);
  mark(signs.chair,blue,[[-.14,.035],[-.102,.031],[-.119,.122],[-.068,.157],[.089,.144],[.119,.112],[.098,.026],[.152,.042],[.126,-.138],[.099,-.14],[.089,-.075],[-.096,-.073],[-.103,-.147],[-.134,-.14]]);
  mark(signs.chair,paper,[[-.084,-.026],[-.021,-.006],[.091,-.021],[.086,-.048],[-.081,-.045]],0,0,.002).renderOrder=8;
  mark(signs.done,blue,[[-.024,.148],[.024,.152],[.019,.007],[.088,.043],[0,-.065],[-.09,.031],[-.017,.006]]);
  mark(signs.done,blue,new T.RingGeometry(.83,1,32,1,2.34,4.75),0,-.068).scale.set(.192,.062,1);
  return {glass,signs};
}

export function stillLife(set,score,reduced,recall){
  const {book,lemons,instrument,mirror}=set;
  for(const name of ['book','lemons','instrument','mirror','vaseAnchor','geranium'])set[name].userData.action=name;
  // The fruit and pages can be only a few pixels tall in portrait. Catch touches
  // between the lemons and along the spine.
  const hitPaint=new T.MeshBasicMaterial({visible:false});
  for(const [root,width,height] of [[lemons,.39,.173],[book,.46,.13]]){
    const pad=new T.Mesh(new T.BoxGeometry(width,height,.214),hitPaint);
    pad.position.y=height/2;root.add(pad);
  }
  const stems=[set.vaseAnchor,set.geranium].map(root=>({root,y:root.rotation.y,age:2}));
  const {glass,signs}=mirrorClues(mirror);
  const stage=document.getElementById('stage');
  // Fold up a paper tab from the near edge of the sloping left page.
  const spine=new T.Group(),page=new T.Group();
  book.add(spine);spine.add(page);spine.position.set(-.018,.022,.016);spine.rotation.x=.175;
  mark(page,paper,[[0,0],[-.195,.002],[-.206,.148],[-.175,.173],[0,.169]]).rotation.x=-Math.PI/2;
  const ears=new T.Group();page.add(ears);ears.position.set(-.109,.003,-.019);ears.rotation.x=-Math.PI/2;
  for(const side of [-1,1]){
    const ear=mark(ears,blue,[[0,0],[-.019,.036],[-.018,.094],[-.006,.129],[.013,.115],[.024,.063],[.012,.014]],side*.009);
    ear.scale.x=side;ear.renderOrder=8;
  }
  const rest=lemons.rotation.y,lean=instrument.rotation.z;
  const tune=[69,74,77,76,74,72,69,62];
  let note=0,pluck,turn,flip,glint;
  function reset(){
    pluck=turn=flip=glint=3;note=0;
    for(const p of stems){p.age=2;p.root.rotation.y=p.y;}
    lemons.rotation.y=rest;instrument.rotation.z=lean;page.visible=glass.visible=false;
  }
  function play(name){
    if(name==='vaseAnchor'||name==='geranium'){
      const white=name==='vaseAnchor';
      stems[white?0:1].age=0;
      score.note(white?76:72,.36);score.note(white?81:79,.41,.18);
    }else if(name==='instrument'&&pluck>.085){
      if(pluck>2)note=0;
      score.note(tune[note],.48);note=(note+1)%tune.length;pluck=0;
    }else if(name==='lemons'&&turn>1.25){
      turn=0;score.note(62,.26);score.note(69,.26,.32);score.note(74,.39,.64);
    }else if(name==='book'&&flip>1.4){
      flip=0;score.note(74,.19);score.note(81,.23,.32);
    }else if(name==='mirror'&&glint>.5){
      const clue=recall();glint=0;
      for(const key in signs)signs[key].visible=key===clue;
    }
    step(0);
  }
  function step(dt){
    const still=reduced.matches;
    pluck+=dt;turn+=dt;flip+=dt;glint+=dt;
    for(const p of stems){
      if(p.age>=1.6)continue;
      p.age+=dt;
      p.root.rotation.y=p.y+(p.age<1.6?Math.sin(p.age*7)*(1-p.age/1.6)*(still?.07:.51):0);
    }
    instrument.rotation.z=lean+(pluck<.43?Math.sin(pluck*27)*(1-pluck/.43)*(still?.008:.038):0);
    const swing=turn<1.25?Math.sin(Math.PI*turn/.32)*Math.sin(Math.PI*turn/1.25):0;
    lemons.rotation.y=rest+(still?.06:.34)*swing;
    page.visible=flip<1.4&&stage.dataset.beats!=='2'&&stage.dataset.rabbit!=='sketchbook';
    if(page.visible){
      page.rotation.x=still?0:.99*smooth(flip,0,.4)*(1-smooth(flip,.93,1.4));
      const beat=(flip-.27)%.32;
      ears.children[0].rotation.z=.36+(still||flip<.27||flip>.91?0:.31*Math.sin(Math.PI*beat/.32));
      ears.children[1].rotation.z=-.32;
    }
    glass.visible=glint<2.8;
    if(glass.visible){
      const opacity=1-smooth(glint,2.21,2.8);
      glass.scale.setScalar(still?.84:.62+.22*smooth(glint,0,.32));
      glass.traverse(node=>{if(node.isMesh)node.material.opacity=opacity*(node.renderOrder===6?.58:.94);});
    }
  }
  reset();
  return {play,step,reset};
}
