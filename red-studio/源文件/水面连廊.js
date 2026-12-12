// The two games own separate WebGL contexts. Only the visible room keeps rendering.
export function linkGallery(stage,water){
  let frame,ready=false,visiting=false;
  function load(){
    if(frame||new URLSearchParams(location.search).get('room')==='red')return;
    frame=document.createElement('iframe');
    frame.id='wanxiang';frame.title='万相回旋';
    frame.tabIndex=-1;
    frame.setAttribute('sandbox','allow-scripts allow-pointer-lock');
    frame.src='游戏资源/万相回旋.html';
    stage.appendChild(frame);
  }
  function visit(){
    if(!ready||visiting||stage.dataset.outside!=='water')return;
    visiting=true;
    stage.dataset.room='wanxiang';
    frame.contentWindow.postMessage('redroom:arrive','*');
    frame.focus();
  }
  window.addEventListener('redroom:exit',e=>{if(e.detail.via==='water')visit();});
  document.getElementById('score-toggle').addEventListener('click',()=>{
    if(visiting)frame.focus();
  });
  window.addEventListener('message',e=>{
    if(!frame||e.source!==frame.contentWindow)return;
    const msg=e.data;
    if(msg?.type==='wanxiang:ready'&&!ready){
      ready=true;
      if(msg.preview?.startsWith('data:image/jpeg;base64,'))water.preview(msg.preview);
      visit();
    }else if(msg?.type==='wanxiang:portal'&&visiting){
      // The host connects the next room to the gallery's own exit event.
      window.dispatchEvent(new CustomEvent('gallery:portal',{detail:msg.detail}));
    }else if(msg?.type==='wanxiang:error'){
      stage.dataset.galleryError='true';
    }
  });
  return {load,get visiting(){return visiting;}};
}
