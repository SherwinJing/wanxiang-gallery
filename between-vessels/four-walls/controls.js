"use strict";
function cameraControls(canvas,actions){
  const keys=new Set();
  let drag;
  function release(){
    if(drag && canvas.hasPointerCapture(drag.id))canvas.releasePointerCapture(drag.id);
    drag=null;
  }
  function clear(){keys.clear();release();}
  canvas.addEventListener("contextmenu",e=>e.preventDefault());
  canvas.onpointerdown=e=>{
    if(drag || (e.button!==0 && e.button!==2))return;
    canvas.focus({preventScroll:true});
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
    if(dx||dy)actions.pan(dx,dy,drag.divisor);
  }
  canvas.onpointermove=move;
  canvas.onpointerup=e=>{
    if(drag?.id!==e.pointerId)return;
    move(e);
    const click=!drag.moved&&drag.button===0&&actions.phase()===drag.phase;
    release();
    if(click)actions.tap();
    else actions.release();
  };
  canvas.onlostpointercapture=canvas.onpointercancel=e=>{
    if(drag?.id===e.pointerId)release();
  };
  const held=new Set(["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","KeyA","KeyD","KeyW","KeyS"]);
  window.addEventListener('keydown',e=>{
    if(e.metaKey||e.altKey||e.ctrlKey||e.isComposing)return;
    if(e.code==='Escape'&&actions.closeProof())return;
    if(e.target.closest?.("a,button")&&['Enter','Space'].includes(e.code))return;
    if(held.has(e.code)){e.preventDefault();keys.add(e.code);return;}
    if(e.repeat)return;
    switch(e.code){
      case 'Enter':case 'Space':e.preventDefault();actions.shoot();break;
      case 'KeyE':actions.turn(1);break;
      case 'KeyQ':actions.turn(-1);break;
      case 'KeyR':case 'Backspace':e.preventDefault();actions.undo();break;
      case 'Escape':actions.undo();break;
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
  return {clear,step(dt){
    const x=down('KeyD','ArrowRight')-down('KeyA','ArrowLeft');
    const y=down('KeyS','ArrowDown')-down('KeyW','ArrowUp');
    if(actions.phase()==='crossing'){actions.walk(-y,x,dt);return;}
    if(x||y){
      const delta=.31*Math.min(innerWidth,innerHeight)*dt;
      actions.pan(x*delta,y*delta);
    }
  }};
}
