"use strict";
(() => {
  const $=id=>document.getElementById(id), body=document.body;
  const embedded=window!==parent && new URLSearchParams(location.search).get("from")==="vessels";
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  const canvas=$("world"), paper=$("paper"), shutter=$("shutter");
  const T=THREE, {clamp,lerp,smoothstep}=T.MathUtils;
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:"high-performance"});
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(34,1,.035,130);
  const room=makeCourtyard(scene,renderer);
  const prints=makePrints(renderer,scene,camera,room);
  const walker=galleryWalker(room);
  const input=cameraControls(canvas,{phase:()=>phase,pan,tap,release,turn,shoot,undo,closeProof,
    walk,look,lower,interact,stop:walker.stop,jump:walker.jump});
  const state=body.dataset;
  let phase="waiting", quiet=reduced.matches, muted=false, started=0, last=0;
  let side, span, unit, dirty=true, run=0, slide=0, shiftX=0, shiftY=0;
  let turns=0, tilt=0, sharp=false, landed=false;
  let orbit=0, elevation=0;
  const aim={x:.226,y:-.151}, paperPos={x:0,y:0};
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
    // Reframe the empty gallery while the print develops. Registration stays
    // in units of the short edge, even if the device turns mid-exposure.
    shiftX=clamp((w/unit-1)*.38,0,.122);
    shiftY=clamp((h/unit-1)*.30,0,.109);
    $("rim").style.transform="translate(-50%,-50%) translate("+shiftX*unit+"px,"+-shiftY*unit+"px)";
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
  function shootingView(eye=viewpoint(),framing=span){
    view(eye,room.target,framing,slide*shiftX*unit/canvas.clientWidth,slide*shiftY*unit/canvas.clientHeight);
  }
  function free(){return phase==="roaming"||phase==="crossing";}
  function setPhase(next,label){
    input.clear();
    phase=state.phase=next;
    if(!free())input.unlock();
    if(free())firstPerson();
    room.reveal(next!=="roaming",!free());
    started=performance.now();
    dirty=true;
    $("status").textContent=label;
    $("ending").hidden=next!=="complete";
    $("undo").hidden=!["placing","crossing"].includes(next);
    $("turn").hidden=next!=="placing";
    const names={playing:"Photograph",placing:"Place photograph",misprint:"Rewind"};
    if(names[next]){
      shutter.title=names[next]+" (Space)";
      shutter.setAttribute("aria-label",names[next]);
    }
    if(next==="complete")$("home").focus({preventScroll:true});
    else if(next!=="waiting")canvas.focus({preventScroll:true});
    gauge();
  }
  function active(){return phase==="playing"?aim:paperPos;}
  function gauge(){
    if(!["playing","placing"].includes(phase)){
      state.focus="off";
      return;
    }
    const a=active();
    const centered=Math.hypot(a.x,a.y)<focusLimit;
    const locked=centered&&(phase==="playing"||turns%4===0);
    state.focus=locked?"locked":"seeking";
    $("pilot").style.left=(50+a.x*100)+"%";
    $("pilot").style.top=(50+a.y*100)+"%";
    $("turn").classList.toggle("need",centered && turns%4!==0);
    if(phase==="placing")positionPaper();
  }
  function positionPaper(scale=1){
    const x=(paperPos.x+shiftX*slide)*unit,y=(paperPos.y-shiftY*slide)*unit;
    paper.style.transform="translate(-50%,-50%) translate("+x+"px,"+y+"px) rotate("+tilt+"deg) scale("+scale+")";
  }
  function pan(dx,dy,divisor=unit){
    if(closeProof())return;
    if(phase==="complete"){
      orbit=clamp(orbit-dx/unit*2.65,-1.35,1.08);
      elevation=clamp(elevation+dy/unit*2.8,-1.12,2.65);
      dirty=true;return;
    }
    if(phase!=="playing"&&phase!=="placing")return;
    const a=active();
    a.x=clamp(a.x+dx/divisor,-.332,.332);
    a.y=clamp(a.y+dy/divisor,-.253,.237);
    if(phase==="playing")dirty=true;
    gauge();
  }
  function release(){
    if(!["playing","placing"].includes(phase))return;
    const a=active();
    if(Math.hypot(a.x,a.y)<focusLimit){
      a.x=a.y=0;
      dirty=true;
    }
    gauge();
  }
  function turn(direction){
    if(phase!=="placing")return;
    turns+=direction;
    if(quiet)tilt=turns*90;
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
    if(phase==="misprint"||state.focus==="locked")shoot();
    else if(phase==="playing"||phase==="placing"){
      $("meter").animate([{opacity:.54},{opacity:1}],{duration:quiet?0:310});
    }
  }
  function flash(){
    if(!quiet)$("light").animate([{opacity:.92},{opacity:0}],{duration:360,easing:"ease-out"});
  }
  function take(){
    release();
    shootingView();
    sharp=camera.position.distanceTo(origin)<.001;
    prints.take(side);
    dirty=true;
    room.impression.visible=false;
    room.relight();
    paperPos.x=paperPos.y=0;
    turns=-1;tilt=0;
    positionPaper();
    paper.hidden=false;
    flash();
    setPhase("developing","Rotate and move the print to bridge the gap.");
  }
  function place(){
    release();
    tilt=turns*90;
    positionPaper();
    const scale=2*span;
    // A shift on the negative is a shear in camera space, so the geometry
    // exactly occupies the print's footprint at every depth, even on a miss.
    shootingView();
    room.imprint(camera,paperPos.x*scale,paperPos.y*scale,turns*Math.PI/2);
    room.impression.visible=true;
    landed=sharp && room.connects();
    paper.hidden=true;
    flash();
    setPhase("printing",landed?"A bridge opens.":"Rewind to try a different exposure.");
  }
  function shoot(){
    if(closeProof())return;
    if(phase==="playing")take();
    else if(phase==="placing")place();
    else if(phase==="misprint")undo();

  }
  function undo(){
    if(!["placing","misprint","printing","crossing"].includes(phase))return;
    const retry=phase!=="placing" && sharp;
    if(phase==="crossing")walker.reset(true);
    room.arrange(0);
    room.impression.matrix.identity();
    room.impression.matrixWorldNeedsUpdate=true;
    slide=retry?1:0;
    room.impression.visible=!retry;
    paper.hidden=!retry;
    shootingView();
    if(retry){
      positionPaper();
      setPhase("placing","Place the exposure again.");
    }else setPhase("playing","Frame the rabbit again.");
  }
  function reset(){
    closeProof();
    run++;
    aim.x=run%2? .226:-.211;
    aim.y=run%2?-.151:.128;
    slide=0;
    turns=0;tilt=0;sharp=landed=false;orbit=elevation=0;
    walker.reset();
    room.impression.matrix.identity();
    room.impression.matrixWorldNeedsUpdate=true;
    room.impression.visible=true;
    room.arrange(0);
    paper.hidden=true;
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
    if(!["playing","placing","developing","misprint","printing"].includes(phase))return;
    paper.hidden=true;
    sharp=landed=false;
    slide=turns=tilt=0;
    room.impression.visible=true;
    room.impression.matrix.identity();
    room.impression.matrixWorldNeedsUpdate=true;
    room.arrange(0);
    setPhase("roaming","Camera lowered.");
  }
  function walk(dt,right,forward,sprint){
    const moved=walker.update(dt,right,forward,sprint,phase==="crossing"&&landed);
    if(moved==="fell")flash();
    if(moved)dirty=true;
    if(phase==="crossing"&&landed&&walker.arrived()){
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
      const t=smoothstep(seconds,0,quiet ? .10:.91);
      slide=t;
      shootingView();
      dirty=true;
      paperPos.x=-(.046+1.88*shiftX)*t;
      paperPos.y=(-.021+2.08*shiftY)*t;
      tilt=-90*t;
      positionPaper(1-.13*Math.sin(t*Math.PI));
      if(t===1)setPhase("placing","Rotate and place the print.");
    }else if(phase==="placing"){
      if(dirty)shootingView();
      if(tilt!==turns*90){
        tilt=lerp(tilt,turns*90,1-Math.exp(-dt*17));
        if(Math.abs(tilt-turns*90)<.16)tilt=turns*90;
      }
      positionPaper();
    }else if(phase==="printing"){
      const t=smoothstep(seconds,0,quiet ? .14:1.72);
      slide=1-t;
      if(landed){
        room.arrange(t);
        const eye=origin.clone().add(room.point((quiet?0:1.66)*Math.sin(Math.PI*t),0,0));
        shootingView(eye);
      }else{
        const delta=quiet?0:1.98*t;
        shootingView(viewpoint().lerp(origin,t).add(room.point(delta,0,0)),span+.045*t);
      }
      dirty=true;
      if(t===1){
        if(landed)walker.reset(true);
        setPhase(landed?"crossing":"misprint",landed?"Walk across the bridge to the rabbit.":"Rewind the last exposure.");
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
  touchButton($("turn"),()=>{turn(1);canvas.focus()});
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
