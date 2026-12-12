import * as T from '../vendor/three.module.min.js';
import {painted} from './装饰画材质.js';

// Both crossings stop on the far side until the host takes over or the player returns.
export function roomExits(set,stage,camera,focus,reduced){
  const backButton=document.getElementById('back-in'),wash=document.getElementById('wash-over');
  const smooth=T.MathUtils.smoothstep,v=(x,y,z)=>new T.Vector3(x,y,z);
  const eye=v(0,0,0),look=v(0,0,0),from=v(0,0,0),facing=v(0,0,0);
  const surface=set.bowl.localToWorld(v(0,.526,0));
  const garden=new T.Mesh(new T.PlaneGeometry(12,6),
    new T.MeshBasicMaterial({map:painted('sky')}));
  garden.rotation.y=Math.PI;garden.position.set(-1.70,1.44,8.1);set.room.add(garden);
  let via='',mode='',age=0;
  function reset(){
    mode=via='';age=0;set.doorHinge.rotation.y=0;
    wash.style.opacity='0';backButton.hidden=true;
    delete stage.dataset.crossing;delete stage.dataset.outside;
  }
  function start(which,inbound){
    via=which;stage.dataset.crossing=via;
    from.copy(camera.position);facing.copy(focus);
    mode=inbound?'in':'out';age=0;
  }
  function back(){
    if(mode!=='outside')return;
    backButton.hidden=true;delete stage.dataset.outside;
    mode='in';age=0;
  }
  backButton.addEventListener('click',back);
  window.addEventListener('redroom:enter',e=>{
    if(mode!=='outside'||!['door','water'].includes(e.detail?.via))return;
    via=e.detail.via;stage.dataset.crossing=via;
    set.doorHinge.rotation.y=0;back();
  });
  function outside(){
    if(via==='door'){
      set.doorHinge.rotation.y=1.53;
      eye.set(-2.04,1.50,6.32);look.set(-.74,1.4,-.38);
    }else{
      eye.copy(surface).add(v(-.167,-.15,.105));
      look.set(1.1,1.29,-.47);
    }
  }
  function step(dt,views){
    age+=dt;
    const door=via==='door';
    if(mode==='out'){
      const t=reduced.matches?1:Math.min(1,age/(door?1.95:1.7));
      // Face the threshold before advancing, even if called from a free walking angle.
      const approach=smooth(t,0,.39),travel=smooth(t,.34,1);
      if(door){
        set.doorHinge.rotation.y=1.53*smooth(t,.04,.52);
        eye.set(-1.7,1.44,Math.max(2.27,from.z)).lerp(v(-1.7,1.47,5.36),travel);
        look.set(-1.7,1.33,7.6);
      }else{
        eye.copy(surface).add(v(-.12,.67,.58).lerp(v(0,-.06,.003),travel));
        look.copy(surface);look.y-=.28*travel;
      }
      eye.lerp(from,1-approach);look.lerp(facing,1-approach);
      wash.style.opacity=String(reduced.matches?0:smooth(t,door?.74:.80,1));
      if(t===1){
        mode='outside';age=0;stage.dataset.outside=via;outside();
        backButton.hidden=false;
        window.dispatchEvent(new CustomEvent('redroom:exit',{detail:{via}}));
      }
    }else{
      outside();
      if(mode==='outside'){
        wash.style.opacity=String(reduced.matches?0:1-smooth(age,0,.45));
      }else{
        const t=reduced.matches?1:smooth(age,0,door?1.95:1.5);
        const destination=door?'entry':'table';
        wash.style.opacity='0';
        if(door){
          const threshold=v(-1.70,1.51,4.47);
          if(t<.43)eye.lerp(threshold,t/.43);
          else eye.lerpVectors(threshold,v(...views.entry[0]),(t-.43)/.57);
          set.doorHinge.rotation.y=1.53*(1-smooth(t,.70,1));
        }else{
          eye.lerp(v(...views.table[0]),t);
          eye.y+=.48*Math.sin(Math.PI*t);
        }
        look.lerp(v(...views[destination][1]),t);
        if(t>=1){reset();return destination;}
      }
    }
    camera.position.copy(eye);focus.copy(look);camera.lookAt(focus);
  }
  return {start,step,reset,back,get active(){return !!mode;},
    get underwater(){
      if(via!=='water')return 0;
      if(mode==='out')return smooth(age,1.35,1.68);
      return mode==='outside'?1:1-smooth(age,.18,.82);
    }};
}
