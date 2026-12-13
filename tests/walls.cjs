// Install Playwright and run node tests/walls.cjs. CHROME_PATH may select a local browser.
const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const path=require("node:path");
const base="https://localhost/game/", folder="between-vessels/four-walls/";
const root=path.resolve(__dirname,"..");
const wrap=(src,script="")=>'<meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}iframe{border:0;width:100%;height:100%}</style><script>'+script+'</script><iframe src="'+src+'"></iframe>';
const boot="onmessage=e=>{if(e.data==='walls:ready') e.source.postMessage({type:'walls:enter',quiet:true,muted:true},location.origin)}";
async function serve(route){
  const url=route.request().url();
  if(!url.startsWith(base)||url.endsWith('.score.js'))return route.abort();
  const file=new URL(url).pathname.slice('/game/'.length);
  const html=body=>route.fulfill({contentType:'text/html;charset=utf-8',body});
  if(file==='outer')return html(wrap('inner'));
  if(file==='inner')return html(wrap(folder+'index.html?from=vessels',boot));
  if(/(music|sound)\.js$/.test(file))
    return route.fulfill({contentType:'application/javascript',body:'window.roomMusic=window.CeramicSound={select(){},unlock(){},play(){},toggle(){},mute(){}}'});
  const full=path.resolve(root,file||'index.html');
  if(!full.startsWith(root+path.sep))return route.abort();
  return route.fulfill({path:full});
}

async function check(browser,phone){
  const width=phone?390:1280, height=phone?844:760;
  const context=await browser.newContext({viewport:{width,height},isMobile:phone,hasTouch:phone,
    reducedMotion:phone?'reduce':'no-preference',acceptDownloads:true});
  const errors=[];
  try{
    await context.route('**/*',serve);
    const page=await context.newPage();
    page.on('pageerror',e=>{console.error(e.message.slice(0,240));errors.push(e.message)});
    page.on('console',m=>{
      if(m.type()==='error'&&/WebGL|shader|framebuffer/i.test(m.text())){
        errors.push(m.text());console.error(m.text().slice(0,500));
      }
    });
    page.setDefaultTimeout(55000);
    await page.goto(base+(phone?'outer':folder+'index.html'));
    const game=page.frames().find(f=>f.url().startsWith(base+folder));
    const id=name=>game.locator('#'+name);
    const phase=name=>game.locator('body[data-phase="'+name+'"]').waitFor({state:'attached'});
    const press=name=>phone?id(name).tap():id(name).click();
    const shot=async name=>{
      if(process.env.WALL_SHOTS)await page.screenshot({path:path.join(process.env.WALL_SHOTS,(phone?"phone-":"desk-")+name+".png")});
    };
    const visibleUI=async()=>{
      const viewport=page.viewportSize();
      assert.doesNotMatch(await game.locator('body').innerText(),/[\u3400-\u9fff]/,'no Chinese text overlays');
      for(const b of await game.locator('button:visible,a:visible').all()){
        const r=await b.boundingBox();
        assert(r&&r.x>=0&&r.y>=0&&r.x+r.width<=viewport.width+1&&r.y+r.height<=viewport.height+1,
          'control outside viewport: '+await b.getAttribute('id'));
      }
    };
    const settled=name=>id(name).evaluate(el=>Promise.all(el.getAnimations().map(a=>a.finished.catch(()=>{}))).then(()=>{}));
    await phase('roaming');
    const shutter=await id('shutter').elementHandle();
    const stage=async name=>{
      await phase(name);
      const free=["roaming","crossing","inside"].includes(name);
      await id(free?'jump':'shutter').waitFor({state:'visible'});
      assert(await shutter.evaluate(node=>node===document.getElementById('shutter')),'shutter replaced in '+name);
      await visibleUI();
    };
    const cdp=phone?await context.newCDPSession(page):null;
    const touch=(type,...touchPoints)=>cdp.send("Input.dispatchTouchEvent",{type:"touch"+type,touchPoints});
    const centerOf=async(name,number)=>{
      const r=await id(name).boundingBox();
      return {x:r.x+r.width/2,y:r.y+r.height/2,id:number};
    };
    await stage("roaming");
    await shot("gallery");
    const nearby=value=>game.locator('body[data-near="'+value+'"]').waitFor({state:'attached'});
    await nearby(true);
    // Register before the jump. A busy browser can finish the whole jump
    // between two Playwright selector polls.
    await game.evaluate(()=>{
      const body=document.body;
      const leave=new MutationObserver(()=>{
        if(body.dataset.near==="false"){
          window.leftCamera=true;
          leave.disconnect();
        }
      });
      leave.observe(body,{attributes:true,attributeFilter:["data-near"]});
    });
    const airborne=()=>game.waitForFunction(()=>window.leftCamera);
    if(phone){
      const stick=await centerOf("stick",1),jump=await centerOf("jump",3);
      const eye={x:width*.65,y:height*.48,id:2};
      await touch("Start",stick);
      stick.x+=33;
      await touch("Move",stick);
      await touch("Start",stick,eye);
      eye.x+=38;
      await touch("Move",stick,eye);
      await touch("Start",stick,eye,jump);
      await airborne();
      await shot("jump");
      await touch("End");
    }else{
      await page.keyboard.press("Space");
      await airborne();
      await shot("jump");
      await nearby(true);
      await page.mouse.move(720,345);await page.mouse.down();
      await page.mouse.move(340,353,{steps:6});await page.mouse.up();
      await shot('left');
      await page.keyboard.down('w');await nearby(false);await page.keyboard.up('w');
      await id('bearing').click();
      await shot("station");
    }
    await press("reset");
    await nearby(true);
    await press("raise");await stage("playing");
    if(phone)await press("lower");else await page.keyboard.press("Escape");
    await stage("roaming");
    if(phone)await press('raise');else await page.keyboard.press("e");
    await stage("playing");
    await page.waitForTimeout(400);
    await shot("initial");
    if(phone){
      for(const size of [{width:height,height:width},{width,height}]){
        await page.setViewportSize(size);
        await game.waitForFunction(({width,height})=>Math.abs(innerWidth-width)<=1 && Math.abs(innerHeight-height)<=1,size);
        await stage('playing');
        if(size.width>size.height)await shot('landscape');
      }
    }
    await press('reference');
    await game.locator('#reference[aria-expanded="true"]').waitFor();
    await settled('reference');
    await shot('reference');
    await press('reference');
    await game.locator('#reference[aria-expanded="false"]').waitFor();
    await settled('reference');
    // Hold forward through the threshold, then release before photographing
    // the first view of the new terrain. Never skip a door with a test hook.
    const forwardUntil=async condition=>{
      if(phone){
        const stick=await centerOf('stick',1);
        await touch('Start',stick);
        stick.y-=37;
        await touch('Move',stick);
      }else await page.keyboard.down('w');
      try{await condition();}
      finally{
        if(phone)await touch('End');
        else await page.keyboard.up('w');
      }
    };
    const enterPhoto=async aligned=>{
      await stage('crossing');
      assert(!await id('ending').isVisible(),'the photograph must be entered on foot');
      await shot(aligned?'gate':'wrong-gate');
      if(aligned&&!phone&&process.env.WALL_SHOTS){
        await forwardUntil(()=>game.evaluate(async()=>{
          let t=performance.now(),walk=0;
          while(walk<910){
            const now=await new Promise(requestAnimationFrame);
            walk+=Math.min(100,now-t);
            t=now;
          }
        }));
        await shot('portal');
      }
      await forwardUntil(()=>game.waitForFunction(()=>document.body.dataset.phase==="inside"));
      await stage('inside');
      await settled('light');
      await shot(aligned?'terrain':'wrong-terrain');
      assert.equal(await game.locator('body').getAttribute('data-falls'),'0');
      assert(!await id('ending').isVisible(),'entering the photograph is not the finish');
    };
    // An off-axis picture must still be enterable. Its broken path leads to
    // a fall and a respawn inside the same photograph rather than a victory.
    await press('shutter');
    await enterPhoto(false);
    await forwardUntil(()=>game.waitForFunction(()=>{
      const {phase,falls}=document.body.dataset;
      return phase!=="inside"||Number(falls)>0;
    }));
    assert.equal(await game.locator('body').getAttribute('data-phase'),'inside');
    assert(Number(await game.locator('body').getAttribute('data-falls'))>0);
    assert(!await id('ending').isVisible(),'a broken path cannot finish the game');
    if(phone)await press('jump');else await page.keyboard.press('Space');
    if(phone)await press('undo');else await page.keyboard.press('r');
    await stage('playing');
    // Steer using only the visible split-image alignment gauge, without accessing game state.
    const read=()=>game.evaluate(()=>{
      const rect=document.querySelector('#meter').getBoundingClientRect();
      const dot=document.querySelector('#pilot').getBoundingClientRect();
      return [(dot.left+dot.width/2-rect.left)/rect.width-.5,(dot.top+dot.height/2-rect.top)/rect.height-.5];
    });
    const drag=async(dx,dy)=>{
      const x=width*.5,y=height*.46;
      if(!phone){
        await page.mouse.move(x,y);await page.mouse.down();
        await page.mouse.move(x+dx,y+dy,{steps:5});await page.mouse.up();
      }else{
        const event=(type,touchPoints)=>cdp.send("Input.dispatchTouchEvent",{type,touchPoints});
        await event("touchStart",[{x,y}]);
        await event("touchMove",[{x:x+dx,y:y+dy}]);
        await event("touchEnd",[]);
      }
      await page.waitForTimeout(420);
    };
    const before=await read();
    assert(Math.hypot(...before)>.09,'start away from solution');
    const side=Math.min(width,height);
    const center=async()=>{
      await id('meter').waitFor({state:'visible'});
      for(let n=0;n<6;n++){
        const [x,y]=await read();
        // A sub-threshold drag is a tap, and would activate the shutter.
        if(Math.hypot(x,y)*side<(phone?7:4))break;
        await drag(-x*side,-y*side);
      }
    };
    const locked=name=>game.locator('body[data-phase="'+name+'"][data-focus="locked"]').waitFor({state:'attached'});
    await center();
    await locked('playing');
    await shot("aligned");
    if(phone)await press("shutter");else await page.keyboard.press('Space');
    await enterPhoto(true);
    if(!phone){
      // The same frame must also lead back to the original gallery.
      await page.keyboard.down('s');
      try{await phase('crossing');}finally{await page.keyboard.up('s')}
      await forwardUntil(()=>phase('inside'));
    }
    // The aligned path is walkable from its entrance all the way to the rabbit.
    await forwardUntil(()=>phase('complete'));
    await id('ending').waitFor({state:'visible'});
    await visibleUI();
    await settled('ending');
    await shot("finished");
    const download=page.waitForEvent('download');
    await press('save');
    const print=await download;
    assert.equal(await print.failure(),null);
    assert.match(print.suggestedFilename(),/\.png$/);
    if(process.env.WALL_SHOTS)await print.saveAs(path.join(process.env.WALL_SHOTS,(phone?'phone':'desk')+'-print.png'));
    if(!phone){
      await press('replay');await stage('roaming');
      await press('raise');await stage('playing');
      assert(Math.hypot(...await read())>.09);
      const old=await id('pilot').evaluate(node=>node.getBoundingClientRect().x);
      await page.keyboard.down('ArrowRight');
      try{
        await game.waitForFunction(x=>document.getElementById('pilot').getBoundingClientRect().x!==x,old);
      }finally{await page.keyboard.up('ArrowRight')}
    }else{
      await press('home');await page.waitForURL(base);
      assert.equal(page.frames().length,1);
      await page.locator('#start').waitFor();
    }
    assert.deepEqual(errors,[]);
    console.log('PASS',phone?'nested phone':'desktop');
  }finally{await context.close()}
}

(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||undefined,
    args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--mute-audio']});
  try{
    if(process.argv[2]!=='phone')await check(browser,false);
    if(process.argv[2]!=='desktop')await check(browser,true);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
