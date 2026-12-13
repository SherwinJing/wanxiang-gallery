"use strict";

// The body lives in the gallery frame (+X right, -Z forwards); only the eye
// and its target need the courtyard rotation applied.
function galleryWalker(room){
  const radius=.205, height=1.74, eye=room.stand.y-room.entry, step=.215;

  const startZ=Math.hypot(room.stand.x,room.stand.z)+3.90;
  const p={};
  const clamp=(v,lo,hi)=>Math.max(lo,Math.min(v,hi));
  let speedX,speedZ,velocity,buffer,grace,lift,dirty;
  function reset(_restart=false,z=startZ){
    Object.assign(p,{x:0,y:room.entry,z,yaw:0,pitch:-.035,grounded:true,onPrint:false});
    stop();
    velocity=lift=0;
    grace=.10;
    refresh();
  }
  function refresh(){dirty=true;}
  function stop(){speedX=speedZ=buffer=0;}
  function turn(dx,dy){
    p.yaw=(p.yaw+dx)%(Math.PI*2);
    p.pitch=clamp(p.pitch-dy,-1.44,1.44);
  }
  function camera(){
    const at=room.point(p.x,p.y+eye+lift,p.z);
    const cp=Math.cos(p.pitch);
    const direction=room.point(Math.sin(p.yaw)*cp,Math.sin(p.pitch),-Math.cos(p.yaw)*cp);
    return {at,target:at.clone().add(direction)};
  }
  function overlaps(b,x,z){
    if(b.print){
      // Find the closest point on the rotated tread to the player's feet.
      const dx=x-b.x,dz=z-b.z;
      const u=Math.max(0,Math.abs(dx*b.cos+dz*b.sin)-b.width/2);
      const v=Math.max(0,Math.abs(dx*b.sin-dz*b.cos)-b.depth/2);
      return u*u+v*v<radius*radius;
    }
    return x+radius>b.left && x-radius<b.right && z+radius>b.back && z-radius<b.front;
  }
  function move(axis,delta,boxes){
    if(!delta)return;
    const x=axis==="x"?p.x+delta:p.x;
    const z=axis==="z"?p.z+delta:p.z;
    let top=p.y;
    for(const b of boxes){
      if(b.print||b.top<=top+.00001||b.bottom>=p.y+height||!overlaps(b,x,z))continue;
      if(!p.grounded||b.top>p.y+step)return;
      top=b.top;
    }
    if(top>p.y){
      for(const b of boxes){
        if(!b.print&&b.bottom>=p.y+height&&b.bottom<top+height&&overlaps(b,x,z))return;
      }
      lift-=top-p.y;
      p.y=top;
    }
    p[axis]+=delta;
  }
  function integrate(dt,boxes){
    if(p.grounded)grace=.1;
    if(buffer>0&&grace>0){
      velocity=6.68;
      buffer=grace=0;
      p.grounded=false;
    }
    buffer=Math.max(0,buffer-dt);
    grace=Math.max(0,grace-dt);
    move("x",speedX*dt,boxes);
    move("z",speedZ*dt,boxes);
    velocity-=18.9*dt;
    const next=p.y+velocity*dt;
    let support=-Infinity,roof=Infinity,printed=-Infinity,riser=-Infinity;
    for(const b of boxes){
      if(!overlaps(b,p.x,p.z))continue;
      // Prints have no sides or underside. Cross them freely on ascent,
      // land from above, and only step up while already standing.
      if(b.print){
        if(b.top<=p.y+.00001)printed=Math.max(printed,b.top);
        else if(p.grounded&&b.top<=p.y+step)riser=Math.max(riser,b.top);
        continue;
      }
      if(b.top<=p.y+.00001)support=Math.max(support,b.top);
      if(b.bottom>=p.y+height-.00001)roof=Math.min(roof,b.bottom-height);
    }
    if(riser<=roof)printed=Math.max(printed,riser);
    support=Math.max(support,printed);
    if(velocity<=0&&(next<=support||(p.grounded&&p.y-support<=step))){
      if(p.grounded)lift+=p.y-support;
      p.y=support;
      velocity=0;
      p.grounded=true;
      p.onPrint=printed===support;
    }else{
      p.grounded=p.onPrint=false;
      p.y=Math.min(next,roof);
      if(next>roof)velocity=0;
    }
    lift=clamp(lift*Math.exp(-dt*19),-.28,.28);
    if(Math.abs(lift)<.0002)lift=0;
  }
  function update(dt,right,forward,sprint,boxes=room.solids){
    const norm=Math.max(1,Math.hypot(right,forward));
    const speed=(sprint?5.65:3.62)/norm;
    const s=Math.sin(p.yaw),c=Math.cos(p.yaw);
    const blend=1-Math.exp(-(p.grounded?24:9)*dt);
    speedX+=((c*right+s*forward)*speed-speedX)*blend;
    speedZ+=((s*right-c*forward)*speed-speedZ)*blend;
    if(Math.abs(speedX)<.001)speedX=0;
    if(Math.abs(speedZ)<.001)speedZ=0;
    if(!dirty&&!speedX&&!speedZ&&!buffer&&p.grounded&&!lift)return false;
    dirty=false;
    const n=Math.max(1,Math.ceil(dt*100));
    for(let i=0;i<n;i++)integrate(dt/n,boxes);
    if(p.y<-2.8){reset(true);return "fell";}
    return true;
  }
  reset();
  return {p,reset,stop,turn,camera,update,refresh,jump(){buffer=.14;}};
}
