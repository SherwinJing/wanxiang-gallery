"use strict";
(() => {
  const $=id=>document.getElementById(id), body=document.body;
  const embedded=window!==parent && new URLSearchParams(location.search).get("from")==="vessels";
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  const canvas=$("world"), paper=$("paper"), shutter=$("shutter");
  const T=THREE, {clamp,smoothstep}=T.MathUtils;
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:"high-performance"});
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(34,1,.035,130);
  const room=makeCourtyard(scene,renderer);
  const prints=makePrints(renderer,scene,camera,room);
  const walker=galleryWalker(room);
  const input=cameraControls(canvas,{phase:()=>phase,pan,tap,release,shoot,undo,closeProof,
    walk,look,lower,interact,stop:walker.stop,jump:walker.jump});
  const state=body.dataset;
  let phase="waiting", quiet=reduced.matches, muted=false, started=0, last=0;
  let side, span, unit, dirty=true, run=0;
  let space=null;
  let orbit=0, elevation=0;
  const aim={x:.226,y:-.151};
  const origin=room.stand;
  const focusLimit=.039;
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    renderer.setPixelRatio(Math.min(1.75,devicePixelRatio||1,2100/Math.max(w,h)));
    renderer.setSize(w,h,false);
    unit=Math.min(w,h);
    side=Math.min(unit*.85,h*.716,Math.max(unit*.61,(h-126)/1.042));
    span=.254*unit/side;
    camera.aspect=w/h;
    document.documentElement.style.setProperty("--frame",side+"px");
    document.documentElement.style.setProperty("--lip",Math.max(5,side*.021)+"px");
    dirty=true;
  }
  function view(location,look,half,offset=0,lift=0){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    camera.clearViewOffset();
    camera.position.copy(location);
    camera.lookAt(look);
    camera.fov=Math.atan(half*h/unit)*360/Math.PI;
    camera.aspect=w/h;
    if(offset||lift)camera.setViewOffset(w,h,-offset*w,lift*h,w,h);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }
  function viewpoint(){
    return room.point(aim.x*15.5,-aim.y*8.2,0).add(origin);
  }
  function shootingView(){
    view(viewpoint(),room.target,span);
  }
  function free(){return phase==="roaming"||phase==="crossing"||phase==="inside";}
  function setPhase(next,label){
    // Passing through the print must not release the held stick or movement key.
    const threshold=phase==="crossing"&&next==="inside"||phase==="inside"&&next==="crossing";
    if(!threshold)input.clear();
    phase=state.phase=next;
    if(!free())input.unlock();
    if(free())firstPerson();
    room.reveal(next==="playing"||next==="complete",!free());
    started=performance.now();
    dirty=true;
    $("status").textContent=label;
    $("ending").hidden=next!=="complete";
    $("undo").hidden=next!=="crossing"&&next!=="inside";
    if(next==="complete")$("home").focus({preventScroll:true});
    else if(!threshold)canvas.focus({preventScroll:true});
    gauge();
  }
  function gauge(){
    if(phase!=="playing"){state.focus="off";return;}
    state.focus=Math.hypot(aim.x,aim.y)<focusLimit?"locked":"seeking";
    $("pilot").style.left=(50+aim.x*100)+"%";
    $("pilot").style.top=(50+aim.y*100)+"%";
  }
  function pan(dx,dy,divisor=unit){
    if(closeProof())return;
    if(phase==="complete"){
      orbit=clamp(orbit-dx/unit*2.65,-1.35,1.08);
      elevation=clamp(elevation+dy/unit*2.8,-1.12,2.65);
      dirty=true;return;
    }
    if(phase!=="playing")return;
    const a=aim;
    a.x=clamp(a.x+dx/divisor,-.332,.332);
    a.y=clamp(a.y+dy/divisor,-.253,.16);
    if(phase==="playing")dirty=true;
    gauge();
  }
  function release(){
    if(phase!=="playing")return;
    const a=aim;
    if(Math.hypot(a.x,a.y)<focusLimit){
      a.x=a.y=0;
      dirty=true;
    }
    gauge();
  }
  function closeProof(){
    if($("reference").getAttribute("aria-expanded")!=="true")return false;
    $("reference").setAttribute("aria-expanded","false");
    canvas.focus({preventScroll:true});return true;
  }
  function tap(x,y,captured){
    if(closeProof())return true;
    if(free()){
      if(phase!=="roaming"||!walker.nearCamera())return false;
      const c=room.station;
      const lens=room.point(c.x,room.entry+1.36,c.z).project(camera);
      const px=(1+lens.x)*canvas.clientWidth/2,py=(1-lens.y)*canvas.clientHeight/2;
      if(captured||(lens.z<1&&lens.z>0&&Math.hypot(x-px,y-py)<unit*.17)){
        interact();return true;
      }
      return false;
    }
    if(state.focus==="locked")shoot();
    else if(phase==="playing"){
      $("meter").animate([{opacity:.54},{opacity:1}],{duration:quiet?0:310});
    }
  }
  function flash(){
    if(!quiet)$("light").animate([{opacity:.92},{opacity:0}],{duration:360,easing:"ease-out"});
  }
  function clearPrint(){
    space?.dispose();
    space=null;
    paper.hidden=true;
    room.arrange(0);
    state.falls="0";
  }
  function shoot(){
    if(closeProof()||phase!=="playing")return;
    release();
    shootingView();
    const negative=prints.take(side);
    space=buildPhotoSpace(scene,room,negative);
    state.falls="0";
    paper.style.opacity="1";
    paper.style.transform="translate(-50%,-50%)";
    paper.hidden=false;
    walker.reset(true,room.station.z+1);
    walker.p.pitch=.016;
    flash();
    setPhase("developing","Step through the print.");
  }
  function undo(){
    if(!space)return;
    clearPrint();
    walker.reset(true);
    setPhase("playing","Take another photograph.");
    shootingView();
  }
  function reset(){
    closeProof();
    clearPrint();
    run++;
    aim.x=run%2? .226:-.211;
    aim.y=run%2?-.151:.128;
    orbit=elevation=0;
    walker.reset();
    setPhase("roaming","Explore the gallery. Press E by the yellow camera stand.");
    paint();
  }
  function firstPerson(){
    const {at,target}=walker.camera();
    const aspect=canvas.clientWidth/canvas.clientHeight;
    const fov=clamp(62+Math.max(0,1.32-aspect)*30,62,91);
    view(at,target,Math.tan(fov*Math.PI/360)*unit/canvas.clientHeight);
    const p=walker.p,c=room.station;
    const near=String(walker.nearCamera());
    if(state.near!==near)state.near=near;
    if(near==="false"&&phase==="roaming"){
      const angle=Math.atan2(c.x-p.x,p.z-c.z)-p.yaw;
      $("bearing").firstElementChild.style.transform="rotate("+angle+"rad)";
    }
  }
  function look(dx,dy){
    if(!free())return;
    walker.turn(dx,dy);
    dirty=true;
  }
  function interact(){
    if(phase!=="roaming")return;
    if(!walker.nearCamera()){
      const p=walker.p,c=room.station;
      p.yaw=Math.atan2(c.x-p.x,p.z-c.z);
      p.pitch=-.115;
      dirty=true;canvas.focus();return;
    }
    flash();
    setPhase("playing","Frame the rabbit. Escape lowers the camera.");
    shootingView();
  }
  function lower(){
    if(phase!=="playing"&&phase!=="developing")return;
    clearPrint();
    setPhase("roaming","Camera lowered.");
  }
  function walk(dt,right,forward,sprint){
    const inside=phase==="inside";
    const boxes=inside?space.solids:space?.approach;
    const p=walker.p, from=p.z;
    const moved=walker.update(dt,right,forward,sprint,boxes);
    if(!moved)return;
    dirty=true;
    if(moved==="fell"){
      if(inside)walker.reset(true,space.gateZ-.65);
      state.falls=String(Number(state.falls)+1);
      flash();return;
    }
    if(!space)return;
    // Require an actual crossing within the bounds of the photographed plane.
    if(Math.abs(p.x)<2.24&&p.y>=room.entry-.10&&p.y<room.entry+3){
      const through=from>=space.gateZ&&p.z<space.gateZ;
      const back=from<=space.gateZ&&p.z>space.gateZ;
      if((!inside&&through)||(inside&&back)){
        p.z=space.gateZ+(inside ? .16:-.16);
        space.enter(!inside);
        setPhase(inside?"crossing":"inside",inside?"Gallery":"Inside the photograph.");
        return;
      }
    }
    if(inside&&space.arrived(p)){
      flash();
      space.dispose();space=null;
      room.arrange(1);
      setPhase("complete","The End");
      finale();
    }
  }
  function finale(){
    const wide=camera.aspect>1;
    const phi=room.angle+orbit-.085;
    const eye=new T.Vector3(Math.sin(phi)*8.62,3.78+elevation,Math.cos(phi)*8.62);
    view(eye,new T.Vector3(0,3,0),(wide?3.19:3.07)/8.62,wide ? .165:0,wide?0:.118);
  }
  function paint(){
    if(space&&free())space.preview(renderer,camera,walker.p);
    renderer.render(scene,camera);dirty=false;
  }
  function tick(now){
    requestAnimationFrame(tick);
    const dt=clamp((now-last)/1000,0,.1);
    last=now;
    input.step(dt);
    const seconds=Math.max(0,(now-started)/1000);
    if(free()&&dirty)firstPerson();
    if(phase==="playing"&&dirty)shootingView();
    if(phase==="developing"){
      const t=smoothstep(seconds,0,quiet ? .10:.82);
      firstPerson();
      paper.style.transform="translate(-50%,-50%) scale("+(1-.11*t)+")";
      paper.style.opacity=String(1-smoothstep(t,.13,1));
      dirty=true;
      if(t===1){
        paper.hidden=true;
        setPhase("crossing","Walk through the photograph. R to retake.");
      }
    }else if(phase==="complete"&&dirty)finale();
    if(dirty)paint();
  }
  function setMuted(value){
    muted=!!value;
    $("audio").setAttribute("aria-pressed",String(!muted));
    if(embedded)parent.postMessage({type:"walls:audio",muted},"*");
    else window.roomMusic.mute(muted);
  }
  $("audio").onclick=()=>{setMuted(!muted);canvas.focus()};
  $("expand").hidden=!document.fullscreenEnabled;
  $("expand").onclick=async()=>{
    try{
      if(document.fullscreenElement)await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    }catch{$("expand").hidden=true;}
    canvas.focus();
  };
  // Pointer capture after a slide can suppress the next synthetic tap in mobile browsers.
  // Commit on touch release. Keep native click for mouse, keyboard and assistive tech.
  // Raising the camera can put a different button beneath the same finger.
  let lastTap=-Infinity;
  function touchButton(button,action){
    let finger;
    button.onpointerdown=e=>{
      if(e.pointerType==="touch"&&!finger)finger={id:e.pointerId,x:e.clientX,y:e.clientY};
    };
    button.onpointercancel=()=>finger=null;
    button.onpointerup=e=>{
      if(e.pointerId!==finger?.id)return;
      const distance=Math.hypot(e.clientX-finger.x,e.clientY-finger.y);
      finger=null;
      lastTap=performance.now();
      if(distance<14)action();
    };
    button.onclick=e=>{
      if(e.detail===0||e.pointerType==="mouse"||performance.now()-lastTap>700)action();
    };
  }
  touchButton($("raise"),interact);
  touchButton($("bearing"),interact);
  touchButton($("lower"),lower);
  touchButton(shutter,shoot);
  $("reference").onclick=()=>{if(!closeProof())$("reference").setAttribute("aria-expanded","true")};
  $("reset").onclick=$("replay").onclick=reset;
  touchButton($("undo"),undo);
  $("save").onclick=()=>{prints.save();dirty=true};
  if(location.protocol!=="file:")$("home").href="../../";
  window.addEventListener("resize",resize);
  function refresh(){
    if(phase==="waiting"||document.hidden)return;
    resize();room.relight();dirty=true;
  }
  window.addEventListener("pageshow",refresh);
  document.addEventListener("visibilitychange",refresh);
  canvas.addEventListener("webglcontextrestored",refresh);
  function begin(){
    if(phase!=="waiting")return;
    resize();prints.reference();room.loadProof($("proof"));
    reset();
    dirty=true;
    last=performance.now();
    requestAnimationFrame(tick);
    if(embedded)parent.postMessage("walls:visible","*");
    else window.roomMusic.select("walls");
  }
  if(embedded)window.addEventListener("message",e=>{
    if(e.source!==parent||e.data?.type!=="walls:enter"||phase!=="waiting")return;
    quiet=!!e.data.quiet||reduced.matches;
    setMuted(e.data.muted);
    begin();
  });
  window.addEventListener("load",()=>{
    if(embedded)parent.postMessage("walls:ready","*");
    else begin();
  },{once:true});
})();
