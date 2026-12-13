// Run node tests/vessels-cursor.cjs with Playwright. CHROME_PATH may select a local browser.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const base = 'https://localhost/game/';
const room = 'between-vessels/';
const silent = 'window.roomMusic = window.CeramicSound = new Proxy({muted:true}, {get:(o,k)=>o[k]??(()=>{})})';

async function serve(route) {
  const url = route.request().url();
  if (!url.startsWith(base) || url.endsWith('.score.js')) return route.abort();
  const name = decodeURIComponent(new URL(url).pathname.slice('/game/'.length));
  if (name === 'gallery') return route.fulfill({
    contentType:'text/html; charset=utf-8',
    body:'<body><script>'+silent+'</script><script src="red-studio/源文件/花心出口.js" data-vessels="'+room+'index.html"></script>'+
         '<script>dispatchEvent(new CustomEvent("gallery:portal",{detail:{quiet:true}}))</script>'
  });
  if (/\/(music|sound)\.js$/.test(name)) return route.fulfill({contentType:'application/javascript', body:silent});
  const file = path.resolve(root, name);
  if (!file.startsWith(root + path.sep)) return route.abort();
  if (process.env.VESSELS_PUBLIC_ASSETS && /^between-vessels\/(?:reference\.png|(?:model-assets|pigments|rabbit-asset|solids|outlines|guide|scene)\.js)$/.test(name))
    return route.continue({url:'https://sherwinjing.github.io/wanxiang-gallery/'+name});
  return route.fulfill({path:file});
}

async function check(browser, embedded) {
  const context = await browser.newContext({viewport:{width:840,height:500}, reducedMotion:'reduce'});
  try {
    await context.route('**/*', serve);
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e=>{ console.error(e.message.slice(0,180)); errors.push(e.message); });
    await page.goto(base + (embedded ? 'gallery' : room + 'index.html'));
    const game = embedded ? page.frameLocator('#vessels') : page;
    const canvas = game.locator('#scene');
    const start = game.locator('#start');
    if (!embedded) await start.click();
    const cursor = () => canvas.evaluate(el=>{
      const target = document.elementFromPoint(innerWidth/2, innerHeight/2);
      return [target.id, getComputedStyle(target).cursor, document.pointerLockElement === el];
    });
    await game.locator('#reticle').waitFor();
    const state = await cursor();
    if (embedded) assert.equal(state[2], false, 'automatic entry should not request pointer lock');
    assert.deepEqual(state.slice(0,2), ['scene','none'], 'only the reticle should be visible on the scene');
    await page.keyboard.press('Escape');
    await start.waitFor();
    assert.equal(await start.evaluate(el=>getComputedStyle(el).cursor), 'pointer');
    assert.notEqual((await cursor())[1], 'none', 'pause must restore the pointer');
    // A browser may decline lock even when the player clicks Resume.
    await canvas.evaluate(el=>{ el.requestPointerLock = ()=>Promise.reject(new Error('denied')); });
    await start.click();
    await game.locator('#reticle').waitFor();
    assert.deepEqual(await cursor(), ['scene','none',false]);
    const waypoint = game.locator('#waypoint');
    const old = await waypoint.evaluate(el=>el.style.left);
    await page.mouse.move(405,240);
    await page.mouse.down();
    await page.mouse.move(485,240,{steps:4});
    await page.mouse.up();
    await waypoint.evaluate(async (el,old)=>{
      for (let n=0; n<20 && el.style.left===old; ++n) await new Promise(requestAnimationFrame);
    },old);
    assert.notEqual(await waypoint.evaluate(el=>el.style.left),old,'drag look should still work');
    await game.locator('#pause').click();
    await start.waitFor();
    assert.deepEqual(errors,[]);
    console.log('PASS', embedded ? 'portal entry' : 'standalone', 'and unlocked drag');
  } finally { await context.close(); }
}

(async()=>{
  const browser = await chromium.launch({headless:true, executablePath:process.env.CHROME_PATH || undefined,
    args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--mute-audio']});
  try {
    await check(browser,true);
    await check(browser,false);
  } finally { await browser.close(); }
})().catch(e=>{ console.error(e); process.exitCode=1; });
