"use strict";
(() => {
  const $=id=>document.getElementById(id), body=document.body;
  const embedded=window!==parent && new URLSearchParams(location.search).get("from")==="vessels";
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  const canvas=$("world"), paper=$("paper"), shutter=$("shutter");
  const T=THREE, {clamp}=T.MathUtils;
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:"high-performance"});
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(34,1,.035,130);
  const room=makeCourtyard(scene,renderer);
  const prints=makePrints(renderer,scene,camera,room);
  const walker=galleryWalker(room);
  const terrain=makeTerrain(scene,room);
  const input=cameraControls(canvas,{phase:()=>phase,pan,tap,shoot,undo,closeProof,
    walk,look,lower,interact,stop:walker.stop,jump:walker.jump});
  const state=body.dataset;
  let phase="waiting", quiet=reduced.matches, muted=false,last=0;
  let side, span, unit, dirty=true;
  let orbit=0, elevation=0, unfolding=null;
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
  const free=()=>phase==="roaming"||phase==="playing";
  function setPhase(next,label){
    if(!free()||next==="complete")input.clear();
    phase=state.phase=next;
    if(!free())input.unlock();
    dirty=true;
    $("status").textContent=label;
    $("ending").hidden=next!=="complete";
    state.focus="off";
    if(next==="complete")$("home").focus({preventScroll:true});
    else canvas.focus({preventScroll:true});
    report();
  }
  function report(){
    const p=walker.p;
    const update=(name,value)=>{
      const v=String(value);
      if(state[name]!==v)state[name]=v;
    };
    update("prints",terrain.count);
    update("solved",terrain.solved());
    update("floor",p.grounded?(p.onPrint?"print":"gallery"):"air");
    update("grounded",p.grounded);
    $("undo").hidden=!terrain.count||!free();
  }
  function gauge(){
    const p=walker.p,eye=prints.lens(side);
    const focused=terrain.aligned(eye);
    state.focus=focused?"locked":"seeking";
    // The square tracks the photographer's position relative to the floor
    // brackets. At the mark it instead tracks framing of the sculpture.
    const dz=p.z-Math.hypot(room.stand.x,room.stand.z);
    let x=p.x*.40,y=dz*.104;
    if(Math.hypot(p.x,dz)<1.13&&Math.abs(p.x)<.22){
      const target=room.target.clone().project(eye);
      x=target.z>1 ? .39:-target.x*.4;
      y=target.y*.4;
    }
    const divisor=Math.max(1,Math.hypot(x,y)/.38);
    $("pilot").style.left=(50+(focused?0:100*x/divisor))+"%";
    $("pilot").style.top=(50+(focused?0:100*y/divisor))+"%";
  }
  function firstPerson(){
    // The camera shares the player's eye and orientation. Raising it changes
    // only the lens, never the photographer's position or the scene.
    const {at,target}=walker.camera();
    const aspect=canvas.clientWidth/canvas.clientHeight;
    const fov=clamp(62+Math.max(0,1.32-aspect)*30,62,91);
    view(at,target,phase==="playing"?span:Math.tan(fov*Math.PI/360)*unit/canvas.clientHeight);
    if(phase==="playing")gauge();
  }
  function pan(dx,dy){
    if(phase!=="complete")return;
    orbit=clamp(orbit-dx/unit*2.65,-1.35,1.08);
    elevation=clamp(elevation+dy/unit*2.8,-1.12,2.65);
    dirty=true;
  }
  function look(dx,dy){
    if(!free()||closeProof())return;
    const gain=phase==="playing" ? .64:1;
    walker.turn(dx*gain,dy*gain);
    dirty=true;
  }
  function closeProof(){
    if($("reference").getAttribute("aria-expanded")!=="true")return false;
    $("reference").setAttribute("aria-expanded","false");
    canvas.focus({preventScroll:true});return true;
  }
  function interact(){
    if(phase==="playing")shoot();
    else if(phase==="roaming"){
      paper.hidden=true;
      setPhase("playing","Aim the camera. Press E or Space to print.");
      firstPerson();
    }
  }
  function lower(){
    if(phase==="playing"){
      closeProof();
      setPhase("roaming","Camera lowered.");
    }
  }
  function tap(x,y,captured){
    if(closeProof())return true;
    if(phase==="playing"){shoot();return true;}
    if(phase==="roaming"&&captured){interact();return true;}
    return false;
  }
  function flash(){
    if(!quiet)$("light").animate([{opacity:.86},{opacity:0}],{duration:320,easing:"ease-out"});
  }
  function shoot(){
    if(phase!=="playing"||closeProof())return;
    firstPerson();
    finishPrint();
    const shot=prints.take(side);
    const layer=terrain.add(walker.p,shot);
    if(!quiet){
      unfolding=performance.now();
      terrain.reveal(0);
    }
    walker.refresh();
    flash();
    setPhase("roaming",layer.solution?"The rabbit is whole. Walk to its plinth.":"New terrain. Press R to undo.");
    if(!quiet){
      paper.hidden=false;
      paper.getAnimations().forEach(a=>a.cancel());
      const reveal=paper.animate([
        {opacity:1,transform:"translate(-50%,-50%) scale(1)"},
        {opacity:0,transform:"translate(-50%,-50%) scale(.80)"}
      ],{duration:345,easing:"ease-out"});
      reveal.onfinish=()=>{paper.hidden=true;};
    }
  }
  function finishPrint(){
    if(unfolding!==null)terrain.reveal(1);
    unfolding=null;
  }
  function undo(){
    if(!free()||!terrain.count)return;
    finishPrint();
    terrain.undo();
    walker.refresh();
    paper.hidden=true;
    $("status").textContent="Last print removed.";
    canvas.focus({preventScroll:true});
    dirty=true;report();
  }
  function reset(){
    closeProof();
    input.clear();input.unlock();
    finishPrint();
    terrain.clear();
    walker.reset();
    orbit=elevation=0;
    state.falls="0";
    paper.hidden=true;
    setPhase("roaming","Explore the gallery. E raises the camera anywhere.");
    firstPerson();
    paint();
  }
  function walk(dt,right,forward,sprint){
    const moved=walker.update(dt,right,forward,sprint,terrain.solids);
    if(!moved)return;
    dirty=true;
    if(moved==="fell"){
      state.falls=String(Number(state.falls)+1);
      flash();
    }
    report();
    if(terrain.arrived(walker.p)){
      finishPrint();
      closeProof();
      paper.hidden=true;
      flash();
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
    renderer.render(scene,camera);
    dirty=false;
  }
  function tick(now){
    requestAnimationFrame(tick);
    const dt=clamp((now-last)/1000,0,.1);
    last=now;
    if(unfolding!==null){
      const t=clamp((now-unfolding)/475,0,1);
      terrain.reveal(t);
      if(t===1)unfolding=null;
      dirty=true;
    }
    input.step(dt);
    if(!dirty)return;
    if(free())firstPerson();
    else if(phase==="complete")finale();
    paint();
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
    resize();prints.reference();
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
