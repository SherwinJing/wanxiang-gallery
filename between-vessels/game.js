"use strict";

(() => {
  const { platforms, poseAt, offsetsAt, exit, seals, renderer } = window.VesselScene;
  const sound = window.CeramicSound;
  const $ = (id) => document.getElementById(id);
  const canvas = $("scene");
  const viewport = $("viewport");
  const touchScreen = matchMedia("(pointer: coarse)");
  const steps = Array.from($("route").children);
  const keys = new Set();
  const movement = new Set(["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]);
  const dt = 1 / 120;
  const halfHeight = .86;
  const eyeOffset = .62;
  const groundSpeed = 5.35;
  const jumpSpeed = 8.32;
  const acceleration = 18.4;
  const dropLimit = -9;
  const riseLimit = 17;
  const clamp = (value, min, max) => Math.max(min, Math.min(value, max));
  const approach = (value, target, max) => value + clamp(target - value, -max, max);
  const guide = window.VesselGuide.createGuide(platforms, poseAt);
  let graphics;
  let mode = "intro";
  let checkpoint = 0;
  let current = 0;
  let collected = 0;
  let inThroat = false;
  const bloom = $("bloom");
  let worldTime = 0;
  let holdTime = 0;
  let offsets = offsetsAt(0);
  let messageTime = 0;
  let hasPointer = false;
  let drag = null;
  let lockStart = -Infinity;
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const viaGallery = parent !== window && new URLSearchParams(location.search).get("from") === "wanxiang";
  function updateMusic() {
    const muted = $("sound").getAttribute("aria-pressed") === "false";
    const paused = mode !== "playing";
    if (viaGallery) {
      if (mode !== "landing") parent.postMessage({type:"vessels:audio", muted, paused}, "*");
      return;
    }
    const music = window.roomMusic;
    if (!paused && !music.room) {
      music.select("vessels");
      music.unlock();
    }
    music.mute(muted);
    music.pause(paused);
  }
  let quietArrival = false;
  const head = { dx:0, dy:0, stride:0, walk:0, dip:0, spring:0, step:0 };
  let turnStart = 0, turnPhase = 1, turnLength = .4;
  let player;
  // Player intent lives outside the respawned body. The scene and physics
  // receive read-only values, including during a new run in the same page.
  let manualGravity = 1;
  let cameraRoll = 0;
  let qDown = false;
  let flipTap = null;
  const flipButton = document.querySelector('#touch [data-key="KeyQ"]');
  let clock = 0;
  let elapsed = 0;
  let jumpBuffer = 0;
  let coyote = 0;

  function nextSeal() {
    if (!(collected & 1)) return seals[0];
    if (!(collected & 2)) return seals[1];
    return null;
  }

  // A checkpoint remembers progress, never a gravity command. When needed,
  // sweep to the matching overhead surface in the player's chosen direction.
  function restore(index, keepLook = false) {
    inThroat = false;
    bloom.style.opacity = "0";
    for (const anim of bloom.getAnimations()) anim.cancel();
    graphics.setPortalOpen(collected === 3);
    const gravity = manualGravity;
    const opposite = {3:4, 4:3, 6:7, 7:6};
    if (platforms[index].gravity !== gravity && opposite[index] != null) index = opposite[index];
    const surface = poseAt(index, worldTime);
    const ahead = platforms[index + 1] ?? exit;
    const paired = surface.gravity !== gravity;
    player = {
      x:surface.x, y:surface.y + halfHeight * surface.gravity, z:surface.z + (index === 0 ? 1.18 : 0),
      yaw:keepLook ? player.yaw : Math.atan2(ahead.x - surface.x, Math.max(.01, surface.z - ahead.z)),
      pitch:keepLook ? player.pitch : -.14 * gravity, vx:0, vy:0, vz:0,
      grounded:!paired, feet:paired ? null : index, anchor:null,
      get gravity() { return manualGravity; },
      get roll() { return cameraRoll; }
    };
    current = index;
    guide.update(0, current, worldTime, player, true);
    graphics.collideGuide(player, guide.pose);
    if (paired) {
      for (let i = 0; i < 100; ++i) {
        const hit = graphics.solids.move(player,0,-gravity*.08,0,gravity,offsets);
        if (hit.grounded) {
          player.grounded = true;
          player.feet = hit.id;
          player.anchor = hit.anchor;
          break;
        }
      }
    }
    holdTime = 0;
    flipTap = null;
    head.dx = head.dy = head.walk = head.dip = head.spring = head.step = 0;
    jumpBuffer = 0;
    coyote = 0;
    keys.clear();
    updateRoute();
  }

  function reset() {
    checkpoint = 0;
    collected = 0;
    worldTime = 0;
    offsets = offsetsAt(0);
    restore(0);
  }

  function updateRoute() {
    const inverted = player.gravity < 0;
    $("gravity-arrow").textContent = inverted ? "↑" : "↓";
    $("gravity").classList.toggle("inverted", inverted);
    $("gravity").setAttribute("aria-label", inverted ? "Gravity up" : "Gravity down");
    $("seal-count").textContent = ((collected & 1) + (collected >> 1)) + " / 2";
    const active = steps.findLastIndex((element) => Number(element.dataset.from) <= current);
    steps.forEach((element, index) => {
      element.classList.toggle("current", index === active);
      element.classList.toggle("reached", index < active);
      if (index === active) element.setAttribute("aria-current", "step");
      else element.removeAttribute("aria-current");
    });
  }

  function showMessage(text, seconds = 3.2) {
    $("feedback").textContent = text;
    $("feedback").hidden = !text;
    messageTime = text ? seconds : 0;
  }

  function setOverlay(label, title, copy, action) {
    $("cover-meta").textContent = label;
    $("cover-title").textContent = title;
    $("cover-copy").textContent = copy;
    $("start").textContent = action;
    $("cover").hidden = false;
  }

  function setPlaying(playing) {
    updateMusic();
    $("cover").hidden = playing;
    $("hud").hidden = !playing;
    $("pause").hidden = !playing;
    $("guide-edge").hidden = true;
    $("reticle").hidden = !playing;
    $("interaction").hidden = true;
    $("direction").hidden = true;
    $("waypoint").hidden = !playing;
    $("touch").hidden = !playing || !touchScreen.matches;
    if (!playing) {
      bloom.style.opacity = "0";
      flipTap = null;
      head.dx = head.dy = 0;
      $("feedback").hidden = true;
      keys.clear();
      drag = null;
    }
  }

  function mouseFallback() {
    if (mode === "playing" && !hasPointer) showMessage("Drag to look", 2);
  }

  function lockPointer() {
    if (touchScreen.matches || hasPointer || mode !== "playing") return;
    if (!canvas.requestPointerLock) {
      mouseFallback();
      return;
    }
    try {
      const requested = canvas.requestPointerLock();
      if (requested?.catch) requested.catch(mouseFallback);
    } catch {
      mouseFallback();
    }
  }

  function boot() {
    try {
      graphics ??= renderer(canvas);
      return true;
    } catch (error) {
      console.error(error);
      mode = "unavailable";
      const noWebGL = error.message === "WebGL 2 unavailable";
      setOverlay("Between Vessels", noWebGL ? "WebGL 2" : "Scene unavailable",
        noWebGL ? "Enable hardware acceleration to play." : "Check the files in the game folder.", "Reload");
      return false;
    }
  }

  function startGame() {
    if (mode === "unavailable") {
      window.location.reload();
      return;
    }
    const landing = mode === "landing";
    if (!landing) sound.unlock();
    if (!boot()) return;
    const began = mode === "intro";
    if (began) reset();
    mode = "playing";
    viewport.classList.add("in-game");
    $("restart").disabled = false;
    setPlaying(true);
    canvas.focus({ preventScroll: true });
    showMessage("");
    if (!landing) lockPointer();
  }

  // Render the actual starting platform once, then wait without advancing the guide or physics.
  function prepareArrival() {
    mode = "waiting";
    if (!boot()) {
      parent.postMessage("vessels:error", "*");
      return;
    }
    reset();
    viewport.classList.add("in-game");
    $("cover").hidden = true;
    viewport.querySelector("header").hidden = true;
    function drawEntrance(t) {
      const camera = firstPersonCamera();
      const height = (1-t)*(1-t)*(1+2*t);
      const rush = Math.sin(Math.PI*t);
      camera.eye[0] += .68 * rush * Math.sin(2*Math.PI*t);
      camera.eye[1] += 2.35 * height;
      camera.eye[2] += 1.34 * height;
      // Keep the blue hare in the opening, then settle into the player's own view.
      const [x,y,z] = guide.pose.center;
      const dx = x - camera.eye[0], dz = camera.eye[2] - z;
      camera.yaw += (Math.atan2(dx,dz) - camera.yaw) * height;
      camera.pitch += (Math.atan2(y - camera.eye[1],Math.hypot(dx,dz)) - camera.pitch) * height;
      // Carry the vault's angular velocity across the threshold, then ease to rest.
      const turn = t*(1+t-t*t);
      camera.roll = (Math.PI*2 - .4) * (1-turn);
      camera.fovOffset = 21 * Math.sin(2*Math.PI*t) * (1-t) + 6 * rush;
      graphics.render(camera, { time:0, guide:guide.pose });
    }
    window.addEventListener("load", () => {
      drawEntrance(0);
      parent.postMessage("vessels:ready", "*");
    }, {once:true});
    window.addEventListener("message", (event) => {
      if (event.source !== parent || event.data?.type !== "vessels:enter" || mode !== "waiting") return;
      mode = "landing";
      quietArrival = event.data.quiet || reduceMotion.matches;
      if (event.data.muted) $("sound").click();
      const duration = quietArrival ? 240 : 2020;
      const start = performance.now();
      drawEntrance(quietArrival ? 1 : 0);
      parent.postMessage("vessels:visible", "*");
      function settle(now) {
        const t = clamp((now - start) / duration, 0, 1);
        if (t < 1) {
          if (!quietArrival) drawEntrance(t);
          requestAnimationFrame(settle);
          return;
        }
        viewport.querySelector("header").hidden = false;
        if (!quietArrival) head.spring = -.85;
        startGame();
        draw();
        canvas.classList.add("ready");
        requestAnimationFrame(frame);
      }
      requestAnimationFrame(settle);
    });
    // A portal is not a browser gesture. Unlock sound on the next real input.
    document.addEventListener("pointerdown", sound.unlock, { capture:true, once:true });
    document.addEventListener("keydown", sound.unlock, { capture:true, once:true });
  }

  function pause() {
    if (mode !== "playing") return;
    mode = "paused";
    setPlaying(false);
    if (document.pointerLockElement === canvas) document.exitPointerLock();
    setOverlay("Between Vessels", "Paused", "", "Resume");
    $("start").focus({ preventScroll: true });
  }

  // Preload behind the bottle game. Only the page holding the audio context switches tracks.
  let walls, wallsReady = false, wallsTimer;
  function prepareWalls() {
    if (walls) return;
    if (viaGallery) parent.postMessage("walls:prepare", "*");
    else window.roomMusic.prepare("walls");
    walls = document.createElement("iframe");
    walls.id = "four-walls";
    walls.title = "四墙成画";
    walls.inert = true;
    walls.allowFullscreen = true;
    walls.src = "four-walls/index.html?from=vessels";
    viewport.append(walls);
  }
  function enterWalls() {
    if (mode !== "won" || !wallsReady) return;
    walls.contentWindow.postMessage({
      type:"walls:enter", quiet:quietArrival || reduceMotion.matches,
      muted:$("sound").getAttribute("aria-pressed") === "false"
    }, "*");
  }
  function retryWalls() {
    if (mode !== "won" || $("retry-walls")) return;
    const retry = document.createElement("button");
    retry.id = "retry-walls";
    retry.setAttribute("aria-label", "重新载入四墙成画");
    retry.textContent = "↻";
    retry.onclick = () => {
      retry.remove();
      walls.remove();
      walls = null;
      wallsReady = false;
      prepareWalls();
      wallsTimer = setTimeout(retryWalls, 15000);
    };
    viewport.append(retry);
  }
  window.addEventListener("message", event => {
    if (!walls || event.source !== walls.contentWindow) return;
    const data = event.data;
    if (data === "walls:ready") {
      wallsReady = true;
      enterWalls();
    }
    if (data === "walls:visible" && mode === "won" && walls.inert) {
      clearTimeout(wallsTimer);
      $("retry-walls")?.remove();
      if (viaGallery) parent.postMessage(data, "*");
      else window.roomMusic.select("walls", 1.7);
      walls.inert = false;
      walls.style.opacity = "1";
      walls.animate([{opacity:0},{opacity:1}], {
        duration:quietArrival || reduceMotion.matches ? 220 : 810, easing:"ease-out"
      });
      walls.focus();
    }
    if (!walls.inert && data?.type === "walls:audio") {
      if (viaGallery) parent.postMessage({type:"vessels:audio", muted:data.muted, paused:false}, "*");
      else window.roomMusic.mute(data.muted);
    }
  });
  function win() {
    mode = "won";
    current = platforms.length - 1;
    updateRoute();
    sound.play("win");
    keys.clear();
    for (const child of viewport.children) {
      if (child !== canvas && child !== bloom && child !== walls) child.hidden = true;
    }
    if (document.pointerLockElement === canvas) document.exitPointerLock();
    prepareWalls();
    wallsTimer = setTimeout(retryWalls, 15000);
    enterWalls();
  }

  function restart() {
    if (!graphics) return;
    reset();
    if (mode === "playing") {
      canvas.focus({ preventScroll: true });
      showMessage("↺", 1);
    } else {
      startGame();
    }
  }

  function near(artifact) {
    return Math.hypot(player.x - artifact.x, player.z - artifact.z) <= artifact.radius
      && Math.abs(player.y - artifact.y) < 1.35;
  }

  function interactable() {
    const index = seals.findIndex((token, i) => !(collected & (1 << i)) && near(token));
    if (index !== -1) return { id: "seal", index, label: "Collect" };
    if (collected !== 3 && (near(exit) || (player.feet === 9 && Math.hypot(player.x-exit.x, player.z-exit.z)<1.62))) {
      return { id: "recall", label: "Find seal" };
    }
    if (holdTime > 0) return { id: "release", label: "Release" };
    if (collected && player.grounded && [4, 5, 7, 8].includes(player.feet)) {
      return { id: "hold", label: "Freeze  ·  3s" };
    }
    return null;
  }

  // Only real, deliberate input can reach the single write to manualGravity.
  function onGravityInput(event) {
    if (!event.isTrusted || mode !== "playing" || document.hidden) return;
    if (event.type === "keydown") {
      if (event.code !== "KeyQ" || event.repeat || qDown || event.isComposing ||
          event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.target !== canvas && document.pointerLockElement !== canvas) return;
      qDown = true;
      flipTap = null;
    } else if (event.type === "pointerup" && event.currentTarget === flipButton) {
      if (!flipTap || flipTap.id !== event.pointerId) return;
      const tap = flipTap;
      flipTap = null;
      if (qDown || !validFlipTap(event, tap)) return;
    } else return;
    event.preventDefault();
    manualGravity = -manualGravity;
    turnStart = cameraRoll;
    turnPhase = 0;
    turnLength = quietArrival || reduceMotion.matches ? dt : Math.max(.10, .40 * Math.abs((manualGravity < 0 ? Math.PI : 0) - turnStart) / Math.PI);
    head.walk = head.spring = head.step = head.dip = 0;
    // The center and horizontal momentum stay continuous during a midair reversal.
    player.vy = -player.gravity * clamp(Math.abs(player.vy) * .55, 3.2, 8.5);
    player.grounded = false;
    player.feet = null;
    player.anchor = null;
    coyote = 0;
    jumpBuffer = 0;
    sound.play("flip", player.gravity);
    updateRoute();
  }

  function interact() {
    const action = interactable();
    if (!action) return;
    if (action.id === "seal") {
      collected |= 1 << action.index;
      prepareWalls();
      graphics.setPortalOpen(collected === 3);
      checkpoint = collected === 2 ? 0 : Math.max(checkpoint, seals[action.index].index);
      sound.play("seal");
      updateRoute();
      showMessage(collected === 3 ? "◆  ◆   ·   Vortex open" : "◆  ◇", 1.65);
    } else if (action.id === "hold" || action.id === "release") {
      holdTime = action.id === "hold" ? 3 : 0;
      sound.play("land", 4);
    } else if (action.id === "recall") {
      restore(nextSeal().index === 1 ? 0 : 4);
    }
  }

  function land(hit, impact) {
    const support = platforms[hit.id];
    const fresh = !player.grounded || player.feet !== hit.id;
    player.grounded = true;
    player.feet = hit.id;
    player.anchor = hit.anchor;
    if (!fresh) return;
    if (impact > 2.3) sound.play("land", support ? hit.id : 0);
    if (support && support.gravity === player.gravity && Math.abs(player.y - support.y) < 1.4) {
      current = hit.id;
      const onRoute = current <= 1 || ((collected & 1) && (current <= 6 || collected === 3));
      if (onRoute && !support.motion && current > checkpoint) {
        checkpoint = current;
        showMessage("✓", .75);
      }
    }
    updateRoute();

  }

  function fall() {
    sound.play("fall");
    restore(checkpoint, true);
    showMessage("↺", 1);
  }

  function enterBottle(previousY) {
    if (collected !== 3) return;
    const depth = exit.y + halfHeight - player.y;
    const inside = Math.hypot(player.x-exit.x,player.z-exit.z) < exit.radius;
    // Require a downward crossing through the lip, not proximity to the bottle.
    // Momentum and selectable gravity still work throughout the fall.
    if (!inThroat && inside && player.gravity === 1 && player.vy < 0 &&
        previousY >= exit.y && player.y < exit.y) {
      inThroat = true;
      sound.play("dive");
    }
    if (!inThroat) return;
    if (!inside || depth < 0) {
      inThroat = false;
      bloom.style.opacity = "0";
      return;
    }
    const t = clamp((depth-1.39)/(exit.depth-1.60),0,1);
    bloom.style.opacity = String(t*t*(3-2*t) * (quietArrival || reduceMotion.matches ? .3 : 1));
    if (depth >= exit.depth && player.gravity === 1 && player.vy < 0) win();
  }

  function look(dx, dy) {
    // Use the visible camera axes, including while the horizon is rotating.
    const c = Math.cos(cameraRoll), s = Math.sin(cameraRoll);
    player.yaw += dx*c + dy*s;
    player.pitch = clamp(player.pitch + dx*s - dy*c, -1.525, 1.525);
  }

  function queueLook(x, y, sensitivity) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    // Disregard pointer warps when the browser acquires or re-centres the cursor.
    const distance = Math.hypot(x,y);
    if (distance > 620 || (performance.now() - lockStart < 80 && distance > 120)) return;
    head.dx += x * sensitivity;
    head.dy += y * sensitivity;
  }

  function followSteps(distance, deltaY, wasGrounded, impact) {
    if (quietArrival || reduceMotion.matches) {
      head.walk = head.dip = head.spring = head.step = 0;
      return;
    }
    const walking = wasGrounded && player.grounded;
    const speed = walking ? clamp(distance / (dt * groundSpeed), 0, 1) : 0;
    head.walk += (speed - head.walk) * (1 - Math.exp(-dt*15));
    if (walking) head.stride = (head.stride + distance * 2.05) % (Math.PI*2);
    // Smooth the eye over small ceramic lips without moving the collider.
    head.step = walking ? clamp((head.step - deltaY) * Math.exp(-dt*24), -.08, .08) : 0;
    if (!wasGrounded && player.grounded && impact > 2.5) head.spring -= Math.min(1.7, impact*.15);
    head.spring -= (head.dip*225 + head.spring*21) * dt;
    head.dip += head.spring * dt;
    if (head.walk < .0001) head.walk = 0;
    if (Math.abs(head.dip)+Math.abs(head.spring) < .0001) head.dip = head.spring = 0;
  }

  function firstPersonCamera() {
    const pace = head.walk * Math.sin(head.stride);
    const rise = head.walk * Math.sin(head.stride * 2);
    const c = Math.cos(cameraRoll);
    const side = .023 * pace * c;
    return {
      eye: [player.x + Math.cos(player.yaw)*side,
            player.y + head.step + c*(eyeOffset + .024*rise + head.dip),
            player.z + Math.sin(player.yaw)*side],
      yaw: player.yaw, pitch:player.pitch + c * (.0017*rise + .067*head.dip),
      roll:cameraRoll + .0045*pace
    };
  }

  function advance() {
    if (mode !== "playing") return;
    const before = offsets;
    if (holdTime > 0) holdTime = Math.max(0, holdTime - dt);
    else {
      worldTime += dt;
      offsets = offsetsAt(worldTime);
    }
    const sign = player.gravity;
    const key = (code) => keys.has(code) ? 1 : 0;
    if (turnPhase < 1) {
      turnPhase = Math.min(1, turnPhase + dt/turnLength);
      const f = turnPhase * turnPhase * (3 - 2*turnPhase);
      cameraRoll = turnStart + ((manualGravity < 0 ? Math.PI : 0) - turnStart) * f;
    }
    // Consume accumulated angular displacement, independent of mouse polling rate.
    const fraction = 1 - Math.exp(-dt / .017);
    look(head.dx*fraction, head.dy*fraction);
    head.dx *= 1-fraction;
    head.dy *= 1-fraction;
    if (Math.abs(head.dx) < 1e-8) head.dx = 0;
    if (Math.abs(head.dy) < 1e-8) head.dy = 0;
    look((key("ArrowRight") - key("ArrowLeft")) * dt * 1.62,
      (key("ArrowDown") - key("ArrowUp")) * dt * 1.27);
    const lateral = (key("KeyD") - key("KeyA")) * sign;
    const forward = key("KeyW") - key("KeyS");
    const speed = groundSpeed / (Math.hypot(lateral, forward) || 1);
    const s = Math.sin(player.yaw);
    const c = Math.cos(player.yaw);
    const control = player.grounded ? 45 : 18;
    player.vx = approach(player.vx, (forward * s + lateral * c) * speed, control * dt);
    player.vz = approach(player.vz, (-forward * c + lateral * s) * speed, control * dt);
    const anchor = player.anchor;
    let carryX = anchor == null ? 0 : offsets[anchor][0] - before[anchor][0];
    let carryZ = anchor == null ? 0 : offsets[anchor][2] - before[anchor][2];
    if (jumpBuffer > 0 && (player.grounded || coyote > 0)) {
      player.vy = jumpSpeed * sign;
      player.vx += .8 * carryX / dt;
      player.vz += .8 * carryZ / dt;
      carryX = carryZ = 0;
      player.grounded = false;
      player.feet = null;
      player.anchor = null;
      jumpBuffer = coyote = 0;
      sound.play("jump");
    }
    coyote = Math.max(0, coyote - dt);
    jumpBuffer = Math.max(0, jumpBuffer - dt);
    player.vy = clamp(player.vy - sign * acceleration * dt, -23, 23);
    const impact = -player.vy * sign;
    const x0 = player.x, y0 = player.y, z0 = player.z, wasGrounded = player.grounded;
    graphics.collideGuide(player, guide.pose);
    const hit = graphics.solids.move(player, player.vx * dt + carryX, player.vy * dt,
      player.vz * dt + carryZ, sign, offsets);
    if (hit.grounded) {
      land(hit, impact);
    } else if (player.grounded) {
      player.grounded = false;
      player.anchor = null;
      player.feet = null;
      coyote = .095;
    }

    followSteps(Math.hypot(player.x-x0-carryX, player.z-z0-carryZ), player.y-y0, wasGrounded, impact);
    enterBottle(y0);
    if (mode === "won") return;
    if (player.y < dropLimit || player.y > riseLimit || Math.abs(player.x) > 27 ||
        player.z > 15 || player.z < -58) fall();
    // Off the main path, follow the parallel ledges at the same depth.
    let progress = current;
    if (player.grounded && typeof player.feet === "string") {
      const parallel = [0, 1, 2, 5, 8, 9].find(i =>
        Math.abs(player.z - platforms[i].z) < (i === 5 ? 3.8 : 2.6));
      if (parallel !== undefined) progress = parallel;
    } else if (!player.grounded) {
      progress = guide.pose.progress;
    }
    guide.update(dt, progress, worldTime, player);
    if (messageTime > 0) {
      messageTime -= dt;
      if (messageTime <= 0) showMessage("");
    }
  }

  function targetIndex() {
    if (!(collected & 1)) return 1;
    if (!(collected & 2)) {
      if (current < 3) return player.gravity < 0 ? 4 : current + 1;
      if (current === 3) return 4;
      if (current === 4) return 5;
      return 6;
    }
    if (current <= 6) return 7;
    if (current === 7) return 8;
    if (current === 8) return 9;
    return null;
  }

  function draw() {
    if (!graphics || !player || mode === "intro" || mode === "unavailable") return;
    const target = targetIndex();
    const surface = target === null ? null : poseAt(target, worldTime);
    const camera = firstPersonCamera();
    const missing = nextSeal();
    const artifact = missing?.index === target ? missing : target === null || target === 9 ? exit : null;
    graphics.render(camera, { time: worldTime, target: artifact ? null : target, collected, guide:guide.pose });
    if (mode !== "playing") return;
    if (inThroat) {
      $("guide-edge").hidden = $("waypoint").hidden = $("direction").hidden = $("interaction").hidden = true;
      return;
    }
    const action = interactable();
    $("interaction").hidden = !action;
    const hint = action?.id === "release" ? "Release  ·  " + holdTime.toFixed(1) + "s" : action?.label || "";
    if ($("interaction-label").textContent !== hint) $("interaction-label").textContent = hint;
    const [, , inView, bearing] = graphics.project(guide.pose.center);
    const edge = $("guide-edge");
    edge.hidden = inView;
    if (!inView) {
      edge.style.left = (50 + 43 * Math.sin(bearing)) + "%";
      edge.style.top = (50 - 36 * Math.cos(bearing)) + "%";
      edge.style.transform = "translate(-50%,-50%) rotate(" + bearing + "rad)";
      edge.querySelector("svg").style.transform = "rotate(" + (-bearing) + "rad)";
    }
    const destination = artifact ? [artifact.x, artifact.y, artifact.z]
      : [surface.x, surface.y + surface.gravity * .38, surface.z];
    const [cx, cy, visible, angle] = graphics.project(destination);
    const atDestination = action && ["seal", "recall"].includes(action.id);
    $("waypoint").hidden = !visible || !!atDestination;
    $("direction").hidden = visible || !!atDestination;
    if (visible) {
      $("waypoint").style.left = 100 * cx + "%";
      $("waypoint").style.top = 100 * cy + "%";
      $("waypoint").classList.toggle("artifact", !!artifact);
    } else if (!atDestination) {
      const indicator = $("direction");
      indicator.style.left = 50 + 34 * Math.sin(angle) + "%";
      indicator.style.top = 50 - 31 * Math.cos(angle) + "%";
      indicator.querySelector("span").style.transform = "rotate(" + angle + "rad)";

    }
  }

  function frame(now) {
    elapsed += Math.min(clock ? (now - clock) / 1000 : 0, .055);
    clock = now;
    while (elapsed >= dt) {
      advance();
      elapsed -= dt;
    }
    if (mode === "won") return;
    if (mode === "playing") draw();
    if (mode === "intro" && !document.hidden && boot()) {
      const seconds = now / 1000;
      graphics.render({eye:[0,.19,3.86], yaw:0, pitch:-.05, roll:0},
        {portrait:true, time:seconds, guide:window.VesselGuide.portrait(seconds)});
    }
    requestAnimationFrame(frame);
  }

  function press(code, repeated = false) {
    if (mode !== "playing") return;
    // Holding W through the previous room must not walk off the first plate.
    if (movement.has(code) && (!viaGallery || !repeated)) keys.add(code);
    if (repeated) return;
    if (code === "Space") jumpBuffer = .13;
    if (code === "KeyF") {
      restore(checkpoint);
      showMessage("↺", .8);
    }
    if (code === "KeyE") interact();
    if (code === "KeyR") restart();
    if (code === "Escape") pause();
  }

  document.addEventListener("keydown", onGravityInput);
  document.addEventListener("keyup", (event) => {
    if (event.isTrusted && event.code === "KeyQ") qDown = false;
  });
  document.addEventListener("keydown", (event) => {
    if (mode !== "playing" || event.ctrlKey || event.metaKey || event.altKey) return;
    if (movement.has(event.code) || ["Space", "KeyE", "KeyF", "KeyR", "Escape"].includes(event.code)) {
      if (event.target instanceof HTMLButtonElement && event.code === "Space") return;
      event.preventDefault();
      press(event.code, event.repeat);
    }
  });
  document.addEventListener("keyup", (event) => keys.delete(event.code));
  document.addEventListener("pointerlockchange", () => {
    const before = hasPointer;
    hasPointer = document.pointerLockElement === canvas;
    drag = null;
    head.dx = head.dy = 0;
    if (hasPointer) {
      lockStart = performance.now();
      if (mode !== "playing") document.exitPointerLock();
      else showMessage("");
    }
    if (before && !hasPointer && mode === "playing") pause();
  });
  document.addEventListener("pointerlockerror", mouseFallback);
  document.addEventListener("mousemove", (event) => {
    if (hasPointer && mode === "playing" && document.pointerLockElement === canvas)
      queueLook(event.movementX, event.movementY, .00235);
  });
  canvas.addEventListener("pointerdown", (event) => {
    if (mode !== "playing" || hasPointer || event.button !== 0 || drag) return;
    canvas.focus({preventScroll:true});
    canvas.setPointerCapture(event.pointerId);
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, travel:0 };
  });
  canvas.addEventListener("pointermove", (event) => {
    if (!drag || drag.id !== event.pointerId || mode !== "playing" || hasPointer) return;
    const angle = event.pointerType === "touch" ? .0054 : .0037;
    const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
    drag.travel += Math.hypot(dx,dy);
    queueLook(dx,dy,angle);
    drag.x = event.clientX;
    drag.y = event.clientY;
  });
  canvas.addEventListener("pointerup", (event) => {
    if (drag?.id !== event.pointerId) return;
    const retry = drag.travel < 3 && event.pointerType === "mouse";
    drag = null;
    if (retry) lockPointer();
  });
  for (const name of ["pointercancel","lostpointercapture"]) {
    canvas.addEventListener(name, (event) => {
      if (drag?.id === event.pointerId) drag = null;
    });
  }
  canvas.addEventListener("contextmenu", (event) => event.preventDefault());
  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    pause();
    mode = "unavailable";
    setOverlay("Between Vessels", "Interrupted", "The graphics context was lost.", "Reload");
  });
  function validFlipTap(event, tap) {
    const box = flipButton.getBoundingClientRect();
    return event.pointerType === tap.type &&
      Math.hypot(event.clientX - tap.x, event.clientY - tap.y) <= 14 &&
      event.clientX >= box.left && event.clientX <= box.right &&
      event.clientY >= box.top && event.clientY <= box.bottom;
  }
  flipButton.addEventListener("pointerdown", (event) => {
    if (!event.isTrusted || mode !== "playing" || $("touch").hidden || flipTap ||
        event.button !== 0 || !["touch", "pen"].includes(event.pointerType)) return;
    event.preventDefault();
    flipButton.setPointerCapture(event.pointerId);
    flipTap = { id:event.pointerId, type:event.pointerType, x:event.clientX, y:event.clientY };
  });
  flipButton.addEventListener("pointermove", (event) => {
    if (flipTap?.id === event.pointerId && !validFlipTap(event, flipTap)) flipTap = null;
  });
  flipButton.addEventListener("pointerup", onGravityInput);
  for (const name of ["pointercancel", "lostpointercapture"]) {
    flipButton.addEventListener(name, (event) => {
      if (flipTap?.id === event.pointerId) flipTap = null;
    });
  }
  for (const button of document.querySelectorAll("#touch button")) {
    if (button === flipButton) continue;
    button.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      press(button.dataset.key);
    });
    button.addEventListener("lostpointercapture", () => keys.delete(button.dataset.key));
  }
  window.addEventListener("blur", () => {
    qDown = false;
    flipTap = null;
    keys.clear();
    pause();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) pause();
  });
  $("pause").addEventListener("click", pause);
  $("start").addEventListener("click", startGame);
  $("sound").addEventListener("click", () => {
    const enabled = sound.toggle();
    $("sound").setAttribute("aria-pressed", String(enabled));
    updateMusic();
    $("sound").querySelector("use").setAttribute("href", enabled ? "#volume" : "#muted");
    if (mode === "playing") canvas.focus({ preventScroll: true });
  });
  $("restart").addEventListener("click", restart);
  $("fullscreen").addEventListener("click", async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (viewport.requestFullscreen) await viewport.requestFullscreen();
    } catch {
      if (mode === "playing") showMessage("Fullscreen unavailable");
    }
  });
  document.addEventListener("fullscreenchange", () => {
    $("fullscreen").querySelector("use").setAttribute("href", document.fullscreenElement ? "#shrink" : "#expand");
    if (mode === "playing") canvas.focus({ preventScroll: true });
  });
  if (touchScreen.matches) $("interaction").querySelector("kbd").textContent = "◇";
  $("fullscreen").hidden = !viewport.requestFullscreen;
  if (viaGallery) prepareArrival();
  else requestAnimationFrame(frame);
})();
