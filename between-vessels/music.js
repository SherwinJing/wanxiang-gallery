// One transport in the outer page, even when the next game is in a file:// frame.
(()=>{
  const script=document.currentScript;
  const base=new URL(script.dataset.root||script.src,document.baseURI);
  let context,master,current,outgoing,room,studio,onState,stopTimer;
  let muted=false,paused=true,focused=document.hasFocus();
  const buffers=new Map();
  const audible=()=>!!room&&!paused&&!muted&&focused&&!document.hidden;
  const playing=()=>context?.state==='running'&&audible();
  function report(){onState?.({muted,playing:playing()});}
  function sync(){
    clearTimeout(stopTimer);
    if(!context){report();return;}
    const want=audible();
    if(want&&context.state==='suspended')context.resume().catch(report);
    master.gain.setTargetAtTime(want ? .82 : 0,context.currentTime,want ? .035 : .012);
    if(!want)stopTimer=setTimeout(()=>{
      if(!audible()&&context.state==='running')context.suspend().catch(report);
    },80);
    report();
  }
  // Script payloads keep the compressed loops playable when file:// blocks fetch.
  function prepare(name){
    if(!context||buffers.has(name))return;
    const file=document.createElement('script');
    file.src=new URL(name+'.score.js',base);
    buffers.set(name,new Promise((resolve,reject)=>{
      file.onload=()=>{
        const raw=atob(file.audio);
        const bytes=new Uint8Array(raw.length);
        for(let i=0;i<bytes.length;i++)bytes[i]=raw.charCodeAt(i);
        file.remove();
        resolve(context.decodeAudioData(bytes.buffer));
      };
      file.onerror=()=>{file.remove();reject(new Error(name+' score unavailable'));};
      document.head.appendChild(file);
    }).catch(error=>{buffers.delete(name);console.warn(error);}));
  }
  function discard(track){
    if(!track)return;
    track.gain.disconnect();
    track.source.stop();
  }
  async function play(name,fade){
    if(!context||!name||current?.name===name)return;
    if(name!=='studio')prepare(name);
    const buffer=name==='studio'?studio(context):await buffers.get(name);
    if(!buffer||name!==room||current?.name===name)return;
    const source=context.createBufferSource(),gain=context.createGain();
    source.loop=true;source.buffer=buffer;
    source.connect(gain);gain.connect(master);
    const now=context.currentTime;
    const old=current;
    // Suspended contexts freeze automation. Do not queue a crossfade for a later unmute.
    const overlap=old&&audible()&&context.state==='running';
    const duration=overlap?fade:.36;
    discard(outgoing);
    outgoing=null;
    gain.gain.setValueAtTime(0,now);
    // Equal power between unrelated arrangements. Retire the outgoing source once.
    const curve=Float32Array.from({length:65},(_,i)=>Math.sin(i*Math.PI/128));
    gain.gain.setValueCurveAtTime(curve,now,duration);
    if(overlap){
      outgoing=old;
      old.gain.gain.cancelScheduledValues(now);
      old.gain.gain.setValueCurveAtTime(curve.slice().reverse(),now,duration);
      old.source.stop(now+duration);
    }else discard(old);
    source.onended=()=>{
      if(outgoing?.source===source)outgoing=null;
      source.disconnect();gain.disconnect();
    };
    source.start(now);
    current={name,source,gain};
  }
  function unlock(){
    if(!room||document.hidden)return;
    if(!context){
      const Audio=window.AudioContext||window.webkitAudioContext;
      if(!Audio)return;
      try{context=new Audio();}catch{return;}
      master=context.createGain();master.gain.value=0;master.connect(context.destination);
      context.addEventListener('statechange',report);
      play(room,.36);
    }
    sync();
  }
  function select(name,fade=1.4){
    room=name;paused=false;
    if(context)play(name,fade);
    sync();
  }
  function pause(value){paused=value;sync();}
  function mute(value){
    muted=value;
    if(muted&&outgoing){discard(outgoing);outgoing=null;}
    if(!value&&!context)unlock();
    else sync();
  }
  function observe(callback){onState=callback;report();}
  function focus(){focused=document.hasFocus();sync();}
  for(const type of ['pointerdown','keydown','click']){
    window.addEventListener(type,e=>{if(e.isTrusted&&!e.repeat&&room&&!playing())unlock();},true);
  }
  window.addEventListener('blur',()=>setTimeout(focus,0));
  window.addEventListener('focus',focus);
  document.addEventListener('visibilitychange',focus);
  window.addEventListener('pagehide',e=>{
    focused=false;sync();
    if(!e.persisted&&context)context.close().catch(()=>{});
  });
  window.addEventListener('pageshow',focus);
  window.roomMusic={
    startStudio(arrange,callback){studio=arrange;onState=callback;select('studio');},
    select,prepare,unlock,pause,mute,observe,toggle(){mute(!muted);return muted;},
    get playing(){return playing();},get muted(){return muted;},get room(){return room;},
    get context(){return context;},get master(){return master;}
  };
})();
