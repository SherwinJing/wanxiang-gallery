// The active page owns both frames, including for file:// where their origins are opaque.
(()=>{
  if(window!==parent && !document.getElementById('stage'))return;
  const source=document.currentScript.dataset.vessels+'?from=wanxiang';
  let frame,ready=false,arrival,started=false,failed=false,timer;
  function preload(){
    if(frame)return;
    window.roomMusic.prepare('vessels');
    frame=document.createElement('iframe');
    frame.id='vessels';frame.title='瓶与瓶之间';
    frame.inert=true;frame.allowFullscreen=true;
    frame.style.cssText='position:fixed;inset:0;width:100%;height:100%;border:0;z-index:100;opacity:0';
    frame.src=source;
    document.body.appendChild(frame);
  }
  function enter(){
    if(!ready||!arrival||started)return;
    started=true;
    frame.contentWindow.postMessage(arrival,'*');
  }
  function retry(){
    if(!arrival||document.getElementById('retry-vessels'))return;
    clearTimeout(timer);
    const button=document.createElement('button');
    button.id='retry-vessels';button.setAttribute('aria-label','重新载入瓶与瓶之间');
    button.style.cssText='position:fixed;bottom:18%;left:50%;transform:translateX(-50%);z-index:101;width:52px;height:52px;border:0;border-radius:50%;background:#ffebbf;color:#173675;font-size:30px;cursor:pointer';
    button.textContent='↻';
    button.onclick=()=>{
      button.remove();frame.remove();frame=null;
      started=ready=failed=false;preload();timer=setTimeout(retry,12000);
    };
    document.body.appendChild(button);
  }
  function reveal(){
    clearTimeout(timer);
    document.getElementById('retry-vessels')?.remove();
    window.dispatchEvent(new Event('vessels:opening'));
    window.roomMusic.select('vessels',1.95);
    for(const other of document.body.children)if(other!==frame)other.inert=true;
    frame.inert=false;frame.style.opacity='1';
    const fade=arrival.quiet||!CSS.supports('mask-image','radial-gradient(black,transparent)');
    if(!fade)frame.style.mask='radial-gradient(circle closest-side,black 80%,transparent) center / 180vmax 180vmax no-repeat';
    const wipe=fade
      ? frame.animate([{opacity:0},{opacity:1}],{duration:240})
      : frame.animate([{maskSize:'2vmax 2vmax',opacity:.25},{maskSize:'180vmax 180vmax',opacity:1}],
          {duration:1500,easing:'cubic-bezier(.46,.09,.32,1)'});
    frame.focus();
    wipe.onfinish=()=>{
      frame.style.mask='';
      document.getElementById('wanxiang')?.remove();
    };
  }
  window.addEventListener('gallery:ready',preload,{once:true});
  window.addEventListener('gallery:portal',e=>{
    const quiet=e.detail.quiet??window.galleryGame?.getState().motionPaused;
    arrival={type:'vessels:enter',quiet,muted:window.roomMusic.muted};
    if(failed){retry();return;}
    preload();timer=setTimeout(retry,12000);enter();
  },{once:true});
  window.addEventListener('message',e=>{
    if(!frame||e.source!==frame.contentWindow)return;
    if(!frame.inert&&e.data==='walls:prepare')window.roomMusic.prepare('walls');
    if(!frame.inert&&e.data==='walls:visible')window.roomMusic.select('walls',1.7);
    if(!frame.inert&&e.data?.type==='vessels:audio'){
      window.roomMusic.mute(e.data.muted);
      window.roomMusic.pause(e.data.paused);
    }
    if(e.data==='vessels:ready'){ready=true;enter();}
    if(e.data==='vessels:visible'&&started&&frame.inert)reveal();
    if(e.data==='vessels:error'){failed=true;retry();}
  });
})();
