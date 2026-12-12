// Loaded after the gallery's own controls and renderer.
(()=>{
  const embedded=parent!==window;
  const style=document.createElement('style');
  style.textContent=`
    header,#keys,#entry p{display:none}
    #entry{min-width:0;bottom:12%;border:0;box-shadow:none;background:none}
    #toolbar{left:max(14px,env(safe-area-inset-left));bottom:max(14px,env(safe-area-inset-bottom))}
    #toolbar button,#touch button,#enter,#notice,#grab-hint{width:46px;height:46px;padding:0;display:grid;place-items:center;border:0;background:#f6ecd7;color:#213e78;border-radius:50%;box-shadow:0 1px 6px #25182b66;font-size:0}
    #enter{width:62px;height:62px}
    #entry[hidden],#notice[hidden],#grab-hint[hidden],body[data-complete] #motion{display:none}
    #notice,#grab-hint{width:58px;height:58px;top:74%;pointer-events:auto;cursor:pointer;background:#f4c568}
    #notice:disabled{opacity:1;cursor:default}
    button svg{width:26px;height:26px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linejoin:round;stroke-linecap:round;pointer-events:none}
    #motion[aria-pressed=true] svg:first-child,#motion[aria-pressed=false] svg:last-child{display:none}
    #touch button{width:44px;height:44px}
    @media(pointer:coarse){
      #toolbar{bottom:auto;top:max(12px,env(safe-area-inset-top))}
      body.playing #notice{display:none}
      #notice:not([hidden])~#touch [data-key="Space"]{background:#f4c568;outline:3px solid #fff0c6;outline-offset:3px}
    }
    @media(prefers-reduced-motion:no-preference){
      body[data-complete] canvas{animation:passage .6s ease-out forwards}
      @keyframes passage{to{transform:scale(1.22);filter:brightness(.68)}}
    }
  `;
  document.head.append(style);
  const icon=path=>'<svg viewBox="0 0 32 32" aria-hidden="true"><path d="'+path+'"/></svg>';
  const play=icon('M10 6l15 10-15 10z'),jump=icon('M16 24V5m-7 7 7-7 7 7M6 22c-6 6 26 6 20 0');
  const entryButton=document.getElementById('enter'),home=document.getElementById('reset');
  const motionButton=document.getElementById('motion'),jumpCue=document.getElementById('notice');
  function label(el,name,svg){el.setAttribute('aria-label',name);el.innerHTML=svg;}
  const arrows={KeyW:'M16 26V6m-8 8 8-8 8 8',KeyS:'M16 6v20m-8-8 8 8 8-8',KeyA:'M26 16H6m8-8-8 8 8 8',KeyD:'M6 16h20m-8-8 8 8-8 8'};
  const directions={ArrowUp:'KeyW',ArrowDown:'KeyS',ArrowLeft:'KeyA',ArrowRight:'KeyD'};
  window.addEventListener('keydown',e=>{
    if(!playing||!directions[e.code]||e.altKey||e.metaKey||e.ctrlKey)return;
    e.preventDefault();pressed.add(directions[e.code]);
  });
  window.addEventListener('keyup',e=>pressed.delete(directions[e.code]));
  for(const b of document.querySelectorAll('#touch button')){
    const k=b.dataset.key;
    label(b,b.getAttribute('aria-label')||'跳跃',k==='Space'?jump:icon(arrows[k]));
  }
  const replay=icon('M7 12a10 10 0 1 1-1 9M7 5v8h8');
  label(home,'回到展厅起点',replay);
  label(grabHint,'抓住触角',icon('M10 16V7a2 2 0 0 1 4 0v7V4a2 2 0 0 1 4 0v10-8a2 2 0 0 1 4 0v9-5a2 2 0 0 1 4 0v8q0 11-9 11c-5 0-7-4-12-11q-1-4 3-2l2 2z'));
  grabHint.addEventListener('click',grab);
  const forward=()=>label(jumpCue,'跳入漩涡，前往下一间',jump);
  forward();
  jumpCue.addEventListener('click',()=>{if(playing&&player.grounded)jumpQueued=true;});
  function buttons(){
    label(entryButton,'进入万相回旋',play);
    label(motionButton,motionPaused?'播放装置动态':'暂停装置动态',icon('M11 7v18M21 7v18')+play);
  }
  buttons();
  // The original controls rewrite their labels on pause and motion changes.
  const changes=new MutationObserver(()=>{
    if(!entryButton.querySelector('svg')||!motionButton.querySelector('svg'))buttons();
  });
  for(const b of [entryButton,motionButton])changes.observe(b,{childList:true});
  function enterRoom(){
    window.gallerySleeping=false;clearInput();resetPosition();begin(false);
    window.focus();
  }
  if(embedded)window.addEventListener('message',e=>{
    if(e.source===parent&&e.data==='redroom:arrive'&&window.galleryGame)enterRoom();
  });
  home.addEventListener('click',()=>{
    if(!document.body.hasAttribute('data-complete'))return;
    delete document.body.dataset.complete;
    jumpCue.disabled=false;jumpCue.hidden=true;forward();
    enterRoom();
  });
  window.addEventListener('gallery:portal',e=>{
    if(window.gallerySleeping)return;
    playing=false;clearInput();window.gallerySleeping=true;
    if(document.pointerLockElement)document.exitPointerLock();
    document.body.classList.remove('playing');
    document.body.dataset.complete='true';
    reticle.hidden=true;jumpCue.disabled=true;
    label(jumpCue,'已通过漩涡',icon('M5 16l7 7L27 8'));
    if(embedded)parent.postMessage({type:'wanxiang:portal',detail:e.detail},'*');
  });
  const ready=new MutationObserver(()=>{
    if(document.body.dataset.error){
      ready.disconnect();
      label(entryButton,'重新加载万相回旋',replay);
      entryButton.disabled=false;entryButton.onclick=()=>location.reload();
      if(embedded)parent.postMessage({type:'wanxiang:error'},'*');
      return;
    }
    if(!window.galleryGame)return;
    ready.disconnect();buttons();
    if(!embedded)return;
    // Capture the first rendered frame before the WebGL drawing buffer is cleared.
    const preview=document.querySelector('canvas').toDataURL('image/jpeg',.93);
    window.gallerySleeping=true;
    parent.postMessage({type:'wanxiang:ready',preview},'*');
  });
  ready.observe(document.body,{attributes:true,attributeFilter:['data-ready','data-error']});
  if(window.galleryGame||document.body.dataset.error)document.body.dataset.ready=String(!!window.galleryGame);
})();
