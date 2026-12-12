// Each game owns a WebGL context. Only the visible room keeps rendering.
export function linkGallery(stage,water,score){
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
    score.select('gallery',1.45);
    stage.dataset.room='wanxiang';
    frame.contentWindow.postMessage('redroom:arrive','*');
    frame.focus();
  }
  window.addEventListener('redroom:exit',e=>{if(e.detail.via==='water')visit();});
  window.addEventListener('vessels:opening',()=>{
    document.getElementById('score-toggle').style.display='none';
  },{once:true});
  document.getElementById('score-toggle').addEventListener('click',()=>{
    if(visiting)frame.focus();
  });
  window.addEventListener('message',e=>{
    if(!frame||e.source!==frame.contentWindow)return;
    const msg=e.data;
    if(msg?.type==='wanxiang:ready'&&!ready){
      ready=true;
      score.prepare('gallery');
      if(msg.preview?.startsWith('data:image/jpeg;base64,'))water.preview(msg.preview);
      window.dispatchEvent(new Event('gallery:ready'));
      visit();
    }else if(msg?.type==='wanxiang:pause'&&visiting&&score.room==='gallery'){
      score.pause(msg.paused);
    }else if(msg?.type==='wanxiang:portal'&&visiting){
      window.dispatchEvent(new CustomEvent('gallery:portal',{detail:{...msg.detail,quiet:msg.quiet,muted:score.muted}}));
    }else if(msg?.type==='wanxiang:error'){
      stage.dataset.galleryError='true';
    }
  });
  return {load,get visiting(){return visiting;}};
}
