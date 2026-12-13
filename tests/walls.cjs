// Run after installing Playwright: node tests/walls.cjs [phone|desktop|controls]
// Set CHROME_PATH to use a local Chromium build. No server or audio needed.
const {chromium} = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const base = "https://localhost/game/";
const root = path.resolve(__dirname, "..");
const folder = "between-vessels/four-walls/";
const mode = process.argv[2] || "all";
const wrap = (src, script="") => '<meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}iframe{border:0;width:100%;height:100%}</style><script>'+script+'</script><iframe src="'+src+'"></iframe>';
const boot = "onmessage=e=>{if(e.data==='walls:ready') e.source.postMessage({type:'walls:enter',quiet:true,muted:true},location.origin)}";
async function serve(route) {
  const url = route.request().url();
  if (!url.startsWith(base)) return route.abort();
  const file = new URL(url).pathname.slice(new URL(base).pathname.length);
  const js = body=>route.fulfill({contentType:'application/javascript',body});
  const html = body=>route.fulfill({contentType:'text/html;charset=utf-8',body});
  if (file==='outer') return html(wrap('inner'));
  if (file==='inner') return html(wrap(folder+'index.html?from=vessels',boot));
  if (/(music|sound)\.js$/.test(file))
    return js('window.roomMusic=window.CeramicSound={select(){},unlock(){},play(){},toggle(){},mute(){}}');
  const full = path.resolve(root,file||'index.html');
  if (!full.startsWith(root+path.sep)) return route.abort();
  if (file === folder+'game.js') {
    // Observe the actual rendered camera. No puzzle state or inputs are changed.
    const code = await fs.readFile(full,'utf8');
    return js(code.replace('canvas.tabIndex = 0;', 'window.cam=camera; window.gpu=renderer; canvas.tabIndex = 0;'));
  }
  return route.fulfill({path:full});
}

async function check(browser,phone) {
  const width=phone?390:960,height=phone?844:540;
  const context=await browser.newContext({viewport:{width,height},isMobile:phone,hasTouch:phone,
    reducedMotion:phone || mode==='controls'?'reduce':'no-preference'});
  const errors=[];
  try {
    await context.route('**/*',serve);
    const page=await context.newPage();
    page.on('pageerror',e=>{console.log('ERROR',e.message.slice(0,200));errors.push(e.message)});
    page.setDefaultTimeout(35000);
    await page.goto(base+(phone?'outer':folder+'index.html'));
    const game=page.frames().find(f=>f.url().startsWith(base+folder));
    const at=n=>game.waitForFunction(n=>document.body.dataset.phase==='playing' && +document.body.dataset.rabbits===n,n);
    const camera=()=>game.evaluate(()=>({dir:cam.getWorldDirection(new THREE.Vector3()).toArray(),pos:cam.position.toArray()}));
    const click=(x,y)=>phone?page.touchscreen.tap(x,y):page.mouse.click(x,y);
    const shot=async label=>{if(process.env.WALL_SHOTS)await page.screenshot({path:path.join(process.env.WALL_SHOTS,(phone?'p-':'d-')+label+'.png')})};
    await at(1);
    const before=await camera();
    await shot('start');
    if (mode==='budget') {
      await page.mouse.move(150,230); await page.mouse.down();
      await page.mouse.move(535,190,{steps:3}); await page.mouse.up();
      await page.waitForTimeout(1000);
      const faces=await game.evaluate(()=>gpu.info.render.triangles);
      console.log('Faces looking into east gallery',faces);
      assert(faces<950000,'avoid millions of triangles on tiny distant dots');
      return;
    }
    if (phone) {
      // One thumb controls the stick while the other turns the camera.
      const cdp=await context.newCDPSession(page);
      const r=await game.locator('#stick').boundingBox();
      const thumb={id:1,x:r.x+r.width/2,y:r.y+10};
      const touch=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
      await touch('touchStart',[thumb]);
      await touch('touchStart',[thumb,{id:2,x:150,y:380}]);
      await touch('touchMove',[thumb,{id:2,x:240,y:400}]);
      await page.waitForTimeout(350);
      await touch('touchEnd',[]);
      const moved=await camera();
      assert(moved.pos[2]<before.pos[2] && moved.dir[0]>before.dir[0]+.1,'second finger should pan while walking');
      await game.locator('#guide-walk').tap();
      await game.waitForFunction(()=>document.body.dataset.guiding==='false');
    }
    if(!phone) {
      await page.mouse.move(430,220); await page.mouse.down();
      await page.mouse.move(530,290,{steps:3});await page.mouse.up();
      await page.waitForTimeout(400);
      const after=await camera();
      console.log('Drag right/down',before.dir,after.dir);
      await page.mouse.move(530,290);await page.mouse.down();
      await page.mouse.move(430,220,{steps:3});await page.mouse.up();
      await page.waitForTimeout(400);
      await click(55,160);
      await page.waitForTimeout(250);
      const n=await game.locator('body').getAttribute('data-rabbits');
      console.log('After clicking unoccupied wall:',n);
      assert(after.dir[0]>before.dir[0] && after.dir[1]<before.dir[1],'drag right/down must look right/down');
      assert.equal(n,'1','wall taps do not advance');
      assert.deepEqual(after.pos,before.pos);
      if(mode==='controls'){
        await game.locator('#look').click();
        await game.waitForFunction(()=>document.pointerLockElement===document.querySelector('canvas'),null,{timeout:6000});
        await page.waitForTimeout(150);
        const locked=await camera();
        await page.mouse.move(745,115,{steps:4});
        await page.waitForTimeout(250);
        const turned=await camera();
        assert(Math.abs(turned.dir[0]-locked.dir[0])>.01,'pointer lock must allow movement without dragging');
        await page.keyboard.press("l");
        await game.waitForFunction(()=>!document.pointerLockElement);
        await page.keyboard.press("f");
        await page.waitForTimeout(250);
        await page.mouse.move(450,240);await page.mouse.down();
        await page.mouse.move(463,253);await page.mouse.up();
        await page.waitForTimeout(250);
        const aimed=await camera();
        await page.keyboard.press("Space");
        await at(4);
        assert.deepEqual((await camera()).dir,aimed.dir,'first split must not reset the camera');
        return;
      }
    }
    await click(width/2,height/2);
    await at(4);
    await page.keyboard.press("Space");
    await page.waitForTimeout(300);
    assert.equal(await game.locator('body').getAttribute('data-rabbits'),'4','blind Space cannot solve a distant puzzle');
    const button=id=>game.locator('#'+id);
    const press=id=>phone?button(id).tap():button(id).click();
    const settle=()=>game.evaluate(()=>new Promise(resolve=>
      requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
    if(!phone) {
      // Movement must stop when a key is released, even without a subsequent mouse event.
      for(const key of ['w','a','d','s']) {
        const {pos}=await camera();
        await page.keyboard.down(key);
        try {
          await game.waitForFunction(([x,,z])=>Math.hypot(cam.position.x-x,cam.position.z-z)>.05,pos);
        } finally { await page.keyboard.up(key); }
        await settle();
        const stopped=await camera();
        await settle();
        assert.deepEqual((await camera()).pos,stopped.pos,key+' keyup must stop walking');
      }
    }
    async function approach(n,label) {
      await at(n);
      assert(!await button('ending').isVisible(),'ending appeared before the last puzzle');
      await press('guide-walk');
      await game.waitForFunction(()=>document.body.dataset.guiding==='false');
      await settle();
      await shot(label);
    }
    async function directions(count) {
      await press('hint-btn');
      await button('feedback').waitFor({state:'visible'});
      const hint=await button('feedback').innerText();
      const names=hint.match(/[左中右]/g)||[];
      assert.equal(names.length,count,'unexpected hint: '+hint);
      return names.map(name=>'左中右'.indexOf(name));
    }
    async function choose(station,i) {
      // Project a real target onto the canvas and exercise the pointer hit test.
      const name=station+'-'+i;
      const [x,y,z]=await game.evaluate(name=>{
        const mesh=scene.getObjectByName(name);
        if(!mesh)throw Error('missing mesh '+name);
        const p=mesh.getWorldPosition(new THREE.Vector3()).project(cam);
        const r=document.querySelector('canvas').getBoundingClientRect();
        return [r.left+(p.x+1)*r.width/2,r.top+(1-p.y)*r.height/2,p.z];
      },name);
      assert(x>0 && x<width && y>0 && y<height && Math.abs(z)<=1,name+' must be in view');
      await click(x,y);
    }
    await approach(4,'blue');
    const [odd]=await directions(1);
    await choose('blue',(odd+1)%3);
    await settle();
    assert.equal(await game.locator('body').getAttribute('data-rabbits'),'4','wrong rabbit cannot advance');
    assert.equal(await game.locator('body').getAttribute('data-phase'),'playing');
    await shot('blue-retry');
    await choose('blue',odd);
    await approach(16,'gold');
    const sizes=await directions(3);
    assert.equal(new Set(sizes).size,3,'size order must include each rabbit once');
    await choose('gold',sizes[2]);
    assert.equal(await game.locator('body').getAttribute('data-rabbits'),'16');
    for(const i of sizes)await choose('gold',i);
    await approach(64,'red');
    if (phone) {
      for(const i of await directions(3))await choose('red',i);
    } else {
      // Read the illuminated stands as a player would, including repeated flashes.
      const sequence=await game.evaluate(()=>new Promise((resolve,reject)=>{
        let previous=-1,order=[],began=performance.now();
        function read(){
          const current=[0,1,2].findIndex(i=>scene.getObjectByName("lamp-"+i)?.material.color.getHex()===0xffc61c);
          if(previous!==current && current>=0)order.push(current);
          previous=current;
          if(order.length===3 && current<0)resolve(order);
          else if(performance.now()-began>22000)reject(Error("echoes missing: "+order));
          else requestAnimationFrame(read);
        }
        read();
      }));
      await game.waitForFunction(()=>document.querySelector('#instruction').textContent.includes('0 / 3'));
      for(const i of sequence)await choose('red',i);
    }
    await approach(256,'triptych');
    for(const i of [0,1,1,2,2,2])await choose('tile',i);
    await approach(1024,'ceiling');
    await click(width/2,height/2);
    await game.locator('body[data-phase="complete"][data-rabbits="4096"]').waitFor({state:'attached'});
    await button('ending').waitFor({state:'visible'});
    await shot('ending');
    await press('view-art');
    await button('ending').waitFor({state:'hidden'});
    await button('show-ending').waitFor({state:'visible'});
    await shot('art');
    await press('show-ending');
    await button('ending').waitFor({state:'visible'});
    if(phone) {
      // Going home must replace the entire nested game, not only the last iframe.
      await press('home');
      await page.waitForURL(base);
      await page.locator('#start').waitFor({state:'visible'});
      assert.equal(page.frames().length,1);
      await shot('home');
    } else {
      await press('play-again');
      await at(1);
      assert(!await button('ending').isVisible());
      assert(!await button('show-ending').isVisible());
      await shot('replay');
      await click(width/2,height/2);
      await at(4);
    }
    assert.deepEqual(errors,[]);
  }finally{await context.close()}
}
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||undefined,
    args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--mute-audio']});
  try{
    if(mode!=='phone')await check(browser,false);
    if(mode==='all'||mode==='phone')await check(browser,true);
    console.log('PASS',mode);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
