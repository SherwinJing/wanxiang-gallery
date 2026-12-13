"use strict";

// A print is a group of oriented treads in the original courtyard. Its
// meshes, pick targets and collision boxes have the same lifetime.
function makeTerrain(scene,room){
  const T=THREE,{clamp,lerp}=T.MathUtils;
  const root=new T.Group();
  root.name="Exposures";
  root.rotation.y=room.angle;
  scene.add(root);
  const history=[],solids=room.solids.slice(),cube=new T.BoxGeometry();
  const picker=new T.Raycaster(),up=new T.Vector3(0,1,0);
  const objects=[room.stone,room.impression,root];
  const local=v=>v.clone().applyAxisAngle(up,-room.angle);
  const solved=()=>history.some(h=>h.solution);
  function aim(eye){
    scene.updateMatrixWorld(true);
    eye.updateMatrixWorld();
    picker.setFromCamera(new T.Vector2(),eye);
    const hit=picker.intersectObjects(objects,true).find(h=>
      h.object.isMesh&&h.object.visible&&!h.object.material.transparent);
    const point=local(hit?hit.point:picker.ray.at(12,new T.Vector3()));
    const direction=local(picker.ray.direction);
    const yaw=Math.atan2(direction.x,-direction.z);
    return {point,yaw,hit:!!hit};
  }
  function aligned(eye,measurement=room.measure(eye)){
    if(solved()||!measurement.registered)return false;
    // Check the actual line of sight as well. A stair made in an earlier
    // exposure can obscure a fragment even from an otherwise valid angle.
    if(history.length){
      root.updateMatrixWorld(true);
      for(const [x,y] of [[-1.18,3.72],[-.58,3.26],[-1,1.66],[-.56,.85],[.85,.68]]){
        const point=new T.Vector3(x,1.12+y,.12);
        const ray=point.sub(eye.position);
        picker.set(eye.position,ray.clone().normalize());
        if(picker.intersectObject(root,true).some(h=>h.distance<ray.length()-.18))return false;
      }
    }
    return true;
  }

  // The image is read bottom-to-top along the shot. Saturation selects the
  // paint, while luminance and coverage change the height and width of ledges.
  function palette(canvas){
    const {width:w,height:h}=canvas;
    const pixels=canvas.getContext("2d").getImageData(0,0,w,h).data;
    return (x,y,width,height)=>{
      let light=0;
      const votes={white:0,black:0,red:0,blue:0,yellow:0};
      for(let i=0;i<10;i++)for(let j=0;j<10;j++){
        const u=clamp(Math.floor((x+(i+.5)*width/10)*w),0,w-1);
        const v=clamp(Math.floor((y+(j+.5)*height/10)*h),0,h-1);
        const k=(v*w+u)*4,r=pixels[k],g=pixels[k+1],b=pixels[k+2];
        const c=b>r+36&&b>g+20?"blue":r>g*1.65&&r>b+50?"red":
          r>b+81&&g>b+45?"yellow":Math.max(r,g,b)<83?"black":"white";
        votes[c]+=c==="white"?1:2.35;
        light+=(r*.3+g*.59+b*.11)/25500;
      }
      const color=Object.keys(votes).reduce((a,b)=>votes[b]>votes[a]?b:a);
      return {color,light,coverage:votes[color]/(color==="white"?100:235)};
    };
  }

  function add(player,shot){
    const solution=aligned(shot.eye,shot);
    const {point,yaw,hit}=aim(shot.eye);
    const ox=player.x,oz=player.z,base=player.y;
    // A registered exposure joins the front lip of the rabbit plinth. All
    // other exposures follow the optical axis to the first surface it meets.
    const target=solution?new T.Vector3(0,room.landing,room.end):point.clone();
    const angle=solution?Math.atan2(target.x-ox,oz-target.z):yaw;
    const cos=Math.cos(angle),sin=Math.sin(angle);
    const distance=Math.hypot(target.x-ox,target.z-oz);
    const length=clamp(distance,.24,44);
    const start=Math.min(.36,length*.5);
    const run=length-start;
    const sample=palette(shot.canvas);
    const print=new T.Group(),batches=new Map(),boxes=[];
    print.name="Exposure "+(history.length+1);
    print.position.set(ox,0,oz);
    print.rotation.y=-angle;
    const thin=.155;
    const seed=history.length%11;
    function block(color,u,y,d,w,h,l){
      if(!batches.has(color))batches.set(color,[]);
      batches.get(color).push({u,y,d,w,h,l});
    }
    function tread(color,u,top,d,width,depth){
      block(color,u,top-thin/2,d,width,thin,depth);
      boxes.push({print:true,cos,sin,x:ox+u*cos+d*sin,z:oz+u*sin-d*cos,
        width,depth,top,bottom:top-thin});
    }
    // A near-vertical shot makes a balcony at the hit surface. Limit step
    // height to what the body can climb and leave room below ceiling beams.
    let desired=clamp(hit||solution?target.y:base+1.55,-1.25,7.7);
    if(!solution){
      // Prefer a nearby top edge when aiming just below its rim.
      for(const b of room.solids){
        if(target.x<b.left-.08||target.x>b.right+.08||
           target.z<b.back-.08||target.z>b.front+.08)continue;
        if(b.top>=target.y-.03&&b.top<target.y+.57)desired=b.top;
      }
    }
    const rise=clamp(desired-base,-run*.45,run*.45);
    const count=Math.max(1,Math.ceil(run/.81),Math.ceil(Math.abs(rise)/.16));
    const stride=run/count;
    const top=[];
    for(let i=0;i<count;i++){
      const d=start+(i+.5)*stride, z=oz-d*cos,x=ox+d*sin;
      const t=(i+1)/count;
      let level=base+rise*t;
      // Do not sink a descending ramp into the takeoff floor.
      for(const b of room.solids){
        if(x<b.left||x>b.right||z<b.back||z>b.front)continue;
        if(b.top<=base+.19&&b.top>level)level=b.top;
      }
      if(solution)level=lerp(base,room.landing,clamp((room.front-z)/(room.front-room.end),0,1));
      top.push(level+.023+seed*.0017);
    }
    top[0]=clamp(top[0],base-.165,base+.18);
    for(let i=1;i<count;i++)top[i]=clamp(top[i],top[i-1]-.177,top[i-1]+.177);
    const accents=["red","yellow","blue"];
    const padSpan=Math.min(run,Math.max(1.45,Math.min(3.55,run*.30)));
    const padRows=Math.max(1,Math.ceil(padSpan/stride));
    const firstPad=count-padRows;
    for(let i=0;i<count;i++){
      const d=start+(i+.5)*stride,level=top[i];
      const v=1-(i+1)/count;
      const middle=sample(.32,v,.36,1/count);
      const width=1.65+.31*middle.light;
      const depth=stride+.002;
      const color=middle.color==="black"?"stone":middle.color;
      tread(color,0,level,d,width,depth);
      if(solution)for(const s of [-1,1])block("black",s*.684,level+.004,d,.05,.008,depth);
      else if(i%3===1)block("black",0,level+.004,d-stride*.44,width,.008,.045);
      block("black",0,level-.115,d-stride*.5+.018,width+.006,.068,.045);
      if((solution&&i%4===2)||i===count-1){
        const accent=accents[(Math.floor(i/4)+seed)%3];
        block(accent,0,level+.007,d,1.32,.012,Math.min(.22,stride*.52));
      }
      // Different parts of the frame become adjoining terraces. Keep the
      // central lane unobstructed, even if a high-contrast ledge needs a jump.
      for(const s of [-1,1]){
        // Unfold the full image into a wider raised mosaic at the actual
        // hit. Its inner tiles stay low enough to walk to from the spine.
        if(!solution&&i>=firstPad){
          const row=count-1-i;
          let edge=width/2;
          for(let j=0;j<3;j++){
            const u=s<0?(2-j)/6:(3+j)/6;
            const patch=sample(u,row/padRows,1/6,1/padRows);
            const extent=.66+.59*patch.coverage;
            const h={red:.79,blue:.57,yellow:.34,white:.08,black:.18}[patch.color];
            const y=level+(j===0?Math.min(.14,h):h+.20*(1-patch.light));
            tread(patch.color,s*(edge+extent/2),y,d,extent,depth-.003);
            block("black",s*(edge+.026),y+.005,d,.052,.008,depth);
            if(j===2)block(accents[(row+(s>0?1:0))%3],s*(edge+extent-.06),y+.007,d,.10,.009,depth);
            edge+=extent;
          }
          continue;
        }
        const tile=sample(s<0?0:.68,v,.32,1/count);
        const extra=.22+tile.coverage*.61+(1-tile.light)*.8;
        const bump={white:.02,black:.06,red:.44,blue:.31,yellow:.15}[tile.color];
        const y=level+bump+.08*(1-tile.light);
        const u=s*(width+extra)*.5;
        tread(tile.color,u,y,d,extra,depth-.006);
        block("black",s*(width*.5+.02),y+.004,d,.039,.009,depth);
        // Wider shelves at colour boundaries give the player room to turn,
        // take another picture and branch out from the current walkway.
        if(!solution&&tile.color!=="white"&&tile.coverage>.58){
          const ledge=.65+tile.light*.83;
          const high=y+.17;
          tread("stone",s*(width*.5+extra+ledge*.5),high,d,ledge,depth-.012);
        }
      }
    }
    // If the surface is too close to fit a straight flight, wrap a set
    // of jump shelves around the hit. The highest shelf meets the wall
    // directly under the reticle, with a landing facing back into the room.
    const climb=desired-top[count-1];
    if(!solution&&climb>.22){
      const steps=Math.ceil(climb/.73);
      const turns=[[0,0],[-1.54,0],[-1.54,1.54],[0,1.54],[1.54,1.54],[1.54,0]];
      for(let i=0;i<steps;i++){
        const [u,back]=turns[i%turns.length];
        const y=desired-i*climb/steps;
        const d=length-.74-back;
        const tile=sample(.38+u*.22,i/steps,.24,1/steps);
        tread(tile.color,u,y,d,1.46,1.48);
        block("black",u,y-.10,d-.03,1.49,.064,1.51);
        block(accents[i%3],u,y+.008,d+.55,1.32,.012,.18);
      }
    }
    // Group by pigment so a long print costs at most one draw call per paint.
    const parts=[];
    const matrix=new T.Matrix4();
    for(const [color,items] of batches){
      const mesh=new T.InstancedMesh(cube,room.paint[color],items.length);
      // Reveal the far terrace under the reticle and the foothold first.
      // Keep the active instances sorted so a reveal costs just a count change.
      const when=d=>clamp(Math.min((d-1.55)/run,(length-d-padSpan)/run)*2.25,0,1);
      items.sort((a,b)=>when(a.d)-when(b.d));
      mesh.userData.when=items.map(item=>when(item.d));
      items.forEach(({u,y,d,w,h,l},index)=>{
        mesh.setMatrixAt(index,matrix.makeScale(w,h,l).setPosition(u,y,-d));
      });
      mesh.computeBoundingSphere();
      mesh.castShadow=mesh.receiveShadow=true;
      print.add(mesh);
      parts.push(mesh);
    }
    root.add(print);
    const layer={print,parts,boxes,solution,hit,target,origin:{x:ox,y:base,z:oz},angle};
    history.push(layer);
    solids.push(...boxes);
    if(solution)room.arrange(1);
    root.updateMatrixWorld(true);
    room.relight();
    return layer;
  }
  function reveal(t){
    const layer=history[history.length-1];
    if(!layer)return;
    for(const mesh of layer.parts){
      const order=mesh.userData.when;
      const next=order.findIndex(at=>at>t);
      mesh.count=next===-1?order.length:next;
    }
    room.relight();
  }
  function undo(){
    const layer=history.pop();
    if(!layer)return;
    root.remove(layer.print);
    for(const mesh of layer.parts)mesh.dispose();
    solids.length-=layer.boxes.length;
    if(layer.solution)room.arrange(0);
    room.relight();
  }
  function clear(){
    while(history.length)undo();
  }
  function arrived(p){
    return solved()&&p.grounded&&Math.abs(p.x)<2.38&&Math.abs(p.z)<2.08&&
      p.y>=room.landing-.01&&p.y<room.landing+1.18;
  }
  return {add,undo,clear,reveal,aligned,aim,solids,arrived,solved,get count(){return history.length;}};
}
