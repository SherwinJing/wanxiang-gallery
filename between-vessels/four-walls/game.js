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
  const input=cameraControls(canvas,{phase:()=>phase,pan,tap,release,turn,shoot,undo,closeProof,walk});
  const state=body.dataset;
  let phase="waiting", quiet=reduced.matches, muted=false, started=0, last=0;
  let side, span, unit, dirty=true, run=0, slide=0, shiftX=0, shiftY=0;
  let turns=0, tilt=0, sharp=false, landed=false, crossing=0, auto=false, sideways=0;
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
  function setPhase(next,label){
    input.clear();
    phase=state.phase=next;
    started=performance.now();
    dirty=true;
    $("status").textContent=label;
    $("ending").hidden=next!=="complete";
    $("undo").hidden=!["placing","crossing"].includes(next);
    $("turn").hidden=next!=="placing";
    const names={playing:"Photograph",placing:"Place photograph",crossing:"Walk",misprint:"Rewind"};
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
    if(phase==="crossing"){
      sideways=clamp(sideways+dx/unit*1.5,-.58,.58);
      crossing=clamp(crossing-dy/unit*1.55,0,1);
      auto=false;dirty=true;return;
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
  function tap(){
    if(closeProof())return;
    if(phase==="crossing"||phase==="misprint"||state.focus==="locked")shoot();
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
    else if(phase==="crossing")auto=!auto;
  }
  function undo(){
    if(!["placing","misprint","printing","crossing"].includes(phase))return;
    const retry=phase!=="placing" && sharp;
    auto=false;crossing=sideways=0;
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
    turns=0;tilt=0;sharp=landed=auto=false;crossing=sideways=orbit=elevation=0;
    room.impression.matrix.identity();
    room.impression.matrixWorldNeedsUpdate=true;
    room.impression.visible=true;
    room.arrange(0);
    paper.hidden=true;
    setPhase("playing","Find the rabbit in the viewfinder.");
    shootingView();
    paint();
  }
  function walk(forward,sideStep,dt){
    if(forward||sideStep)auto=false;
    if(!auto&&!forward&&!sideStep)return;
    const speed=quiet&&auto?1.4:.20;
    crossing=clamp(crossing+(auto?1:forward)*dt*speed,0,1);
    sideways=clamp(sideways+sideStep*dt*1.45,-.58,.58);
    dirty=true;
  }
  function promenade(t){
    // Follow the actual top of the stepped print, with a smooth eye height.
    const z=lerp(Math.hypot(origin.x,origin.z),room.end,t);
    const down=clamp((room.front-z)/(room.front-room.end),0,1);
    const near=smoothstep(t,.68,1);
    const y=lerp(origin.y-(room.entry-room.landing)*down,3.02,near);
    const eye=room.point(sideways*(1-t),y,z);
    const focus=room.target.clone();
    focus.y=lerp(room.target.y,3.06,smoothstep(t,.10,.795))-.12*Math.sin(t*Math.PI);
    // Ease the lens wider on approach to keep both ears in the frame.
    view(eye,focus,lerp(span,3.22/z,smoothstep(t,.2,.68)));
  }
  function finale(t){
    const wide=camera.aspect>1;
    const phi=room.angle+t*(orbit-.085);
    const distance=lerp(room.end,8.62,t);
    const y=lerp(3.02,3.78+elevation,t);
    const eye=new T.Vector3(Math.sin(phi)*distance,y,Math.cos(phi)*distance);
    const center=new T.Vector3(0,lerp(3.06,3,t),0);
    view(eye,center,lerp(3.22,wide?3.19:3.07,t)/distance,wide ? .165*t:0,wide?0:.118*t);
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
      if(t===1)setPhase(landed?"crossing":"misprint",landed?"Walk on the photograph.":"Rewind the last exposure.");
    }else if(phase==="crossing"){
      if(dirty)promenade(crossing);
      if(crossing===1)setPhase("arriving","");
    }else if(phase==="arriving"){
      const t=smoothstep(seconds,0,quiet ? .15:1.65);
      finale(t);dirty=true;
      if(t===1)setPhase("complete","The End");
    }else if(phase==="complete"&&dirty)finale(1);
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
  function touchButton(button,action){
    let finger, lastTap=-Infinity;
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
      if(e.detail===0||performance.now()-lastTap>700)action();
    };
  }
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
