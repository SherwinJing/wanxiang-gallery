// Loaded after the gallery's own controls and renderer.
(()=>{
  const embedded=parent!==window;
  const icon=path=>'<svg viewBox="0 0 32 32" aria-hidden="true"><path d="'+path+'"/></svg>';
  const play=icon('M10 6l15 10-15 10z'),jump=icon('M16 24V5m-7 7 7-7 7 7M6 22c-6 6 26 6 20 0');
  const entryButton=document.getElementById('enter'),home=document.getElementById('reset');
  const motionButton=document.getElementById('motion');
  const arrows={KeyW:'M16 26V6m-8 8 8-8 8 8',KeyS:'M16 6v20m-8-8 8 8 8-8',KeyA:'M26 16H6m8-8-8 8 8 8',KeyD:'M6 16h20m-8-8 8 8-8 8'};
  const directions={ArrowUp:'KeyW',ArrowDown:'KeyS',ArrowLeft:'KeyA',ArrowRight:'KeyD'};
  window.addEventListener('keydown',e=>{
    if(!playing||!directions[e.code]||e.altKey||e.metaKey||e.ctrlKey)return;
    e.preventDefault();pressed.add(directions[e.code]);
  });
  window.addEventListener('keyup',e=>pressed.delete(directions[e.code]));
  for(const b of document.querySelectorAll('#touch button')){
    const k=b.dataset.key;
    b.innerHTML=k==='Space'?jump:icon(arrows[k]);
  }
  const replay=icon('M7 12a10 10 0 1 1-1 9M7 5v8h8');
  home.innerHTML=replay;
  entryButton.innerHTML=play;
  motionButton.innerHTML=icon('M11 7v18M21 7v18')+play;

  if(!embedded){
    const button=document.getElementById('music'),score=window.roomMusic;
    button.hidden=false;
    score.observe(({muted})=>{
      button.setAttribute('aria-pressed',String(!muted));
      button.innerHTML=icon('M11 21V9L24 6V18M11 21a3 2 0 1 1-6 0a3 2 0 1 1 6 0M24 18a3 2 0 1 1-6 0a3 2 0 1 1 6 0'+(muted?'M5 5L27 27':''));
    });
    button.onclick=()=>score.toggle();
    entryButton.addEventListener('click',()=>{
      if(!score.room){score.select('gallery');score.unlock();score.prepare('vessels');}
    });
  }
  const playback=new MutationObserver(()=>{
    if(window.gallerySleeping||portalReached)return;
    if(embedded)parent.postMessage({type:'wanxiang:pause',paused:!playing},'*');
    else window.roomMusic.pause(!playing);
  });
  playback.observe(document.body,{attributes:true,attributeFilter:['class']});

  function enterRoom(){
    window.gallerySleeping=false;clearInput();resetPosition();begin(false);
    window.focus();
  }
  if(embedded)window.addEventListener('message',e=>{
    if(e.source===parent&&e.data==='redroom:arrive'&&window.galleryGame)enterRoom();
  });
  window.addEventListener('gallery:portal',e=>{
    if(window.gallerySleeping)return;
    playing=false;clearInput();window.gallerySleeping=true;
    if(document.pointerLockElement)document.exitPointerLock();
    document.body.classList.remove('playing');
    document.body.dataset.complete='true';
    reticle.hidden=true;
    if(embedded)parent.postMessage({type:'wanxiang:portal',detail:e.detail,quiet:motionPaused},'*');
  });
  const ready=new MutationObserver(()=>{
    if(document.body.dataset.error){
      ready.disconnect();
      entryButton.setAttribute('aria-label','重新加载万相回旋');
      entryButton.innerHTML=replay;
      entryButton.disabled=false;entryButton.onclick=()=>location.reload();
      if(embedded)parent.postMessage({type:'wanxiang:error'},'*');
      return;
    }
    if(!window.galleryGame)return;
    ready.disconnect();
    if(!embedded){window.dispatchEvent(new Event('gallery:ready'));return;}
    // Capture the first rendered frame before the WebGL drawing buffer is cleared.
    const preview=document.querySelector('canvas').toDataURL('image/jpeg',.93);
    window.gallerySleeping=true;
    parent.postMessage({type:'wanxiang:ready',preview},'*');
  });
  ready.observe(document.body,{attributes:true,attributeFilter:['data-ready','data-error']});
  if(window.galleryGame||document.body.dataset.error)document.body.dataset.ready=String(!!window.galleryGame);
})();
