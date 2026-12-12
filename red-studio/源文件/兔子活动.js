import * as T from '../vendor/three.module.min.js';

// Connections follow the free strips of carpet around the chair and the blue table.
export function rabbitMovement(actor, furniture, stage, reduced){
  const seat=new T.Vector3(.055,.76,.435);
  const front=new T.Vector3(.055,0,1.16);
  const floor={
    carpet:new T.Vector3(.27,.041,.30), edge:new T.Vector3(-.10,.041,-.64),
    pass:new T.Vector3(-.19,.041,-.12), window:new T.Vector3(-.48,.041,-1.32)
  };
  const studioPath={
    aisle:new T.Vector3(.14,.041,1.64), tableFoot:new T.Vector3(.08,.041,2.80),
    sketchbook:furniture.book.localToWorld(new T.Vector3(0,.075,0))
  };
  const links={seat:['step'],step:['seat','carpet','pass'],carpet:['step','edge','aisle'],edge:['carpet'],
    pass:['step','window'],window:['pass'],aisle:['carpet','tableFoot'],tableFoot:['aisle','sketchbook'],sketchbook:['tableFoot']};
  const bookFacing=-.48;
  const turnTo=yaw=>Math.atan2(Math.sin(yaw-actor.rotation.y),Math.cos(yaw-actor.rotation.y));
  let current='seat',goal='seat',hop=null,rest=0,excursion=0;
  const excursions=['edge','window','carpet'];
  const stops=['carpet','window','seat'];
  let guideIndex=-1,listenAge=0;
  function cancelGuide(){
    guideIndex=-1;listenAge=0;delete stage.dataset.roomGuide;
  }
  function nextGuideStop(){
    goal=stops[++guideIndex];rest=0;listenAge=0;
    stage.dataset.roomGuide='to-'+goal;
  }
  function guide(){
    if(guideIndex<0)nextGuideStop();
  }
  const position=name=>{
    if(name==='seat')return furniture.chair.localToWorld(seat.clone());
    if(name==='step'){
      const p=furniture.chair.localToWorld(front.clone());p.y=.041;return p;
    }
    return (floor[name]??studioPath[name]).clone();
  };
  function reset(){
    cancelGuide();
    current=goal='seat';hop=null;rest=5.5;excursion=0;
    furniture.chair.add(actor);actor.position.copy(seat);actor.rotation.set(0,0,0);actor.scale.setScalar(1);
    stage.dataset.rabbit='seat';
  }
  function nextStop(){
    const queue=[[current]],seen=new Set([current]);
    for(const path of queue){
      for(const next of links[path.at(-1)]){
        if(seen.has(next))continue;
        if(next===goal)return path[1]??next;
        seen.add(next);queue.push([...path,next]);
      }
    }
    return current;
  }
  function call(point){
    cancelGuide();
    goal=point?Object.keys(floor).reduce((a,b)=>point.distanceToSquared(floor[a])<point.distanceToSquared(floor[b])?a:b):excursions[excursion++%excursions.length];
    if(!point&&goal===current&&!hop)goal=current==='edge'?'carpet':'edge';
    rest=point&&goal===current&&!hop?3:0;
  }
  function recall(){cancelGuide();goal='seat';rest=0;}
  function visitBook(){cancelGuide();goal='sketchbook';rest=current==='sketchbook'&&!hop?3:0;}
  function leaveBook(){if(goal==='sketchbook')recall();}
  function step(dt,lit,player){
    if(!hop){
      if(guideIndex>=0&&current===goal){
        if(current==='seat'){
          cancelGuide();stage.dataset.roomGuide='arrived-seat';rest=6.4;
        }else{
          const waiting='wait-'+current;
          if(stage.dataset.roomGuide!==waiting)stage.dataset.roomGuide=waiting;
          const dx=player.x-actor.position.x,dz=player.z-actor.position.z;
          const turn=turnTo(Math.atan2(dz,-dx));
          actor.rotation.y+=turn*(reduced.matches?1:1-Math.exp(-dt*6));
          if(Math.abs(turn)<.35||listenAge>0)listenAge+=dt;
          if(listenAge>1.26&&Math.hypot(dx,dz)<.85)nextGuideStop();
        }
        return;
      }
      rest-=dt;
      if(rest>0){
        if(current!=='seat'&&current===goal){
          const onBook=current==='sketchbook';
          const turn=turnTo(onBook?bookFacing:-.18);
          actor.rotation.y+=turn*(onBook&&reduced.matches?1:1-Math.exp(-dt*(onBook?6:3.6)));
        }
        return;
      }
      if(current===goal){
        if(current==='seat'){
          if(lit||reduced.matches)return;
          call();
        }else recall();
      }
      const next=nextStop(),from=actor.getWorldPosition(new T.Vector3());
      furniture.room.attach(actor);
      const to=position(next),length=from.distanceTo(to);
      const strides=reduced.matches||Math.abs(to.y-from.y)>.15?1:Math.max(1,Math.ceil(length/.88));
      const strideDuration=reduced.matches?.24:Math.min(.79,.46+length/strides*.18);
      hop={next,from,yaw:actor.rotation.y,duration:strideDuration*strides,strides,age:0,phase:0};
      stage.dataset.rabbit='hopping';
    }
    hop.age+=dt;
    const t=Math.min(1,hop.age/hop.duration),to=position(hop.next);
    const stride=Math.min(hop.strides-1,Math.floor(t*hop.strides));
    hop.phase=t*hop.strides-stride;
    const fly=T.MathUtils.clamp((hop.phase-.12)/.76,0,1);
    const ease=(stride+fly*fly*(3-2*fly))/hop.strides;
    const yaw=hop.next==='seat'?furniture.chair.rotation.y:Math.atan2(to.z-hop.from.z,hop.from.x-to.x);
    actor.rotation.y=hop.yaw+Math.atan2(Math.sin(yaw-hop.yaw),Math.cos(yaw-hop.yaw))*Math.min(1,t*3.4);
    actor.position.lerpVectors(hop.from,to,ease);
    // Clear the front lip of the tabletop on the way up and down.
    const tableHop=hop.next==='sketchbook'||current==='sketchbook';
    // Bound carries the jump on level ground. Add only the clearance required by furniture.
    if(tableHop||Math.abs(to.y-hop.from.y)>.15)
      actor.position.y+=Math.sin(fly*Math.PI)*(tableHop?.46:.18);
    if(t<1)return;
    current=hop.next;hop=null;actor.scale.setScalar(1);stage.dataset.rabbit=current;
    if(current==='seat'){
      furniture.chair.add(actor);actor.position.copy(seat);actor.rotation.set(0,0,0);
    }
    rest=current===goal?(current==='seat'?6.4:3.0):.08;
  }
  function guideCue(){
    if(guideIndex<0||hop||current!==goal||current==='seat')return null;
    const t=listenAge%2.64;
    if(t>=.15&&t<.42)return Math.sin((t-.15)/.27*Math.PI);
    if(t>=.56&&t<.84)return .86*Math.sin((t-.56)/.28*Math.PI);
    return 0;
  }
  return {reset,call,guide,guideCue,recall,visitBook,leaveBook,step,motion:()=>hop?.phase??null,
    listening:()=>current==='sketchbook'&&!hop&&Math.abs(turnTo(bookFacing))<.12,
    atSeat:()=>current==='seat'&&!hop&&goal==='seat'};
}
