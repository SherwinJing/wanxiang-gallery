const svg = (size, marks) => `<svg aria-hidden="true" viewBox="0 0 ${size} ${size}">${marks}</svg>`;
const movement = new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowLeft','ArrowDown','ArrowRight','KeyQ','KeyE','ShiftLeft','ShiftRight']);

export function walkInput({stage, canvas, held, score, onInteract}) {
  const pad = {x:0, y:0};
  function control(tag, id, label, html, parent=stage) {
    const element = document.createElement(tag);
    element.id = id;
    if (tag === 'button') element.type = 'button';
    element.setAttribute('aria-label', label);
    element.innerHTML = html;
    parent.appendChild(element);
    return element;
  }
  const stick = control('div', 'walk-pad', '拖动摇杆行走，也可用方向键或 W A S D 行走，Q E 转向，Shift 加速',
    svg(80,'<path d="m35 13 5-5 5 5m22 22 5 5-5 5M45 67l-5 5-5-5M13 45l-5-5 5-5"/>') +
    '<span class="walk-thumb">' + svg(24,'<ellipse cx="9" cy="13.8" rx="2.5" ry="4.2" transform="rotate(-17 9 14)"/><ellipse cx="15.5" cy="9" rx="2.3" ry="3.7" transform="rotate(14 15 9)"/>') + '</span>',stage.querySelector('.dock'));
  stick.setAttribute('role','group'); stick.tabIndex = 0;
  canvas.setAttribute('aria-label','画室。方向键或 W A S D 行走，Q E 或拖动画面转身，Shift 加速，按空格与身边的物品互动。');
  const musicButton = control('button', 'score-toggle', '背景音乐',
    svg(28,'<path d="M10 20V8l12-3v12M10 10.5l12-3"/><ellipse cx="7" cy="20.5" rx="3" ry="2.2"/><ellipse cx="19" cy="17.5" rx="3" ry="2.2"/><path class="score-slash" d="m3 3 22 22"/>'));
  const thumb = stick.querySelector('.walk-thumb');
  let pointer = null, musicIntent = null, originX, originY, radius;
  let paintedPlaying = !!score.playing, pendingPlaying = paintedPlaying, paintFrame = 0;

  function position(e) {
    const dx = e.clientX - originX, dy = e.clientY - originY;
    const distance = Math.hypot(dx, dy);
    const travel = Math.min(1, Math.max(0, (distance / radius - .16) / .84));
    const amount = travel * (.5 + .5 * travel);
    pad.x = distance ? amount * dx / distance : 0;
    pad.y = distance ? -amount * dy / distance : 0;
    thumb.style.transform = `translate(${pad.x * radius * .66}px,${-pad.y * radius * .66}px)`;
  }
  function release() {
    const old = pointer;
    pointer = null; pad.x = 0; pad.y = 0;
    thumb.style.transform = ''; delete stick.dataset.touched;
    if (old !== null && stick.hasPointerCapture(old)) stick.releasePointerCapture(old);
  }
  stick.addEventListener('pointerdown', e => {
    if (pointer !== null || e.button !== 0) return;
    e.preventDefault(); pointer = e.pointerId;
    const box = stick.getBoundingClientRect();
    radius = box.width * .35;
    originX = box.left + box.width / 2; originY = box.top + box.height / 2;
    // Resting a finger on the thumb is neutral. The outer arrows still move immediately.
    if (Math.hypot(e.clientX - originX, e.clientY - originY) <= thumb.offsetWidth / 2) {
      originX = e.clientX; originY = e.clientY;
    }
    stick.setPointerCapture(pointer); stick.dataset.touched = ''; position(e);
  });
  stick.addEventListener('pointermove', e => { if (e.pointerId === pointer) position(e); });
  for (const type of ['pointerup','pointercancel','lostpointercapture']) {
    stick.addEventListener(type, e => { if (e.pointerId === pointer) release(); });
  }
  // Audio unlocks during window capture. Remember the switch the player actually saw.
  musicButton.addEventListener('pointerdown', e => { if (e.button === 0) musicIntent = !paintedPlaying; });
  musicButton.addEventListener('keydown', e => {
    if (!e.repeat && (e.code === 'Space' || e.key === 'Enter')) musicIntent = !paintedPlaying;
  });
  musicButton.addEventListener('pointercancel', () => { musicIntent = null; });
  musicButton.addEventListener('blur', () => { musicIntent = null; });
  musicButton.addEventListener('click', () => {
    const turnOn = musicIntent ?? !paintedPlaying;
    musicIntent = null;
    if (turnOn) {
      if (score.muted) score.toggle();
      else score.unlock();
    } else if (!score.muted) score.toggle();
    music(score);
  });

  window.addEventListener('keydown', e => {
    if (stage.dataset.room || e.altKey || e.metaKey || e.ctrlKey || e.isComposing) return;
    const target = e.target;
    if (target?.isContentEditable || target?.closest?.('select,textarea,dialog[open]')) return;
    if (target?.closest?.('input,[role="slider"]') && !/^(Key[WASDQE]|ShiftLeft|ShiftRight)$/.test(e.code)) return;
    if (movement.has(e.code)) {
      e.preventDefault(); e.stopPropagation();
      if (e.repeat) return;
      if (!e.code.startsWith('Shift') && target !== canvas && stage.contains(target)) canvas.focus({preventScroll:true});
      held.add(e.code); return;
    }
    if (e.code !== 'Space' || target?.closest?.('button,a[href],[role="button"]')) return;
    e.preventDefault(); e.stopPropagation();
    if (!e.repeat) onInteract();
  }, true);
  window.addEventListener('keyup', e => held.delete(e.code), true);
  function reset() {
    held.clear(); release();
  }
  window.addEventListener('blur', reset);
  window.addEventListener('pagehide', reset);
  document.addEventListener('visibilitychange', () => { if (document.hidden) reset(); });

  function music(state) {
    const mode = state.muted ? 'muted' : state.playing ? 'playing' : 'ready';
    stage.dataset.music = mode;
    musicButton.setAttribute('aria-pressed', String(!!state.playing));
    pendingPlaying = !!state.playing;
    if (!paintFrame) paintFrame = requestAnimationFrame(() => { paintedPlaying = pendingPlaying; paintFrame = 0; });
  }
  music(score);
  return {pad, reset, music};
}
