// Original score. Each line spans one bar of 6/8: bass, harmony, then melody.
// A zero sustains the preceding note; a dash (-1) leaves a breath.
const bars = [
  [50,[57,62,65],[69,74,0,77,76,0]],
  [48,[55,59,64],[74,0,72,67,0,-1]],
  [43,[55,59,64],[67,71,74,76,0,74]],
  [53,[57,62,65],[77,0,0,76,74,-1]],
  [52,[55,59,62],[71,74,76,79,0,0]],
  [50,[57,62,65],[77,76,74,69,0,72]],
  [47,[55,59,62],[74,0,67,71,74,0]],
  [48,[55,59,64],[76,0,0,-1,72,74]],
  [55,[59,62,64],[79,0,76,74,71,0]],
  [45,[57,62,65],[77,0,74,69,0,65]],
  [48,[55,59,64],[67,72,76,74,0,69]],
  [50,[57,62,65],[74,0,0,62,0,-1]]
];
const eighth = 60 / (94 * 3), rate = 22050;
const sine = Float32Array.from({length:2048}, (_, i) => Math.sin(i * Math.PI / 1024));
const colors = {
  felt: [.018,.16,.30,.32], reed: [.045,.10,.24,.83],
  bell: [.009,.47,.11,.18], bass: [.021,.20,.05,.56], wood: [.004,.39,.19,.04]
};

function writeNote(buffer, at, note, duration, instrument, level, pan = 0) {
  const left = buffer.getChannelData(0), right = buffer.getChannelData(1);
  const [attack, second, third, sustain] = colors[instrument];
  const frequency = 440 * 2 ** ((note - 69) / 12);
  const stride = frequency * 2048 / rate;
  const count = Math.ceil(duration * rate), rise = Math.max(1, attack * rate);
  const decay = Math.exp(-3.8 / (duration * rate)), warm = Math.exp(-8 / (duration * rate));
  const release = Math.min(count * .4, rate * .115);
  const l = Math.sqrt((1 - pan) / 2) * level, r = Math.sqrt((1 + pan) / 2) * level;
  let index = Math.round(at * rate) % left.length, phase = 0, body = 1, overtone = 1;
  for (let i = 0; i < count; i++) {
    const env = Math.min(1, i / rise, (count - i) / release) * (sustain + (1 - sustain) * body);
    const sound = sine[phase & 2047] + overtone * (second * sine[(2 * phase) & 2047] + third * sine[(3 * phase) & 2047]);
    left[index] += l * env * sound;
    right[index] += r * env * sound;
    phase += stride; body *= decay; overtone *= warm;
    if (++index === left.length) index = 0;
  }
}

function arrange(context) {
  const buffer = context.createBuffer(2, Math.round(bars.length * 6 * eighth * rate), rate);
  bars.forEach(([bass,chord,melody], bar) => {
    const start = bar * 6 * eighth;
    writeNote(buffer, start, bass, eighth * 2.5, 'bass', .095);
    writeNote(buffer, start + 3 * eighth, bass + (bar % 3 === 2 ? 12 : 7), 1.65 * eighth, 'bass', .058);
    chord.forEach((note, i) => {
      writeNote(buffer, start + i * .16 * eighth, note, eighth * 5.4, 'reed', .034, (i - 1) * .38);
    });
    for (let step = 0; step < 6; step++) {
      const pitch = melody[step], at = start + step * eighth;
      if (step === 0 || step === 3) {
        writeNote(buffer, at + .008, 56, .095, 'wood', .056, step === 0 ? -.24 : .29);
      }
      if (pitch <= 0) continue;
      let end = step + 1;
      while (end < 6 && melody[end] === 0) end++;
      const length = eighth * (end - step + .18);
      writeNote(buffer, at, pitch, length, 'felt', .135, -.09);
      if (step === 0 && bar >= 8) writeNote(buffer, at + .018, pitch - 12, length * 1.4, 'reed', .037, .35);
    }
  });
  return buffer;
}

export function createChaseScore({onState} = {}) {
  let context, master, cueBuffer, lastCue = -Infinity, pauseTimer;
  let muted = false, focused = document.hasFocus(), dead = false, requested = null;
  const playing = () => !!context && context.state === 'running' && !muted && focused && !document.hidden && !dead;
  let lastState = '';
  function report() {
    const state = {muted, playing: playing()};
    const signature = JSON.stringify(state);
    if (lastState !== signature) { lastState = signature; onState?.(state); }
  }
  function sync(retry = false) {
    clearTimeout(pauseTimer);
    if (!context || dead) { report(); return; }
    const want = !muted && focused && !document.hidden;
    if (want) {
      if (requested !== true || (retry && context.state !== 'running')) {
        requested = true;
        context.resume().then(report, report);
      }
      master.gain.setTargetAtTime(.82, context.currentTime, .028);
    } else {
      requested = false;
      master.gain.setTargetAtTime(0, context.currentTime, .009);
      pauseTimer = setTimeout(() => {
        if (!dead && !requested && context.state !== 'closed') context.suspend().then(report, report);
      }, 45);
    }
    report();
  }
  function unlock() {
    if (dead || document.hidden) return;
    if (!context) {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return;
      try { context = new Audio(); } catch { return; }
      master = context.createGain(); master.gain.value = 0; master.connect(context.destination);
      context.addEventListener('statechange', report);
      const source = context.createBufferSource(), gain = context.createGain();
      source.buffer = arrange(context); source.loop = true;
      gain.gain.value = 0; source.connect(gain); gain.connect(master);
      gain.gain.setTargetAtTime(1, context.currentTime, .13);
      source.start();
    }
    sync(true);
  }
  function gesture(event) { if (event.isTrusted && !event.repeat && !playing()) unlock(); }
  function blur() { focused = false; sync(); }
  function focus() { focused = true; sync(true); }
  function visibility() { sync(true); }
  function toggle() {
    muted = !muted;
    if (!muted && !context) unlock();
    else sync(true);
    return muted;
  }
  function cue() {
    if (!playing() || context.currentTime - lastCue < .35) return;
    if (!cueBuffer) {
      cueBuffer = context.createBuffer(2, Math.ceil(rate * .55), rate);
      writeNote(cueBuffer, .009, 81, .15, 'bell', .126, -.25);
      writeNote(cueBuffer, .173, 86, .28, 'bell', .099, .26);
    }
    const sound = context.createBufferSource();
    sound.buffer = cueBuffer; sound.connect(master);
    sound.onended = () => sound.disconnect();
    lastCue = context.currentTime; sound.start();
  }
  function note(midi,duration,delay=0,instrument='bell') {
    if (!playing()) return;
    const sound=context.createBufferSource();
    sound.buffer=context.createBuffer(2,Math.ceil(rate*duration),rate);
    writeNote(sound.buffer,0,midi,duration,instrument,.16);
    sound.connect(master);
    sound.onended=()=>sound.disconnect();
    sound.start(context.currentTime+delay);
  }
  function hide(event) {
    if (event.persisted) { blur(); return; }
    dead = true; clearTimeout(pauseTimer);
    listeners.abort();
    if (context && context.state !== 'closed') context.close().catch(() => {});
    report();
  }
  function finish() {
    if (dead) return;
    listeners.abort();
    clearTimeout(pauseTimer);
    dead = true;
    if (context && context.state !== 'closed') {
      master.gain.setTargetAtTime(0, context.currentTime, .12);
      setTimeout(() => context.close().catch(() => {}), 700);
    }
  }
  const listeners = new AbortController(), options = {capture:true, signal:listeners.signal};
  for (const name of ['pointerdown','click','keydown']) window.addEventListener(name, gesture, options);
  window.addEventListener('blur', blur, options); window.addEventListener('focus', focus, options);
  window.addEventListener('pagehide', hide, options); window.addEventListener('pageshow', () => {
    focused = document.hasFocus(); sync(true);
  }, options);
  document.addEventListener('visibilitychange', visibility, options);
  queueMicrotask(report);
  return {unlock, cue, note, toggle, finish, get muted() { return muted; }, get playing() { return playing(); }};
}
