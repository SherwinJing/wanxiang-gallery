// Loaded after the gallery's own controls and renderer.
(()=>{
  const embedded=parent!==window;
  const icon=path=>'<svg viewBox="0 0 32 32" aria-hidden="true"><path d="'+path+'"/></svg>';
  const play=icon('M10 6l15 10-15 10z'),jump=icon('M16 24V5m-7 7 7-7 7 7M6 22c-6 6 26 6 20 0');
  const entryButton=document.getElementById('enter'),home=document.getElementById('reset');
  const motionButton=document.getElementById('motion'),complete=document.getElementById('notice');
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
  complete.innerHTML=icon('M5 16l7 7L27 8');
  entryButton.innerHTML=play;
  motionButton.innerHTML=icon('M11 7v18M21 7v18')+play;

  function enterRoom(){
    window.gallerySleeping=false;clearInput();resetPosition();begin(false);
    window.focus();
  }
  if(embedded)window.addEventListener('message',e=>{
    if(e.source===parent&&e.data==='redroom:arrive'&&window.galleryGame)enterRoom();
  });
  home.addEventListener('click',e=>{
    if(!document.body.hasAttribute('data-complete'))return;
    // The ordinary reset handler only repositions an active player.
    e.stopImmediatePropagation();
    delete document.body.dataset.complete;
    complete.hidden=true;
    enterRoom();
  },true);
  window.addEventListener('gallery:portal',e=>{
    if(window.gallerySleeping)return;
    playing=false;clearInput();window.gallerySleeping=true;
    if(document.pointerLockElement)document.exitPointerLock();
    document.body.classList.remove('playing');
    document.body.dataset.complete='true';
    reticle.hidden=true;complete.hidden=false;
    if(embedded)parent.postMessage({type:'wanxiang:portal',detail:e.detail},'*');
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
    if(!embedded)return;
    // Capture the first rendered frame before the WebGL drawing buffer is cleared.
    const preview=document.querySelector('canvas').toDataURL('image/jpeg',.93);
    window.gallerySleeping=true;
    parent.postMessage({type:'wanxiang:ready',preview},'*');
  });
  ready.observe(document.body,{attributes:true,attributeFilter:['data-ready','data-error']});
  if(window.galleryGame||document.body.dataset.error)document.body.dataset.ready=String(!!window.galleryGame);
})();
