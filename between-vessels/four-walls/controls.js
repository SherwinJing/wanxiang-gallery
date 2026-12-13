"use strict";
function cameraControls(canvas,actions){
  const keys=new Set();
  const stick=document.getElementById("stick"),handle=stick.firstElementChild;
  const roaming=()=>actions.phase()==="roaming"||actions.phase()==="crossing";
  const locked=()=>document.pointerLockElement===canvas;
  let drag,thumb,stickX=0,stickZ=0,acquired=0;
  function unlock(){
    if(locked())document.exitPointerLock();
  }
  function lock(){
    if(!roaming())return;
    if(locked()){unlock();return;}
    // Pointer lock is optional. A drag always works without this browser feature.
    try{canvas.requestPointerLock?.()?.catch?.(()=>{});}catch{}
  }
  document.addEventListener("pointerlockchange",()=>{
    clear();
    acquired=performance.now();
    if(locked()&&!roaming())unlock();
    document.body.classList.toggle("captured",locked());
  });
  document.addEventListener("mousemove",e=>{
    if(!locked()||!roaming())return;
    const dist=Math.hypot(e.movementX,e.movementY);
    if(dist>600||performance.now()-acquired<100&&dist>90)return;
    actions.look(e.movementX*.00235,e.movementY*.00235);
  });
  function unstick(){
    const id=thumb;
    thumb=null;
    if(id!=null&&stick.hasPointerCapture(id))stick.releasePointerCapture(id);
    stickX=stickZ=0;
    handle.style.transform="";
  }
  function steer(e){
    if(e.pointerId!==thumb)return;
    const r=stick.getBoundingClientRect();
    const x=e.clientX-r.left-r.width/2,z=e.clientY-r.top-r.height/2;
    const reach=r.width*.34,div=Math.max(reach,Math.hypot(x,z));
    stickX=x/div;stickZ=z/div;
    if(Math.hypot(stickX,stickZ)<.12)stickX=stickZ=0;
    handle.style.transform="translate("+stickX*reach+"px,"+stickZ*reach+"px)";
  }
  stick.onpointerdown=e=>{
    if(!roaming()||thumb!=null)return;
    e.preventDefault();
    thumb=e.pointerId;
    stick.setPointerCapture(thumb);
    steer(e);
  };
  stick.onpointermove=steer;
  stick.onpointerup=stick.onpointercancel=stick.onlostpointercapture=e=>{
    if(e.pointerId===thumb)unstick();
  };
  const jump=document.getElementById("jump");
  jump.onpointerdown=e=>{
    if(!roaming()||e.button!==0)return;
    e.preventDefault();
    actions.jump();
  };
  jump.onclick=e=>{if(e.detail===0&&roaming())actions.jump();};
  document.getElementById("lock").onclick=()=>{canvas.focus();lock();};
  function release(){
    if(drag && canvas.hasPointerCapture(drag.id))canvas.releasePointerCapture(drag.id);
    drag=null;
  }
  function clear(){keys.clear();release();unstick();actions.stop();}
  canvas.addEventListener("contextmenu",e=>e.preventDefault());
  canvas.onpointerdown=e=>{
    if(drag || (e.button!==0 && e.button!==2))return;
    canvas.focus({preventScroll:true});
    if(locked()){
      if(e.button===0)actions.tap(innerWidth/2,innerHeight/2,true);
      return;
    }
    canvas.setPointerCapture(e.pointerId);
    const box=document.getElementById('meter').getBoundingClientRect();
    const onMeter=box.width>0 && e.clientX>=box.left && e.clientX<=box.right && e.clientY>=box.top && e.clientY<=box.bottom;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false,button:e.button,phase:actions.phase(),
      divisor:onMeter?box.width-4:undefined};
  };
  function move(e){
    if(!drag||drag.id!==e.pointerId||drag.phase!==actions.phase())return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(!drag.moved && Math.hypot(dx,dy)<(drag.divisor?1:e.pointerType==='touch'?6:3))return;
    drag.moved=true;drag.x=e.clientX;drag.y=e.clientY;
    if(roaming()){
      const gain=e.pointerType==="touch"? .00535:.00365;
      actions.look(dx*gain,dy*gain);
    }else if(dx||dy)actions.pan(dx,dy,drag.divisor);
  }
  canvas.onpointermove=move;
  canvas.onpointerup=e=>{
    if(drag?.id!==e.pointerId)return;
    move(e);
    const click=!drag.moved&&drag.button===0&&actions.phase()===drag.phase;
    release();
    if(click){
      const used=actions.tap(e.clientX,e.clientY,false);
      if(!used&&roaming()&&e.pointerType==="mouse")lock();
    }
    else actions.release();
  };
  canvas.onlostpointercapture=canvas.onpointercancel=e=>{
    if(drag?.id===e.pointerId)release();
  };
  const held=new Set(["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","KeyA","KeyD","KeyW","KeyS","ShiftLeft","ShiftRight"]);
  window.addEventListener('keydown',e=>{
    if(e.metaKey||e.altKey||e.ctrlKey||e.isComposing)return;
    if(e.code==='Escape'&&actions.closeProof())return;
    if(e.target.closest?.("a,button")&&['Enter','Space'].includes(e.code))return;
    if(held.has(e.code)){e.preventDefault();keys.add(e.code);return;}
    if(e.repeat)return;
    if(roaming()){
      if(e.code==="Space"){e.preventDefault();actions.jump();return;}
      if(e.code==="KeyL"){lock();return;}
      if(["Enter","KeyF","KeyE"].includes(e.code)){e.preventDefault();actions.interact();return;}
      if(e.code==="Escape"){unlock();return;}
    }
    switch(e.code){
      case 'Enter':case 'Space':e.preventDefault();actions.shoot();break;
      case 'KeyE':actions.turn(1);break;
      case 'KeyQ':actions.turn(-1);break;
      case 'KeyR':case 'Backspace':e.preventDefault();actions.undo();break;
      case 'Escape':actions.lower();break;
    }
  });
  window.addEventListener('keyup',e=>{
    if(keys.delete(e.code)&&!keys.size)actions.release();
  });
  canvas.onwheel=e=>{
    if(actions.phase()!=='placing' || Math.abs(e.deltaY)<1)return;
    e.preventDefault();
    if(!canvas.lastTurn||performance.now()-canvas.lastTurn>300){
      actions.turn(Math.sign(e.deltaY));canvas.lastTurn=performance.now();
    }
  };
  window.addEventListener('blur',clear);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)clear()});
  const down=(a,b)=>Number(keys.has(a)||keys.has(b));
  return {clear,unlock,step(dt){
    const x=down('KeyD','ArrowRight')-down('KeyA','ArrowLeft');
    const y=down('KeyS','ArrowDown')-down('KeyW','ArrowUp');
    if(roaming()){
      const spin=Number(keys.has("ArrowRight"))-Number(keys.has("ArrowLeft"));
      if(spin)actions.look(spin*dt*1.64,0);
      const strafe=Number(keys.has("KeyD"))-Number(keys.has("KeyA"));
      actions.walk(dt,strafe+stickX,-y-stickZ,down("ShiftLeft","ShiftRight"));
      return;
    }
    if(x||y){
      const delta=.31*Math.min(innerWidth,innerHeight)*dt;
      actions.pan(x*delta,y*delta);
    }
  }};
}
