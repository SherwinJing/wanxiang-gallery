"use strict";

(() => {
  const PI = Math.PI;
  const clamp = n => Math.max(0, Math.min(1, n));
  const mix = (a, b, t) => a + (b - a) * t;
  const ease = t => t * t * (3 - 2 * t);
  const segment = (lo, hi, x) => ease(clamp((x - lo) / (hi - lo)));
  // Stand aside from the seals and leave the centre of each jump free.
  const marks = [
    null, null, [1.06, .28, 0], [.29, -.14, .09], [-.3, -1.52, 0],
    [0, 0, 0], [-1.24, -.05, 0], [-.96, -.82, 0], [.08, .14, .08], [1.24, -1.65, .06]
  ];

  function createGuide(platforms, poseAt) {
    let now = 0, start = 0, duration = 0, step = 2;
    let from = null, pose = null;
    const trail = [];
    function perch(i, time) {
      const p = poseAt(i, time);
      const [x, z, y] = marks[i];
      return { x:p.x+x, y:p.y+y, z:p.z+z, roll:p.gravity < 0 ? PI : 0 };
    }

    function update(dt, progress, time, player, snap = false) {
      now += dt;
      const target = Math.min(platforms.length - 1, progress + 2);
      if (snap || !pose) {
        trail.length = 0;
        from = null;
        step = target;
        duration = 0;
        start = now;
      } else if (target !== step) {
        from = pose;
        step = target;
        start = now;
        duration = Math.abs(from.roll - perch(step, time).roll) > .8 ? .82 : .68;
      }
      const goal = perch(step, time);
      const elapsed = now - start;
      const travel = duration > 0 && elapsed < duration;
      const age = Math.max(0, elapsed - duration);
      const beat = (age + 1.31) % 2.63;
      // A small preparatory crouch, a suspended apex and a damped landing.
      const t = travel ? clamp((elapsed - .09) / (duration - .09)) : clamp((beat - .17) / .84);
      const rise = 4 * t * (1 - t);
      const crouch = travel ? Math.sin(PI * clamp(elapsed / .135)) : Math.sin(PI * clamp(beat / .24));
      const settling = Math.min(age, beat >= 1.01 ? beat - 1.01 : Infinity);
      const bounce = Math.sin(settling * 25) * Math.exp(-settling * 10);
      let {x, y, z, roll} = goal;
      let twist = 0, lean = 0;
      const invertedHop = travel && Math.abs(from.roll - goal.roll) > .8;
      if (travel) {
        const f = ease(t);
        x = mix(from.x, goal.x, f);
        y = mix(from.y, goal.y, f);
        z = mix(from.z, goal.z, f);
        roll = mix(from.roll, goal.roll, segment(.05, .94, t));
        if (invertedHop) {
          x += .81 * Math.sin(PI * t);
          z += .29 * Math.sin(2 * PI * t);
          twist = .96 * Math.sin(PI * t);
        } else {
          y += Math.cos(roll) * 1.06 * rise;
          twist = .53 * Math.sin(PI * t);
        }
        lean = .36 * Math.sin(2 * PI * t);
      } else {
        y += Math.cos(roll) * rise * (step === 9 ? .44 : .79);
        x += .18 * Math.sin(2 * PI * t);
        twist = .34 * Math.sin(PI * t);
        lean = .22 * Math.sin(2 * PI * t);
      }
      const gaze = Math.atan2(player.x - x, player.z - z);
      const heading = PI/2 + gaze - 1.04 + .17 * Math.sin(now * 1.83) - .57 * rise;
      const scale = step === 9 ? .49 : step === 5 || step === 8 ? .79 : .91;
      let body = scale * (step === 2 ? 1.08 : 1);
      let stretch = 1 + .023 * Math.sin(now * 3.6) - .19 * crouch + .19 * rise - .26 * bounce;
      if (travel) {
        body = mix(from.scale, body, ease(t));
        const blend = segment(0, .12, elapsed);
        stretch = mix(from.stretch, stretch, blend);
        lean = mix(from.lean, lean, blend);
        twist = mix(from.twist, twist, blend);
      }
      const center = [x, y + Math.cos(roll)*body*.74*stretch, z];
      if (!trail.length || now - trail.at(-1).time >= .016) {
        const spread = (.39 + .17 * Math.sin(t * 2 * PI)) * body;
        trail.push({time:now, strength:travel ? Math.sin(t*PI) : .28*rise,
          x:x + Math.cos(heading)*spread, y:center[1] + .06, z:z - Math.sin(heading)*spread});
        while (trail.length > 1 && now - trail[0].time > .44) trail.shift();
      }
      pose = { step, progress, x, y, z, roll, heading, stretch, lean, twist, now, scale:body, rise,
        center, trail, airborne:travel || rise > 0 };
      return pose;
    }
    return { update, get pose() { return pose; } };
  }

  function portrait(now) {
    const wave = Math.sin(now * 1.65);
    return { x:0, y:-.86 + .085 * wave, z:0, roll:.09 * wave, heading:.48 + .19 * Math.sin(now * .95),
      stretch:1 + .022 * wave, lean:.05 * wave, twist:.11 * wave, now, scale:1, rise:0 };
  }

  // Bend the actual mesh, preserving UVs. Local -X is the nose and +Y the ears.
  // Rotate around the belly for a flip, but compress about the feet on landing.
  function deform(vertices, out, bounds, pose) {
    const { heading, roll, stretch, lean, twist, now, scale } = pose;
    const yawC = Math.cos(heading), yawS = Math.sin(heading);
    const bankC = Math.cos(roll), bankS = Math.sin(roll);
    const pitchC = Math.cos(lean), pitchS = Math.sin(lean);
    const width = 1 / Math.sqrt(stretch);
    const sway = Math.sin(now * 3.1) * .075;
    const nod = Math.sin(now * 2.5) * .09;
    for (let i = 0; i < vertices.length; i += 8) {
      const h = vertices[i+1] - bounds[0][1];
      const neck = segment(.62, 1.30, h);
      const ear = segment(1.20, 1.79, h);
      const bend = twist * (h - .58) + nod * neck + ear * sway;
      const c = Math.cos(bend), s = Math.sin(bend);
      const x = vertices[i] * width;
      const z = vertices[i+2] * width;
      const bx = (x + .27) * c + z * s - .27 + ear * (sway + twist * .18);
      const bz = z * c - (x + .27) * s + ear * .10 * Math.sin(now * 4.4 + z * 8);
      const by = h * stretch - .66;
      const px = bx * pitchC + by * pitchS;
      const py = by * pitchC - bx * pitchS;
      const pz = bz * bankC + py * bankS;
      out[i] = (px * yawC + pz * yawS) * scale;
      out[i+1] = ((py + .66) * bankC - bz * bankS) * scale;
      out[i+2] = (pz * yawC - px * yawS) * scale;
      const nx = (vertices[i+3] * c + vertices[i+5] * s) / width;
      const nz = (vertices[i+5] * c - vertices[i+3] * s) / width;
      const ny = vertices[i+4] / stretch;
      const tx = nx * pitchC + ny * pitchS;
      const ty = ny * pitchC - nx * pitchS;
      const tz = nz * bankC + ty * bankS;
      out[i+3] = tx * yawC + tz * yawS;
      out[i+4] = ty * bankC - nz * bankS;
      out[i+5] = tz * yawC - tx * yawS;
    }
  }

  window.VesselGuide = {createGuide, portrait, deform};
})();
