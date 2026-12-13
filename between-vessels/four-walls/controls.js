"use strict";
function installControls(canvas, actions) {
  const $ = id => document.getElementById(id);
  const keys = new Set();
  const pad = $("stick"), knob = pad.firstElementChild;
  const stick = new THREE.Vector2();
  const locked = () => document.pointerLockElement === canvas;
  let drag, finger, lockStart = 0;
  const active = () => actions.active() && !$("ending").open;
  const playing = () => active() && document.body.dataset.phase === "playing";
  function clearDrag() {
    drag = null;
    canvas.classList.remove("dragging");
  }
  function clearStick() {
    finger = null;
    stick.set(0,0);
    knob.style.transform = "";
  }
  function clear() {
    keys.clear();
    clearDrag();
    clearStick();
    canvas.classList.remove("hot");
  }
  function unlock() {
    if (locked()) document.exitPointerLock();
  }
  function fallback() {
    actions.message("可按住鼠标拖动环视。");
  }
  function lock() {
    if (!playing()) return;
    if (locked()) { unlock(); return; }
    canvas.focus();
    try { canvas.requestPointerLock()?.catch(fallback); }
    catch { fallback(); }
  }
  $("look").hidden = !canvas.requestPointerLock;
  $("look").onclick = lock;
  document.addEventListener("pointerlockerror",fallback);
  document.addEventListener("pointerlockchange", () => {
    clear();
    document.body.dataset.locked = locked();
    $("look").setAttribute("aria-pressed",String(locked()));
    if (!locked()) return;
    if (!playing()) { unlock(); return; }
    lockStart = performance.now();
    actions.message("移动鼠标环视，单击准星处互动。Esc 释放鼠标。");
  });
  document.addEventListener("mousemove", e => {
    if (!locked() || !active()) return;
    const d = Math.hypot(e.movementX,e.movementY);
    if (!d || d > 620 || (performance.now()-lockStart < 80 && d > 120)) return;
    actions.look(e.movementX*.0023, e.movementY*.0023);
  });
  canvas.oncontextmenu = e => e.preventDefault();
  canvas.onpointerdown = e => {
    if (!active() || drag || (e.button !== 0 && e.button !== 2)) return;
    canvas.focus({preventScroll:true});
    if (locked()) {
      if (e.button === 0 && playing()) actions.pick();
      return;
    }
    canvas.setPointerCapture(e.pointerId);
    drag = {id:e.pointerId, x:e.clientX, y:e.clientY, moved:e.button !== 0, touch:e.pointerType === "touch"};
  };
  function pan(e) {
    const dx=e.clientX-drag.x, dy=e.clientY-drag.y;
    if (!drag.moved && Math.hypot(dx,dy) < (drag.touch ? 8 : 4)) return;
    drag.moved = true;
    canvas.classList.add("dragging");
    // Integrate deltas so reversing the mouse works immediately at the pitch limits.
    const speed = drag.touch ? 2.35/Math.min(640,canvas.clientWidth) : .0035;
    actions.look(dx*speed, dy*speed);
    drag.x=e.clientX;
    drag.y=e.clientY;
  }
  canvas.onpointermove = e => {
    if (!active() || locked()) return;
    if (drag?.id === e.pointerId) pan(e);
    else if (!drag && e.pointerType === "mouse" && playing())
      canvas.classList.toggle("hot",actions.hit(e.clientX,e.clientY)>=0);
  };
  canvas.onpointerup = e => {
    if (drag?.id !== e.pointerId) return;
    pan(e);
    const tap = !drag.moved;
    clearDrag();
    if (tap && playing()) actions.pick(e.clientX,e.clientY);
  };
  canvas.onlostpointercapture = canvas.onpointercancel = e => {
    if (drag?.id === e.pointerId) clearDrag();
  };
  pad.onpointerdown = e => {
    if (finger != null || !playing()) return;
    e.preventDefault();
    finger=e.pointerId;
    pad.setPointerCapture(finger);
    pad.onpointermove(e);
  };
  pad.onpointermove = e => {
    if (e.pointerId !== finger) return;
    const b = pad.getBoundingClientRect();
    stick.set((e.clientX-b.left-b.width/2)*3/b.width,(e.clientY-b.top-b.height/2)*3/b.height).clampLength(0,1);
    knob.style.transform = "translate("+stick.x*26+"px,"+stick.y*26+"px)";
  };
  pad.onlostpointercapture = pad.onpointercancel = pad.onpointerup = e => {
    if (e.pointerId === finger) clearStick();
  };
  const walk = new Set(["KeyW","KeyA","KeyS","KeyD","ArrowUp","ArrowLeft","ArrowRight","ArrowDown","ShiftLeft","ShiftRight"]);
  window.addEventListener("keydown",e=>{
    if (!active() || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.("button,a,input")) return;
    if (walk.has(e.code)) {
      e.preventDefault();
      keys.add(e.code);
      return;
    }
    if (e.repeat || !playing()) return;
    if (["Space","Enter","KeyE"].includes(e.code)) { e.preventDefault(); actions.pick(); }
    else if (/^Digit[1-3]$/.test(e.code) && [4,16,64,256].includes(+document.body.dataset.rabbits))
      actions.choose(Number(e.code[5])-1);
    else if (e.code==="KeyH") actions.hint();
    else if (e.code==="KeyF") actions.guide();
    else if (e.code==="KeyL") lock();
  });
  window.addEventListener("keyup",e=>keys.delete(e.code));
  window.addEventListener("blur",()=>{clear(); actions.stop();});
  document.addEventListener("visibilitychange",()=>{
    if (document.hidden) { clear(); actions.stop(); unlock(); }
  });
  $("guide-walk").onclick = () => { canvas.focus(); actions.guide(); };
  $("hint-btn").onclick = () => { canvas.focus(); actions.hint(); };
  const down = (a,b) => Number(keys.has(a)||keys.has(b));
  return {clear,unlock, movement:()=>({
    forward:down("KeyW","ArrowUp")-down("KeyS","ArrowDown")-stick.y,
    side:down("KeyD","ArrowRight")-down("KeyA","ArrowLeft")+stick.x,
    speed:down("ShiftLeft","ShiftRight")?9:5.8
  })};
}
