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
  canvas.setAttribute("aria-label", "点击兔子或按空格分裂，拖动环视，方向键移动");
  document.body.prepend(canvas);
  const swarm = makeRabbits();
  const {lerp, smoothstep, clamp} = THREE.MathUtils;
  const keys = new Set();
  const stick = new THREE.Vector2();
  let phase, level, quiet, muted = false, drag, stickId;
  let began = 0, last = 0, elapsed = 0;
  let yaw = 0, pitch = 0, manual = false;

  function state(next) {
    phase = document.body.dataset.phase = next;
    document.body.dataset.rabbits = 4 ** level;
    $("replay").hidden = $("show-ending").hidden = true;
    canvas.style.cursor = next === "playing" ? "pointer" : "grab";
  }

  function resize() {
    const {clientWidth:width, clientHeight:height} = canvas;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    renderer.setSize(width, height, false);
    camera.aspect = width / Math.max(height, 1);
    camera.updateProjectionMatrix();
  }
  window.addEventListener("resize", resize);
  resize();

  function aim(height, z, angle, field, roll = 0) {
    camera.position.set(0, height, z);
    camera.rotation.set(angle, 0, roll, "YXZ");
    camera.fov = Math.atan(field) * 360 / Math.PI;
    camera.updateProjectionMatrix();
    pitch = angle;
    yaw = 0;
  }
  function view(step, arrival = 1, walk = 0) {
    const fall = quiet ? 0 : (1-arrival) ** 2;
    const tilt = -.046 + .081 * step;
    const span = Math.max(.445 + step * .079, (.30 + Math.min(1,step)*.31 + step*.099) / camera.aspect);
    const target = 1.84 / Math.min(1, camera.aspect);
    aim(eyeHeight + 5.1 * fall, (12.72 + .7 * fall + .16 * step) * (1-walk),
      lerp(tilt, Math.PI/2, smoothstep(walk,.38,1)) - fall * .58,
      lerp(span, target, walk) + .32 * fall, -.74 * fall);
  }

  function enter() {
    level = 0;
    manual = false;
    began = last = performance.now();
    setAssembly(0);
    setRoomLight(0);
    state("entering");
    draw(last);
    if (embedded) parent.postMessage("walls:visible", "*");
    else window.roomMusic.select("walls");
  }
  function split(x = innerWidth/2, y = innerHeight/2) {
    if (phase !== "playing") return;
    swarm.pick(camera, x, y);
    if (manual && !quiet) canvas.animate([{opacity:.12}, {opacity:1}], {duration:330});
    window.CeramicSound.unlock();
    window.CeramicSound.play("split", level);
    manual = false;
    drag = null;
    level++;
    began = performance.now();
    state("splitting");
  }

  function animateSplit(seconds) {
    const final = level === loads.length;
    const length = quiet ? .66 : 2.45;
    const progress = Math.min(seconds / length, 1);
    setAssembly(3 * (level - 1 + progress));
    const after = Math.max(0, seconds - length);
    const walk = final ? smoothstep(after, 0, quiet ? .3 : 2.9) : 0;
    const fold = final ? smoothstep(after, 0, quiet ? .28 : 2.79) : 0;
    const finish = smoothstep(after, quiet ? .45 : 3.65, quiet ? .84 : 4.95);
    view(level-1 + smoothstep(progress,0,.64), 1, walk);
    swarm.draw(level, progress * 1.48, elapsed, fold, finish, quiet);
    if (progress < 1) return;
    if (!final) state("playing");
    else if (finish === 1) {
      window.CeramicSound.play("win");
      state("complete");
      // Leave a beat for the assembled picture before opening its gallery label.
      setTimeout(showEnding, quiet ? 700 : 1600);
    }
  }

  function move(dt) {
    const down = (a,b) => Number(keys.has(a) || keys.has(b));
    const front = down("KeyW","ArrowUp") - down("KeyS","ArrowDown") - stick.y;
    const side = down("KeyD","ArrowRight") - down("KeyA","ArrowLeft") + stick.x;
    if (front || side) {
      if (!manual && phase === "complete") pitch = .18;
      manual = true;
      const p = camera.position;
      const scale = 5 * dt / Math.max(1, Math.hypot(front,side));
      const x = clamp(p.x + (side * Math.cos(yaw) - front * Math.sin(yaw)) * scale, -19.65, 47.85);
      const z = clamp(p.z - (side * Math.sin(yaw) + front * Math.cos(yaw)) * scale, -13.68, 13.68);
      const open = z > .3 && z < 4.7;
      const post = (x,z) => Math.abs(Math.abs(x)-3.43)<.4 && Math.abs(Math.abs(z)-3.43)<.4;
      if ((open || Math.abs(x-partitionX)>.4) && !post(x,p.z)) p.x = x;
      if ((open || Math.abs(p.x-partitionX)>.4) && !post(p.x,z)) p.z = z;
      camera.fov = lerp(camera.fov, 72, 1-Math.exp(-dt*5));
      camera.updateProjectionMatrix();
    }
    camera.rotation.set(pitch, yaw, 0, "YXZ");
  }

  function draw(now) {
    const dt = Math.min(.08, (now - last) / 1000);
    last = now;
    elapsed += dt;
    const seconds = (now-began) / 1000;
    if (!quiet) pulse(elapsed);
    if (phase === "splitting") animateSplit(seconds);
    else if (phase === "entering" || phase === "waiting") {
      const t = Math.min(1, seconds / (quiet ? .22 : 1.68));
      view(0, t);
      swarm.draw(0,1,elapsed,0,0,quiet);
      if (phase === "entering" && t === 1) state("playing");
    } else {
      if (!manual) view(level, 1, phase === "complete" ? 1 : 0);
      move(dt);
      if (phase === "playing") swarm.draw(level,1,elapsed,0,0,quiet);
    }
    renderer.render(scene,camera);
    if (phase !== "waiting") requestAnimationFrame(draw);
  }

  canvas.onpointerdown = e => {
    if (!e.isPrimary || e.button !== 0 || !["playing","complete"].includes(phase)) return;
    canvas.setPointerCapture(e.pointerId);
    drag = {x:e.clientX, y:e.clientY, yaw, pitch, moved:false};
  };
  canvas.onpointermove = e => {
    if (!drag || !e.isPrimary) return;
    const dx = e.clientX-drag.x, dy = e.clientY-drag.y;
    if (!drag.moved && Math.hypot(dx,dy)<7) return;
    manual = drag.moved = true;
    yaw = drag.yaw + dx * .004;
    pitch = clamp(drag.pitch + dy*.004, -1.5, Math.PI/2);
  };
  canvas.onpointerup = e => {
    if (!drag || !e.isPrimary) return;
    if (!drag.moved) {
      if (phase === "complete") manual = false;
      else split(e.clientX, e.clientY);
    }
    drag = null;
  };
  canvas.onlostpointercapture = () => drag = null;
  const pad = $("stick");
  pad.onpointerdown = e => {
    stickId = e.pointerId;
    pad.setPointerCapture(stickId);
    pad.onpointermove(e);
  };
  pad.onpointermove = e => {
    if (e.pointerId !== stickId) return;
    const box = pad.getBoundingClientRect();
    stick.set((e.clientX-box.left-44)/28, (e.clientY-box.top-44)/28).clampLength(0,1);
    pad.firstElementChild.style.transform = "translate(" + stick.x*28 + "px," + stick.y*28 + "px)";
  };
  pad.onlostpointercapture = () => {
    stickId = null;
    stick.set(0,0);
    pad.firstElementChild.style.transform = "";
  };
  window.addEventListener("keydown", e => {
    if (ending.open || e.ctrlKey || e.altKey || e.metaKey || e.target instanceof HTMLButtonElement) return;
    if (e.code === "Space" || e.code === "Enter") {
      e.preventDefault();
      if (!e.repeat) split();
    } else if (!e.repeat && (phase === "playing" || phase === "complete")) keys.add(e.code);
  });
  window.addEventListener("keyup", e => keys.delete(e.code));
  window.addEventListener("blur", () => { keys.clear(); drag = null; });
  function showEnding() {
    if (phase !== "complete" || ending.open) return;
    keys.clear();
    drag = null;
    manual = false;
    if (stickId != null && pad.hasPointerCapture(stickId)) pad.releasePointerCapture(stickId);
    stick.set(0,0);
    ending.showModal();
    resize();
  }
  function replay() {
    if (ending.open) ending.close();
    level = 0;
    manual = false;
    setAssembly(0);
    state("playing");
    canvas.focus();
  }
  ending.onclose = () => {
    resize();
    if (phase === "complete") {
      $("replay").hidden = $("show-ending").hidden = false;
      canvas.focus();
    }
  };
  $("view-art").onclick = () => ending.close();
  $("show-ending").onclick = showEnding;
  $("play-again").onclick = $("replay").onclick = replay;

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
