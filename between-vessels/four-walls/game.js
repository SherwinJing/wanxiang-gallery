"use strict";
(() => {
  const embedded = parent !== window && new URLSearchParams(location.search).get("from") === "vessels";
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const renderer = new THREE.WebGLRenderer({antialias:true});
  const camera = new THREE.PerspectiveCamera(50, 1, .025, 120);
  const canvas = renderer.domElement;
  const $ = id => document.getElementById(id);
  const ending = $("ending");
  if (location.protocol !== "file:") $("home").href = "../../";
  canvas.tabIndex = 0;
  canvas.setAttribute("aria-label","四墙成画。拖动环视，WASD 移动，点击或按空格互动。F 带路，H 线索。");
  document.body.prepend(canvas);
  const swarm = makeRabbits();
  const {lerp, smoothstep, clamp} = THREE.MathUtils;
  const ray = new THREE.Raycaster(), cursor = new THREE.Vector2();
  const piecesUI = document.querySelectorAll("#progress path");
  const input = installControls(canvas,{
    active:()=>phase==="playing" || (phase==="complete" && !$("show-ending").hidden),
    pick, choose, look, guide, stop, hit, hint, message
  });
  let phase, level=0, quiet=reduced.matches, muted=false;
  let began=0, last=0, elapsed=0, yaw=0, pitch=0, normalFov=60;
  let exhibits, routes, site, destination, path=[], guiding=false;
  let timeToPlan=0, noteTimer, endTimer, finishFrom, viewing=false;
  const arrow=$("guide-walk").querySelector("svg");
  const p=camera.position;
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  const turn=(from,to)=>from+Math.atan2(Math.sin(to-from),Math.cos(to-from));
  function message(text) {
    clearTimeout(noteTimer);
    $("feedback").textContent=text;
    $("feedback").hidden=!text;
    if(text)noteTimer=setTimeout(()=>$("feedback").hidden=true,3400);
  }
  function state(next) {
    phase=document.body.dataset.phase=next;
    document.body.dataset.rabbits=4**level;
    $("replay").hidden=$("show-ending").hidden=true;
    $("pieces").textContent=level+" / 6";
    piecesUI.forEach((part,i)=>part.classList.toggle("found",i<level));
    if(next==="playing"){
      site=exhibits.sites[level];
      destination={x:site.x,z:site.from};
      timeToPlan=0;
      document.body.style.setProperty("--paint","#"+site.color.toString(16).padStart(6,"0"));
      $("station").textContent=site.title;
      message("");
      updateTask();
    }
  }
  function resize() {
    const {clientWidth:width,clientHeight:height}=canvas;
    if(!width || !height)return;
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
    renderer.setSize(width,height,false);
    camera.aspect=width/height;
    normalFov=Math.atan(Math.max(.55,.515/camera.aspect))*360/Math.PI;
    if(phase!=="complete" || level===0)camera.fov=normalFov;
    camera.updateProjectionMatrix();
  }
  window.addEventListener("resize",resize);
  resize();
  function stop(){
    guiding=false;
    document.body.dataset.guiding="false";
    timeToPlan=0;
  }
  function near(){
    if(level===5)return distance(p,destination)<1.25;
    return distance(p,site)<8.3 && (p.z-site.z)*Math.sign(site.from-site.z)>.15;
  }
  function focused(){
    if(!near())return false;
    if(level===5)return pitch>.75;
    const dir=Math.atan2(p.x-site.x,p.z-site.z);
    return Math.cos(yaw-dir)>.78 && Math.abs(pitch)<.62;
  }
  function updateTask(){
    const ready=near();
    const label=guiding?"停下":ready?"对准":"带路";
    const metres=Math.ceil(distance(p,destination));
    const waypoint=ready?site:path[0]||destination;
    const angle=ready && level===5?0:yaw-Math.atan2(p.x-waypoint.x,p.z-waypoint.z);
    const heading="rotate("+(45+Math.round(angle*180/Math.PI))+"deg)";
    if(arrow.style.transform!==heading)arrow.style.transform=heading;
    const instruction=guiding?"跟随蓝兔，移动或拖动可停下。":
      ready?exhibits.task():"跟随蓝兔前往"+(level===3?"红球展厅":level===5?"玻璃架下":"下一件作品")+" · "+metres+" 米";
    if($("instruction").textContent!==instruction)$("instruction").textContent=instruction;
    const button=$("guide-walk").lastElementChild;
    if(button.textContent!==label)button.textContent=label;
    const keys=document.body.dataset.locked==="true"?"鼠标环视　单击互动　F 带路　H 线索　Esc 释放鼠标":
      (ready && level>0 && level<5?"点击展品或按 1 / 2 / 3 选择左、中、右　F 对准　H 线索":"WASD 移动　拖动环视　点击互动　F 带路　H 线索");
    if($("keys").textContent!==keys)$("keys").textContent=keys;
  }
  function guide(){
    if(phase!=="playing")return;
    if(guiding){stop(); return;}
    path=routes.path(p,destination);
    if(!path.length)return;
    message("");
    guiding=true;
    document.body.dataset.guiding="true";
    if(quiet){
      p.x=destination.x;
      p.z=destination.z;
      path=[];
      face(1);
    }
    updateTask();
  }
  function face(t){
    const targetYaw=site.from<site.z?Math.PI:0;
    const targetPitch=level===5?Math.PI/2:level===0?-.148:-.025;
    yaw=lerp(yaw,turn(yaw,targetYaw),t);
    pitch=lerp(pitch,targetPitch,t);
    if(t===1 || (Math.abs(turn(yaw,targetYaw)-yaw)<.002 && Math.abs(pitch-targetPitch)<.002)){
      yaw=targetYaw; pitch=targetPitch; stop();
    }
    camera.rotation.set(pitch,yaw,0,"YXZ");
    camera.updateMatrixWorld();
  }
  function follow(dt){
    const t=1-Math.exp(-dt*7);
    while(path.length && distance(p,path[0])<.05)path.shift();
    if(!path.length){face(t); return;}
    const q=path[0], dx=q.x-p.x, dz=q.z-p.z;
    const length=Math.hypot(dx,dz);
    const angle=turn(yaw,Math.atan2(-dx,-dz));
    yaw=lerp(yaw,angle,t);
    pitch=lerp(pitch,-.14,t);
    if(Math.abs(yaw-angle)>.66)return;
    const step=Math.min(length,dt*8);
    routes.move(p,dx*step/length,dz*step/length);
  }
  function look(dx,dy){
    if(!dx && !dy)return;
    stop();
    viewing=true;
    yaw-=dx;
    pitch=clamp(pitch-dy,-1.53,Math.PI/2);
    camera.rotation.set(pitch,yaw,0,"YXZ");
    camera.updateMatrixWorld();
  }
  function move(dt){
    const {forward,side,speed}=input.movement();
    if(forward || side){
      stop();
      if(!viewing && phase==="complete")pitch=.25;
      viewing=true;
      const amount=speed*dt/Math.max(1,Math.hypot(forward,side));
      routes.move(p,(side*Math.cos(yaw)-forward*Math.sin(yaw))*amount,
        -(side*Math.sin(yaw)+forward*Math.cos(yaw))*amount);
    }else if(guiding)follow(dt);
    camera.rotation.set(pitch,yaw,0,"YXZ");
    if(viewing && phase==="complete"){
      camera.fov=lerp(camera.fov,normalFov,quiet?1:1-Math.exp(-dt*6));
      camera.updateProjectionMatrix();
    }
  }
  function hint(){
    if(phase!=="playing")return;
    if(!near()||guiding)message("跟着蓝兔走，或点「带路」到达展品前。");
    else message(exhibits.hint());
  }
  function hit(x=canvas.clientWidth/2,y=canvas.clientHeight/2){
    if(phase!=="playing" || guiding || !near())return -1;
    cursor.set(x/canvas.clientWidth*2-1,1-y/canvas.clientHeight*2);
    ray.setFromCamera(cursor,camera);
    const selected=ray.intersectObjects(site.targets,false)[0];
    return selected ? site.targets.indexOf(selected.object) : -1;
  }
  function pick(x,y){
    if(phase!=="playing" || guiding)return;
    const i=hit(x,y);
    if(i>=0)choose(i);
    else if(!near())message("走近展品，或点「带路」。");
    else if(!focused())message("点「对准」找到当前目标。");
  }
  function choose(i){
    if(phase!=="playing" || guiding || !near() || !site.targets[i])return;
    if(!focused() && level>0 && level<5){
      message("先面向展品，再选择左、中、右。");return;
    }
    const result=exhibits.press(i);
    if(!result.done){message(result.message);return;}
    swarm.ripple(i);
    window.CeramicSound.unlock();
    window.CeramicSound.play("split", level);
    input.clear();
    stop();
    exhibits.trail([],elapsed);
    message(loads[level].label+"归位 · "+(level+1)+" / 6");
    level++;
    exhibits.setLevel(level);
    if(level===loads.length){
      input.unlock();
      finishFrom={x:p.x,z:p.z,yaw:turn(0,yaw),pitch};
    }
    began=performance.now();
    state("splitting");
  }
  function paintingView(t=1){
    p.set(lerp(finishFrom.x,0,t),eyeHeight,lerp(finishFrom.z,0,t));
    pitch=lerp(finishFrom.pitch,Math.PI/2,t);
    yaw=finishFrom.yaw*(1-t);
    camera.rotation.set(pitch,yaw,0,"YXZ");
    camera.fov=lerp(normalFov,Math.atan(1.84/Math.min(1,camera.aspect))*360/Math.PI,t);
    camera.updateProjectionMatrix();
  }
  function animateSplit(seconds){
    const final=level===loads.length;
    const duration=quiet ? .46:final?1.9:1.38;
    const progress=clamp(seconds/duration,0,1);
    setAssembly(3*(level-1+progress));
    const after=seconds-duration;
    const fold=final?smoothstep(after,0,quiet ? .28:2.79):0;
    const finish=final?smoothstep(after,quiet ? .45:3.65,quiet ? .84:4.95):0;
    if(final)paintingView(smoothstep(seconds,0,duration));
    swarm.draw(level,progress*1.48,elapsed,fold,finish,quiet);
    if(progress<1)return;
    if(!final)state("playing");
    else if(finish===1){
      window.CeramicSound.play("win");
      viewing=false;
      state("complete");
      endTimer=setTimeout(showEnding,quiet?700:1600);
    }
  }
  function reset(){
    clearTimeout(endTimer);
    input.clear();
    stop();
    level=0;
    viewing=false;
    yaw=0;
    pitch=-.148;
    p.set(0,eyeHeight,12.95);
    camera.rotation.set(pitch,yaw,0,"YXZ");
    setAssembly(0);
    setRoomLight(0);
    exhibits.reset();
    resize();
    message("");
    began=last=performance.now();
    state("entering");
  }
  function enter(){
    exhibits=makeExhibits(swarm, quiet);
    routes=makeRoutes(exhibits.obstacles);
    reset();
    draw(last);
    if(embedded)parent.postMessage("walls:visible","*");
    else window.roomMusic.select("walls");
  }
  function draw(now){
    const dt=clamp((now-last)/1000,0,.1);
    last=now;
    elapsed+=dt;
    const seconds=Math.max(0,(now-began)/1000);
    if(phase==="splitting")animateSplit(seconds);
    else if(phase==="entering" || phase==="waiting"){
      const arrival=phase==="waiting"?0:smoothstep(seconds,0,quiet ? .1:1.35);
      const fall=quiet?0:(1-arrival)**2;
      p.set(0,eyeHeight+3.1*fall,12.95+.55*fall);
      camera.rotation.set(-.148-.39*fall,0,-.31*fall,"YXZ");
      camera.fov=normalFov+fall*10;
      camera.updateProjectionMatrix();
      swarm.draw(0,1,elapsed,0,0,quiet);
      if(phase==="entering" && arrival===1)state("playing");
    }else if(phase==="playing"){
      move(dt);
      if(!guiding && (timeToPlan-=dt)<=0){
        path=near()?[]:routes.path(p,destination);
        timeToPlan=.25;
      }
      exhibits.trail(near()&&!guiding?[]:[p,...path],elapsed);
      updateTask();
      swarm.draw(level,1,elapsed,0,0,quiet);
    }else if(phase==="complete"){
      if(!viewing)paintingView();
      if(!ending.open)move(dt);
    }
    exhibits?.update(dt,elapsed,phase==="playing",phase==="playing"&&!guiding&&focused());
    renderer.render(scene,camera);
    if(phase!=="waiting")requestAnimationFrame(draw);
  }
  function showEnding(){
    if(phase!=="complete" || ending.open)return;
    input.clear();
    input.unlock();
    viewing=false;
    ending.showModal();
    resize();
  }
  function replay(){
    if(ending.open)ending.close();
    reset();
    canvas.focus();
  }
  ending.onclose=()=>{
    resize();
    if(phase==="complete"){
      $("replay").hidden=$("show-ending").hidden=false;
      canvas.focus();
    }
  };
  $("view-art").onclick=()=>ending.close();
  $("show-ending").onclick=showEnding;
  $("play-again").onclick=$("replay").onclick=replay;
  function setMuted(value) {
    if (muted !== value) window.CeramicSound.toggle();
    muted = value;
    $("audio").setAttribute("aria-pressed", String(!muted));
    if (embedded) parent.postMessage({type:"walls:audio", muted}, "*");
    else window.roomMusic.mute(muted);
  }
  $("audio").onclick = () => { setMuted(!muted); canvas.focus(); };
  $("expand").hidden = !document.fullscreenEnabled;
  $("expand").onclick = async () => {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
    canvas.focus();
  };

  level = 0;
  state("waiting");
  quiet = reduced.matches;
  if (embedded) window.addEventListener("message", e => {
    if (e.source !== parent || e.data?.type !== "walls:enter" || phase !== "waiting") return;
    quiet = e.data.quiet || reduced.matches;
    setMuted(e.data.muted);
    enter();
  });
  window.addEventListener("load", () => {
    if (!embedded) { enter(); return; }
    began = last = performance.now();
    draw(last);
    parent.postMessage("walls:ready", "*");
  }, {once:true});
})();
