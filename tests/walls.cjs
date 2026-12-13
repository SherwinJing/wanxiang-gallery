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
    const state=()=>game.evaluate(()=>({...document.body.dataset}));
    const checkState=async expected=>{
      const actual=await state();
      for(const [key,value] of Object.entries(expected))
        assert.equal(actual[key],String(value),'unexpected '+key+' in '+JSON.stringify(actual));
    };
    const stage=async name=>{
      await phase(name);
      await id(name==='roaming'?'jump':'shutter').waitFor({state:'visible'});
      assert(await shutter.evaluate(node=>node===document.getElementById('shutter')),'shutter replaced in '+name);
      await visibleUI();
    };
    const cdp=phone?await context.newCDPSession(page):null;
    const touch=(type,...touchPoints)=>cdp.send("Input.dispatchTouchEvent",{type:"touch"+type,touchPoints});
    const centerOf=async(name,number)=>{
      const r=await id(name).boundingBox();
      return {x:r.x+r.width/2,y:r.y+r.height/2,id:number};
    };
    // Count simulated frames, not wall time, so software rendering doesn't cut a walk short.
    const frames=n=>game.evaluate(async count=>{
      while(count-->0)await new Promise(requestAnimationFrame);
    },n);
    const walkUntil=async (key,condition)=>{
      if(phone){
        const stick=await centerOf('stick',1);
        await touch('Start',stick);
        if(key==='a')stick.x-=37;
        else stick.y+=key==='w'?-37:37;
        await touch('Move',stick);
      }else await page.keyboard.down(key);
      try{await condition();}
      finally{
        if(phone)await touch('End');
        else await page.keyboard.up(key);
      }
    };
    const raise=async()=>{
      if(phone)await press('raise');else await page.keyboard.press('e');
      await stage('playing');
    };
    const snap=async (count,button=phone)=>{
      if(button)await press('shutter');else await page.keyboard.press('Space');
      await stage('roaming');
      await checkState({prints:count});
      await settled('light');
      await page.waitForTimeout(190);
    };
    const reset=async()=>{
      await press('reset');
      await stage('roaming');
      await checkState({prints:0,solved:false,grounded:true,floor:'gallery',falls:0});
    };
    await stage('roaming');
    await checkState({prints:0,grounded:true,floor:'gallery'});
    await shot('gallery');
    // Record a whole jump even if the player lands between two Playwright polls.
    await game.evaluate(()=>{
      const body=document.body;
      const jump=new MutationObserver(()=>{
        if(body.dataset.grounded==='false'){
          window.jumped=true;
          jump.disconnect();
        }
      });
      jump.observe(body,{attributes:true,attributeFilter:['data-grounded']});
    });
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
    }else await page.keyboard.press("Space");
    await game.waitForFunction(()=>window.jumped);
    await shot("jump");
    if(phone)await touch("End");
    await game.waitForFunction(()=>document.body.dataset.grounded==='true');

    // Strafe away from spawn. The camera can be raised and turned here, too.
    await reset();
    await walkUntil('a',()=>game.evaluate(async()=>{
      let prev=performance.now(),elapsed=0;
      while(elapsed<470){
        const now=await new Promise(requestAnimationFrame);
        elapsed+=Math.min(100,now-prev);
        prev=now;
      }
    }));
    await press('raise');await stage('playing');
    if(phone){
      const eye={x:width*.65,y:height*.46,id:2};
      await touch('Start',eye);
      eye.x-=141;
      await touch('Move',eye);
      await touch('End');
    }else{
      await page.mouse.move(720,345);await page.mouse.down();
      await page.mouse.move(340,353,{steps:6});await page.mouse.up();
    }
    await frames(3);
    await shot('off-angle');
    await snap(1,true);
    await checkState({solved:false,floor:'gallery'});
    await shot('side-print');

    await reset();
    await raise();
    if(phone)await press('lower');else await page.keyboard.press('Escape');
    await stage('roaming');
    await checkState({prints:0});
    await raise();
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

    // The starting view is off-axis. Its geometry is still walkable, and
    // a second exposure can grow from the first without resetting the world.
    assert.notEqual((await state()).focus,'locked');
    await snap(1);
    await checkState({solved:false,floor:'gallery'});
    await shot('first-print');
    await walkUntil('w',()=>game.waitForFunction(()=>{
      const {floor,grounded,falls,phase}=document.body.dataset;
      return (grounded==='true'&&floor==='print')||Number(falls)>0||phase!=='roaming';
    }));
    await frames(4);
    await checkState({phase:'roaming',prints:1,grounded:true,floor:'print',falls:0});
    await raise();
    await checkState({floor:'print',prints:1});
    await shot('on-print');
    // Turn on the new deck and expose a branching path toward the right wall.
    if(phone){
      const eye={x:width*.16,y:height*.50,id:2};
      await touch('Start',eye);
      eye.x+=252;
      await touch('Move',eye);
      await touch('End');
    }else{
      await page.mouse.move(320,355);await page.mouse.down();
      await page.mouse.move(835,369,{steps:7});await page.mouse.up();
    }
    await frames(3);
    await snap(2);
    await checkState({floor:'print',falls:0});
    await shot('extension');
    await walkUntil('w',()=>game.evaluate(async()=>{
      let prev=performance.now(),elapsed=0;
      while(elapsed<870){
        const now=await new Promise(requestAnimationFrame);
        elapsed+=Math.min(100,now-prev);
        prev=now;
      }
    }));
    await frames(4);
    await checkState({floor:'print',falls:0,grounded:true});
    await shot('branch');
    for(const count of [1,0]){
      if(phone)await press('undo');else await page.keyboard.press('r');
      await checkState({prints:count,phase:'roaming'});
    }

    // Find focus on foot while looking through the camera. Sample every
    // rendered frame and reverse if momentum carries us beyond the sweet spot.
    await reset();
    await raise();
    assert.notEqual((await state()).focus,'locked');
    for(const key of ['w','s','w']){
      await walkUntil(key,()=>game.waitForFunction(()=>{
        const {phase,focus,falls}=document.body.dataset;
        return focus==='locked'||phase!=='playing'||Number(falls)>0;
      }));
      await frames(6);
      await checkState({phase:'playing',falls:0});
      if((await state()).focus==='locked')break;
    }
    await checkState({focus:'locked',prints:0});
    await shot('aligned');
    await snap(1);
    await checkState({solved:true,falls:0});
    assert(!await id('ending').isVisible(),'the player must still walk to the rabbit');
    await shot('bridge');
    await walkUntil('w',()=>phase('complete'));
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
      await checkState({prints:0,solved:false,grounded:true,floor:'gallery',falls:0});
      await raise();
      assert.notEqual((await state()).focus,'locked');
      await page.keyboard.press("Escape");
      await stage('roaming');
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
