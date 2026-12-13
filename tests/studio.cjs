// node tests/studio.cjs [desktop|phone] with Playwright and optionally CHROME_PATH.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const path=require('node:path');
const fs=require('node:fs/promises');
const base='https://localhost/game/', root=path.resolve(__dirname,'..');
const silent='window.roomMusic=new Proxy({muted:true,playing:false},{get:(o,k)=>o[k]??(()=>{})})';
async function serve(route){
  const url=route.request().url();
  if(!url.startsWith(base)||url.endsWith('.score.js'))return route.abort();
  const name=decodeURIComponent(new URL(url).pathname.slice('/game/'.length));
  const file=path.resolve(root,name);
  if(!file.startsWith(root+path.sep))return route.abort();
  const js=body=>route.fulfill({contentType:'application/javascript',body});
  if(name.endsWith('/music.js'))return js(silent);
  if(name==='red-studio/游戏资源/画室.js'){
    // Observe the live Three.js camera without changing the input or the animation loop.
    const src=await fs.readFile(file,'utf8');
    const pattern=/new [\w$]+\(54,1,0?\.045,38\)/g;
    assert.equal(src.match(pattern)?.length,1);
    return js(src.replace(pattern,'(window.testEye=$&)'));
  }
  return route.fulfill({path:file});
}
async function run(browser,phone){
  const context=await browser.newContext({
    viewport:phone?{width:390,height:700}:{width:768,height:432},
    isMobile:phone,hasTouch:phone,reducedMotion:phone?'reduce':'no-preference'
  });
  const errors=[];
  try{
    const page=await context.newPage();
    await context.route('**/*',serve);
    page.on('pageerror',e=>{console.log(e.message.slice(0,180));errors.push(e.message)});
    await page.goto(base+'red-studio/index.html?room=red',{timeout:60000});
    const at=async view=>page.locator('#stage[data-view="'+view+'"]').waitFor();
    const nav=view=>page.locator('[data-view="'+view+'"][type="button"],nav [data-view="'+view+'"]').first().click();
    const frames=n=>page.evaluate(n=>new Promise(resolve=>{
      function tick(){if(--n<=0)resolve();else requestAnimationFrame(tick)}
      requestAnimationFrame(tick)
    }),n);
    const pose=()=>page.evaluate(()=>{
      const c=window.testEye;
      return {p:c.position.toArray(),d:c.getWorldDirection(c.position.clone()).toArray(),view:document.querySelector('#stage').dataset.view};
    });
    const dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
    const drag=async(x,y,dx,dy,steps=1,button='left')=>{
      await page.mouse.move(x,y);await page.mouse.down({button});
      await page.mouse.move(x+dx,y+dy,{steps});await page.mouse.up({button});
    };
    await page.locator('#load[hidden]').waitFor({state:'attached',timeout:75000});
    if(phone){
      const cdp=await context.newCDPSession(page);
      const r=await page.locator('#walk-pad').boundingBox();
      const touch=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
      const thumb={id:1,x:r.x+r.width/2,y:r.y+7};
      const start=await pose();
      await touch('touchStart',[thumb]);
      await touch('touchStart',[thumb,{id:2,x:142,y:303}]);
      await touch('touchMove',[thumb,{id:2,x:225,y:395}]);
      await frames(3);
      const moved=await pose();
      await touch('touchEnd',[]);
      await frames(3);
      const stopped=await pose();
      await frames(3);
      const idle=await pose();
      console.log('touch',start,moved);
      assert(moved.d[0]>start.d[0] && moved.d[1]<start.d[1] && dist(moved.p,start.p)>.05,'pan and walk simultaneously');
      assert(dist(idle.p,stopped.p)<.0001 && dist(idle.d,stopped.d)<.0001,'no drift after lift');
    }else{
      await page.locator('#stage[data-view=entry]:not([data-opening])').waitFor({timeout:50000});
      await frames(12);
      const start=await pose();
      await drag(285,160,120,80,4);
      await frames(3);
      const moved=await pose();
      await frames(5);
      const rest=await pose();
      console.log('down/right',start.d,moved.d,'drift',dist(moved.d,rest.d));
      const failures=[];
      if(!(moved.d[0]>start.d[0] && moved.d[1]<start.d[1]))failures.push('wrong drag direction');
      if(dist(moved.d,rest.d)>.0002)failures.push('post-release drift');
      await drag(405,240,-120,-80,4);
      await frames(4);
      const back=await pose();
      if(dist(start.d,back.d)>.002)failures.push('reversing the drag did not restore initial view');
      await nav('door');await frames(1);
      const transition=await pose();
      await drag(310,120,25,0);
      await frames(4);
      const after=await pose();
      console.log('interrupt',transition,after);
      if(dist(transition.p,after.p)>.65||dist(transition.d,after.d)>.85)failures.push('jumped to the destination on interrupt');
      await frames(4);
      if(dist((await pose()).d,after.d)>.0002)failures.push('camera kept moving after interruption');
      const rightBefore=await pose();
      await drag(285,155,-135,85,4,'right');
      await frames(3);
      const right=await pose();
      if(dist(rightBefore.d,right.d)<.2 || right.d[1]>=rightBefore.d[1])failures.push('right-button look failed');
      await nav('window');await at('window');
      await frames(1);
      const walkBefore=await pose();
      await page.keyboard.down('a');await frames(1);await page.keyboard.up('a');await frames(2);
      const walkAfter=await pose();
      console.log('walk takeover',walkBefore.p,walkAfter.p);
      if(dist(walkBefore.p,walkAfter.p)>1.3)failures.push('movement jumped to destination');
      await page.mouse.move(325,152);await page.mouse.down();
      await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
      const blur=await pose();
      await page.mouse.move(570,305);await page.mouse.up();await frames(3);
      if(dist(blur.d,(await pose()).d)>.0002)failures.push('stuck drag on blur');
      // A sharp reversal should leave the vertical limit immediately, even in one gesture.
      await page.mouse.move(339,160);await page.mouse.down({button:'right'});
      await page.mouse.move(340,605);await frames(1);
      const floor=await pose();
      await page.mouse.move(340,570);await frames(1);
      const reverse=await pose();
      await page.mouse.up({button:'right'});
      if(!(reverse.d[1]>floor.d[1]+.02))failures.push('sticky pitch limit');
      await page.locator('#reset').click();
      await page.mouse.move(300,145);
      const outside=await pose();
      await page.mouse.down();
      await page.mouse.move(365,195);await page.mouse.up();
      await frames(1);
      const entered=await pose();
      console.log('intro takeover',outside.p,entered.p);
      if(dist(outside.p,entered.p)>1.5 || !(entered.d[1]<outside.d[1]))failures.push('intro drag teleported or ignored');
      assert.deepEqual(failures,[]);
    }
    assert.deepEqual(errors,[]);
    console.log('PASS',phone?'phone':'desktop');
  }finally{await context.close()}
}
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||undefined,
    args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--mute-audio']});
  try{
    if(process.argv[2]!=='phone')await run(browser,false);
    if(process.argv[2]!=='desktop')await run(browser,true);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
