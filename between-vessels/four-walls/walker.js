"use strict";

// The body lives in the gallery frame (+X right, -Z forwards); only the eye
// and its target need the courtyard rotation applied.
function galleryWalker(room){
  const radius=.205, height=1.74, eye=room.stand.y-room.entry, step=.215;
  const floor=room.solids, joined=floor.concat(room.bridge);
  const p={x:0,y:0,z:0,yaw:0,pitch:0,grounded:true};
  const clamp=(v,lo,hi)=>Math.max(lo,Math.min(v,hi));
  const station=room.station;
  let speedX,speedZ,velocity,buffer,grace,lift;
  function reset(byLens=false){
    Object.assign(p,{x:0,y:room.entry,z:station.z+(byLens?0:3.90),
      yaw:0,pitch:byLens?-.127:-.122,grounded:true});
    stop();
    velocity=lift=0;
    grace=.10;
  }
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
    return x+radius>b.left && x-radius<b.right && z+radius>b.back && z-radius<b.front;
  }
  function move(axis,delta,boxes){
    if(!delta)return;
    const x=axis==="x"?p.x+delta:p.x;
    const z=axis==="z"?p.z+delta:p.z;
    let top=p.y;
    for(const b of boxes){
      if(b.top<=top+.00001||b.bottom>=p.y+height||!overlaps(b,x,z))continue;
      if(!p.grounded||b.top>p.y+step)return;
      top=b.top;
    }
    if(top>p.y){
      for(const b of boxes){
        if(b.bottom>=p.y+height&&b.bottom<top+height&&overlaps(b,x,z))return;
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
    let support=-Infinity,roof=Infinity;
    for(const b of boxes){
      if(!overlaps(b,p.x,p.z))continue;
      if(b.top<=p.y+.00001)support=Math.max(support,b.top);
      if(b.bottom>=p.y+height-.00001)roof=Math.min(roof,b.bottom-height);
    }
    if(velocity<=0&&(next<=support||(p.grounded&&p.y-support<=step))){
      if(p.grounded)lift+=p.y-support;
      p.y=support;
      velocity=0;
      p.grounded=true;
    }else{
      p.grounded=false;
      p.y=Math.min(next,roof);
      if(next>roof)velocity=0;
    }
    lift=clamp(lift*Math.exp(-dt*19),-.28,.28);
    if(Math.abs(lift)<.0002)lift=0;
  }
  function update(dt,right,forward,sprint,open){
    const norm=Math.max(1,Math.hypot(right,forward));
    const speed=(sprint?5.65:3.62)/norm;
    const s=Math.sin(p.yaw),c=Math.cos(p.yaw);
    const blend=1-Math.exp(-(p.grounded?24:9)*dt);
    speedX+=((c*right+s*forward)*speed-speedX)*blend;
    speedZ+=((s*right-c*forward)*speed-speedZ)*blend;
    if(Math.abs(speedX)<.001)speedX=0;
    if(Math.abs(speedZ)<.001)speedZ=0;
    if(!speedX&&!speedZ&&!buffer&&p.grounded&&!lift)return false;
    const n=Math.max(1,Math.ceil(dt*100));
    for(let i=0;i<n;i++)integrate(dt/n,open?joined:floor);
    if(p.y<-2.8){reset(true);return "fell";}
    return true;
  }
  function nearCamera(){
    return p.grounded&&Math.abs(p.y-room.entry)<.24&&Math.hypot(p.x-station.x,p.z-station.z)<4.35;
  }
  function arrived(){
    return p.grounded&&Math.abs(p.x)<2.35&&Math.abs(p.z)<2.03&&p.y>=room.landing-.002;
  }
  reset();
  return {p,reset,stop,turn,camera,update,nearCamera,arrived,jump(){buffer=.14;}};
}
