"use strict";

(() => {
  let enabled = true;
  let context;
  let output;
  const voices = new Set();
  const lastHit = new Map();

  function unlock() {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!enabled || !Audio) return;
    try {
      if (!context || context.state === "closed") {
        context = new Audio();
        output = context.createGain();
        output.gain.value = .28;
        output.connect(context.destination);
        lastHit.clear();
      }
      if (context.state !== "running") context.resume().catch(() => {});
    } catch {
      context = null;
    }
  }

  function toggle() {
    enabled = !enabled;
    if (enabled) {
      unlock();
    } else if (context && context.state !== "closed") {
      const now = context.currentTime;
      output.gain.setTargetAtTime(0, now, .005);
      for (const voice of voices) voice.stop(now + .03);
      lastHit.clear();
    }
    if (enabled && context) output.gain.setTargetAtTime(.28, context.currentTime, .005);
    return enabled;
  }

  function tone(pitch, level, duration, delay = 0, endPitch = pitch) {
    const start = context.currentTime + delay;
    const end = start + duration;
    const voice = context.createOscillator();
    const envelope = context.createGain();
    voice.frequency.setValueAtTime(pitch, start);
    voice.frequency.exponentialRampToValueAtTime(endPitch, end);
    envelope.gain.setValueAtTime(0, start);
    envelope.gain.linearRampToValueAtTime(level, start + .006);
    envelope.gain.exponentialRampToValueAtTime(.0001, end);
    voice.connect(envelope);
    envelope.connect(output);
    voices.add(voice);
    voice.onended = () => {
      voices.delete(voice);
      voice.disconnect();
      envelope.disconnect();
    };
    voice.start(start);
    voice.stop(end + .01);
  }

  function ceramic(pitch, level, duration, delay = 0) {
    // Slightly inharmonic upper modes decay first, leaving a round clay resonance.
    tone(pitch, level, duration, delay);
    tone(pitch * 2.63, level * .29, duration * .47, delay);
    tone(pitch * 4.14, level * .12, duration * .24, delay);
  }

  function play(cue, variation = 0) {
    if (!enabled || context?.state !== "running") return;
    const now = context.currentTime;
    const gap = cue === "land" ? .17 : .105;
    if (now - (lastHit.get(cue) ?? -Infinity) < gap) return;
    lastHit.set(cue, now);
    switch (cue) {
      case "jump":
        tone(246, .15, .18, 0, 415);
        tone(492, .06, .12, .015, 660);
        break;
      case "land":
        ceramic(236 + 12 * Math.sin(variation * 2.3), .25, .36);
        tone(116, .19, .12, 0, 79);
        break;
      case "flip": {
        const rising = variation < 0;
        tone(rising ? 196 : 392, .21, .49, 0, rising ? 587 : 131);
        ceramic(rising ? 587 : 294, .18, .53, .13);
        break;
      }
      case "seal":
        ceramic(587, .24, .54);
        ceramic(880, .2, .72, .12);
        break;
      case "fall":
        tone(294, .16, .52, 0, 110);
        tone(220, .1, .39, .08, 82);
        break;
      case "dive":
        tone(544, .12, .71, 0, 104);
        tone(818, .09, .58, .054, 222);
        ceramic(988, .075, .59, .20);
        break;
      case "split": {
        const pitch = [440, 587, 698, 659, 880, 1174][variation];
        for (let i = 0; i < 4; i++)
          ceramic(pitch * [1, 1.5, 2, 3][i], .18 / (i+1), .48, i * .068);
        break;
      }
      case "win":
        [392, 494, 587, 784].forEach((pitch, index) => ceramic(pitch, .22, .93, index * .16));
        break;
    }
  }

  window.CeramicSound = { unlock, toggle, play };
})();
